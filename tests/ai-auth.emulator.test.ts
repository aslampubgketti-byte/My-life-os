import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
import express from 'express';
import {initializeApp as initializeClientApp, deleteApp, type FirebaseApp} from 'firebase/app';
import {
  getAuth as getClientAuth,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  applyActionCode,
  type Auth,
  type User,
} from 'firebase/auth';
import {getAuth as getAdminAuth} from 'firebase-admin/auth';
import {assertSafeEmulatorEnv, DEMO_PROJECT_ID} from './helpers/emulatorEnv';
import {registerAiRoutes} from '../server/aiRoutes';
import {
  getFirebaseAdminApp,
  requireVerifiedFirebaseUser,
  verifyFirebaseIdToken,
} from '../server/authMiddleware';
import {
  fetchGeminiStatus,
  sendGeminiRequest,
  streamGeminiRequest,
} from '../src/lib/aiClient';
import {createInitialState} from '../src/lib/db';

// ---------------------------------------------------------------------------
// Hard safety guard — emulator-only synthetic demo project, never production
// ---------------------------------------------------------------------------
const envCfg = assertSafeEmulatorEnv();
assert.equal(envCfg.projectId, DEMO_PROJECT_ID);

process.env.GCLOUD_PROJECT = DEMO_PROJECT_ID;
process.env.GOOGLE_CLOUD_PROJECT = DEMO_PROJECT_ID;

const SYNTHETIC_CONFIG = {
  apiKey: 'demo-api-key-only',
  authDomain: `${DEMO_PROJECT_ID}.firebaseapp.com`,
  projectId: DEMO_PROJECT_ID,
};

const clientApps: FirebaseApp[] = [];
let server: http.Server;
let baseUrl = '';

let geminiChatCalls = 0;
let geminiStreamCalls = 0;
let observedChatUids: string[] = [];
let observedStreamUids: string[] = [];

function resetSpies() {
  geminiChatCalls = 0;
  geminiStreamCalls = 0;
  observedChatUids = [];
  observedStreamUids = [];
}

function createIsolatedAuth(label: string): Auth {
  const app = initializeClientApp(
    SYNTHETIC_CONFIG,
    `ai_auth_emu_${label}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  );
  const auth = getClientAuth(app);
  connectAuthEmulator(auth, `http://${envCfg.authHostPort}`, {disableWarnings: true});
  clientApps.push(app);
  return auth;
}

async function fetchOobCode(email: string): Promise<string> {
  const url = `http://${envCfg.authHostPort}/emulator/v1/projects/${DEMO_PROJECT_ID}/oobCodes`;
  const res = await fetch(url);
  assert.equal(res.ok, true, `Auth Emulator oobCodes query failed: ${res.status}`);
  const body = (await res.json()) as {
    oobCodes?: Array<{email?: string; requestType?: string; oobCode?: string}>;
  };
  const match = (body.oobCodes || [])
    .reverse()
    .find(
      (item) =>
        item.email?.toLowerCase() === email.toLowerCase() &&
        item.requestType === 'VERIFY_EMAIL',
    );
  assert.ok(match?.oobCode, `Missing VERIFY_EMAIL oobCode for ${email}`);
  return match.oobCode;
}

async function verifyUserEmail(auth: Auth, user: User): Promise<void> {
  await sendEmailVerification(user);
  const oobCode = await fetchOobCode(user.email!);
  await applyActionCode(auth, oobCode);
  await user.reload();
  await user.getIdToken(true);
}

function createExpiredEmulatorJwt(uid: string): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({alg: 'none', typ: 'JWT'})).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      iss: `https://securetoken.google.com/${DEMO_PROJECT_ID}`,
      aud: DEMO_PROJECT_ID,
      sub: uid,
      user_id: uid,
      email: `${uid}@example.test`,
      email_verified: true,
      auth_time: nowSec - 7200,
      iat: nowSec - 7200,
      exp: nowSec - 3600,
      firebase: {identities: {}, sign_in_provider: 'password'},
    }),
  ).toString('base64url');
  return `${header}.${payload}.`;
}

function tamperJwt(jwt: string): string {
  const parts = jwt.split('.');
  assert.equal(parts.length, 3, 'Expected 3-part JWT');
  const payloadObj = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as Record<
    string,
    unknown
  >;
  // Tamper the claims payload to attempt forging verified identity / another UID.
  payloadObj.email_verified = true;
  payloadObj.sub = 'tampered-forged-uid';
  payloadObj.user_id = 'tampered-forged-uid';
  const tamperedPayload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  // Also corrupt signature segment when present (emulator uses unsigned alg:none JWTs or signed tokens).
  const sig = parts[2]
    ? parts[2].slice(0, -1) + (parts[2].endsWith('A') ? 'B' : 'A')
    : 'tampered_sig';
  return `${parts[0]}.${tamperedPayload}.${sig}`;
}

async function createTestUser(label: string, verify: boolean): Promise<{
  auth: Auth;
  user: User;
  token: string;
}> {
  const auth = createIsolatedAuth(label);
  const email = `sec002a_${label}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}@example.test`;
  const cred = await createUserWithEmailAndPassword(auth, email, 'TestPass#2026!');
  if (verify) {
    await verifyUserEmail(auth, cred.user);
  }
  const token = await cred.user.getIdToken(true);
  return {auth, user: cred.user, token};
}

let unverifiedCtx: {auth: Auth; user: User; token: string};
let verifiedUserA: {auth: Auth; user: User; token: string};
let verifiedUserB: {auth: Auth; user: User; token: string};
let revokedCtx: {auth: Auth; user: User; token: string};
const ORIGINAL_ALLOWED_OWNER_UID = process.env.ALLOWED_AI_OWNER_UID;

async function readOwnerRateUsage(): Promise<{usedLastMinute: number; usedToday: number}> {
  const prev = process.env.ALLOWED_AI_OWNER_UID;
  process.env.ALLOWED_AI_OWNER_UID = verifiedUserA.user.uid;
  try {
    const res = await fetch(`${baseUrl}/api/ai/status`, {
      headers: {Authorization: `Bearer ${verifiedUserA.token}`},
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      limits: {usedLastMinute: number; usedToday: number};
    };
    return {
      usedLastMinute: body.limits.usedLastMinute,
      usedToday: body.limits.usedToday,
    };
  } finally {
    if (prev === undefined) delete process.env.ALLOWED_AI_OWNER_UID;
    else process.env.ALLOWED_AI_OWNER_UID = prev;
  }
}

before(async () => {
  // Confirm Admin SDK is bound exclusively to the demo emulator project
  const adminApp = getFirebaseAdminApp();
  assert.equal(adminApp.options.projectId, DEMO_PROJECT_ID);

  const app = express();
  app.use(express.json({limit: '1mb'}));

  // Mount REAL requireVerifiedFirebaseUser + REAL default requireAiOwner middleware; mock ONLY Gemini upstream calls
  registerAiRoutes(app, {
    authMiddleware: requireVerifiedFirebaseUser,
    isConfigured: () => true,
    getModel: () => 'gemini-helium',
    callGemini: async ({authUid}) => {
      geminiChatCalls += 1;
      observedChatUids.push(authUid);
      return {
        httpStatus: 200,
        result: {
          provider: 'gemini',
          model: 'gemini-helium',
          ok: true,
          reply: `mock-reply-for:${authUid}`,
          inputTokens: 10,
          outputTokens: 5,
          latencyMs: 1,
        },
      };
    },
    streamGemini: async ({authUid}) => {
      geminiStreamCalls += 1;
      observedStreamUids.push(authUid);
      async function* fakeStream() {
        yield {event_type: 'content.delta', delta: {type: 'text', text: `stream-for:${authUid}`}};
      }
      return fakeStream();
    },
  });

  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${addr.port}`;

  unverifiedCtx = await createTestUser('unverified', false);
  verifiedUserA = await createTestUser('user_a', true);
  verifiedUserB = await createTestUser('user_b', true);
  revokedCtx = await createTestUser('revoked', true);

  process.env.ALLOWED_AI_OWNER_UID = verifiedUserA.user.uid;

  // Wait > 1s so revokeRefreshTokens validAfterTime (second precision) strictly exceeds token auth_time.
  await new Promise((r) => setTimeout(r, 1150));
  await getAdminAuth(adminApp).revokeRefreshTokens(revokedCtx.user.uid);
});

after(async () => {
  if (ORIGINAL_ALLOWED_OWNER_UID === undefined) delete process.env.ALLOWED_AI_OWNER_UID;
  else process.env.ALLOWED_AI_OWNER_UID = ORIGINAL_ALLOWED_OWNER_UID;
  await Promise.allSettled(clientApps.map((app) => deleteApp(app)));
  if (server) {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});

test('1. Missing Authorization header rejected with 401 on all AI endpoints before Gemini/SSE', async () => {
  resetSpies();

  const statusRes = await fetch(`${baseUrl}/api/ai/status`);
  assert.equal(statusRes.status, 401);
  assert.ok(statusRes.headers.get('www-authenticate')?.startsWith('Bearer'));
  const statusJson = (await statusRes.json()) as {error?: string};
  assert.equal(statusJson.error, 'AUTH_REQUIRED');

  const chatRes = await fetch(`${baseUrl}/api/ai/chat`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({question: 'Hello'}),
  });
  assert.equal(chatRes.status, 401);
  const chatJson = (await chatRes.json()) as {error?: string};
  assert.equal(chatJson.error, 'AUTH_REQUIRED');

  const streamRes = await fetch(`${baseUrl}/api/ai/stream`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({question: 'Hello stream'}),
  });
  assert.equal(streamRes.status, 401);
  assert.match(streamRes.headers.get('content-type') || '', /application\/json/i);
  assert.doesNotMatch(streamRes.headers.get('content-type') || '', /text\/event-stream/i);
  const streamJson = (await streamRes.json()) as {error?: string};
  assert.equal(streamJson.error, 'AUTH_REQUIRED');

  assert.equal(geminiChatCalls, 0);
  assert.equal(geminiStreamCalls, 0);
});

test('2. Malformed Bearer headers rejected with 401 before Gemini', async () => {
  resetSpies();
  const badHeaders = ['Basic dXNlcjpwYXNz', 'Bearer', 'Bearer   ', 'Bearer tok1 tok2', 'Token abc'];
  for (const authHeader of badHeaders) {
    const res = await fetch(`${baseUrl}/api/ai/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader,
      },
      body: JSON.stringify({question: 'Hello'}),
    });
    assert.equal(res.status, 401, `Expected 401 for header "${authHeader}"`);
    const json = (await res.json()) as {error?: string};
    assert.ok(
      json.error === 'AUTH_TOKEN_MALFORMED' || json.error === 'AUTH_REQUIRED',
      `Unexpected error code ${json.error}`,
    );
  }
  assert.equal(geminiChatCalls, 0);
  assert.equal(geminiStreamCalls, 0);
});

test('3. Invalid and tampered tokens rejected with 401 before Gemini/SSE', async () => {
  resetSpies();
  const tamperedToken = tamperJwt(unverifiedCtx.token);
  for (const badToken of ['not-a-jwt', 'eyJ.bad.sig', tamperedToken]) {
    const chatRes = await fetch(`${baseUrl}/api/ai/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${badToken}`,
      },
      body: JSON.stringify({question: 'Hello'}),
    });
    assert.equal(chatRes.status, 401);
    const chatJson = (await chatRes.json()) as {error?: string};
    assert.equal(chatJson.error, 'AUTH_TOKEN_INVALID');

    const streamRes = await fetch(`${baseUrl}/api/ai/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${badToken}`,
      },
      body: JSON.stringify({question: 'Hello'}),
    });
    assert.equal(streamRes.status, 401);
    assert.match(streamRes.headers.get('content-type') || '', /application\/json/i);
  }
  assert.equal(geminiChatCalls, 0);
  assert.equal(geminiStreamCalls, 0);
});

test('4. Expired token rejected with 401 AUTH_TOKEN_EXPIRED before Gemini', async () => {
  resetSpies();
  const expiredToken = createExpiredEmulatorJwt(verifiedUserA.user.uid);
  const res = await fetch(`${baseUrl}/api/ai/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${expiredToken}`,
    },
    body: JSON.stringify({question: 'Expired check'}),
  });
  assert.equal(res.status, 401);
  const json = (await res.json()) as {error?: string};
  assert.equal(json.error, 'AUTH_TOKEN_EXPIRED');
  assert.equal(geminiChatCalls, 0);
});

// NOTE: firebase-admin@14.7.0 automatically runs revocation checks whenever Auth Emulator
// mode is active (this.emulatorMode === true), even when checkRevoked is omitted/false.
// This test verifies AUTH_TOKEN_REVOKED error mapping under the emulator; it is NOT proof
// of production revocation-check behavior. See test 11 for the production call contract.
test('5. Revoked token rejected with 401 AUTH_TOKEN_REVOKED (emulator-forced revocation check)', async () => {
  resetSpies();
  const res = await fetch(`${baseUrl}/api/ai/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${revokedCtx.token}`,
    },
    body: JSON.stringify({question: 'Revoked check'}),
  });
  assert.equal(res.status, 401);
  const json = (await res.json()) as {error?: string};
  assert.equal(json.error, 'AUTH_TOKEN_REVOKED');
  assert.equal(geminiChatCalls, 0);
});

test('6. Valid unverified email user rejected with 403 EMAIL_NOT_VERIFIED before Gemini/SSE', async () => {
  resetSpies();
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${unverifiedCtx.token}`,
  };

  const statusRes = await fetch(`${baseUrl}/api/ai/status`, {headers});
  assert.equal(statusRes.status, 403);
  const statusJson = (await statusRes.json()) as {error?: string};
  assert.equal(statusJson.error, 'EMAIL_NOT_VERIFIED');

  const chatRes = await fetch(`${baseUrl}/api/ai/chat`, {
    method: 'POST',
    headers,
    body: JSON.stringify({question: 'Hello unverified'}),
  });
  assert.equal(chatRes.status, 403);
  const chatJson = (await chatRes.json()) as {error?: string};
  assert.equal(chatJson.error, 'EMAIL_NOT_VERIFIED');

  const streamRes = await fetch(`${baseUrl}/api/ai/stream`, {
    method: 'POST',
    headers,
    body: JSON.stringify({question: 'Hello unverified stream'}),
  });
  assert.equal(streamRes.status, 403);
  assert.match(streamRes.headers.get('content-type') || '', /application\/json/i);
  assert.doesNotMatch(streamRes.headers.get('content-type') || '', /text\/event-stream/i);
  const streamJson = (await streamRes.json()) as {error?: string};
  assert.equal(streamJson.error, 'EMAIL_NOT_VERIFIED');

  assert.equal(geminiChatCalls, 0);
  assert.equal(geminiStreamCalls, 0);
});

test('7. Configured owner UID succeeds on status, chat, and stream (no envVar or owner UID leaked)', async () => {
  resetSpies();
  process.env.ALLOWED_AI_OWNER_UID = verifiedUserA.user.uid;
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${verifiedUserA.token}`,
  };

  const statusRes = await fetch(`${baseUrl}/api/ai/status`, {headers});
  assert.equal(statusRes.status, 200);
  const statusText = await statusRes.text();
  assert.equal(statusText.includes('ALLOWED_AI_OWNER_UID'), false);
  assert.equal(statusText.includes(verifiedUserA.user.uid), false);
  const statusJson = JSON.parse(statusText) as Record<string, unknown>;
  assert.equal(statusJson.provider, 'gemini');
  assert.equal(statusJson.configured, true);
  assert.equal('envVar' in statusJson, false);

  const chatRes = await fetch(`${baseUrl}/api/ai/chat`, {
    method: 'POST',
    headers,
    body: JSON.stringify({question: 'Hello owner'}),
  });
  assert.equal(chatRes.status, 200);
  const chatJson = (await chatRes.json()) as {ok?: boolean; reply?: string};
  assert.equal(chatJson.ok, true);
  assert.equal(chatJson.reply, `mock-reply-for:${verifiedUserA.user.uid}`);

  const streamRes = await fetch(`${baseUrl}/api/ai/stream`, {
    method: 'POST',
    headers,
    body: JSON.stringify({question: 'Hello owner stream'}),
  });
  assert.equal(streamRes.status, 200);
  assert.match(streamRes.headers.get('content-type') || '', /text\/event-stream/i);
  const sseBody = await streamRes.text();
  assert.match(sseBody, /event: meta/);
  assert.match(sseBody, new RegExp(`stream-for:${verifiedUserA.user.uid}`));
  assert.match(sseBody, /event: done/);

  assert.equal(geminiChatCalls, 1);
  assert.equal(geminiStreamCalls, 1);
});

test('8. Different verified UID and spoofed owner UID claims are rejected with 403 without consuming limits or invoking Gemini/SSE', async () => {
  resetSpies();
  process.env.ALLOWED_AI_OWNER_UID = verifiedUserA.user.uid;
  const usageBefore = await readOwnerRateUsage();

  // Owner request with spoofed UID still resolves strictly to verified owner UID
  const spoofOwnerRes = await fetch(
    `${baseUrl}/api/ai/chat?uid=${encodeURIComponent(verifiedUserB.user.uid)}&ownerUid=${encodeURIComponent(verifiedUserB.user.uid)}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${verifiedUserA.token}`,
        'x-user-id': verifiedUserB.user.uid,
        'x-owner-uid': verifiedUserB.user.uid,
        'x-uid': 'attacker-header',
      },
      body: JSON.stringify({
        question: 'Who am I?',
        uid: verifiedUserB.user.uid,
        userId: verifiedUserB.user.uid,
        ownerUid: verifiedUserB.user.uid,
      }),
    },
  );
  assert.equal(spoofOwnerRes.status, 200);
  const spoofOwnerJson = (await spoofOwnerRes.json()) as {reply?: string};
  assert.equal(spoofOwnerJson.reply, `mock-reply-for:${verifiedUserA.user.uid}`);
  assert.deepEqual(observedChatUids, [verifiedUserA.user.uid]);

  const usageAfterOwner = await readOwnerRateUsage();
  assert.equal(usageAfterOwner.usedToday, usageBefore.usedToday + 1);
  resetSpies();

  // Non-owner verified user spoofing owner UID in query, body, and headers must fail with 403
  const nonOwnerHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${verifiedUserB.token}`,
    'x-user-id': verifiedUserA.user.uid,
    'x-owner-uid': verifiedUserA.user.uid,
    'x-uid': verifiedUserA.user.uid,
  };

  const statusB = await fetch(
    `${baseUrl}/api/ai/status?uid=${encodeURIComponent(verifiedUserA.user.uid)}&ownerUid=${encodeURIComponent(verifiedUserA.user.uid)}`,
    {headers: nonOwnerHeaders},
  );
  assert.equal(statusB.status, 403);
  const statusBText = await statusB.text();
  assert.equal(statusBText.includes(verifiedUserA.user.uid), false);
  assert.equal(statusBText.includes('ALLOWED_AI_OWNER_UID'), false);
  assert.equal((JSON.parse(statusBText) as {error?: string}).error, 'OWNER_ACCESS_DENIED');

  const chatB = await fetch(
    `${baseUrl}/api/ai/chat?uid=${encodeURIComponent(verifiedUserA.user.uid)}&ownerUid=${encodeURIComponent(verifiedUserA.user.uid)}`,
    {
      method: 'POST',
      headers: nonOwnerHeaders,
      body: JSON.stringify({
        question: 'Bypass attempt',
        uid: verifiedUserA.user.uid,
        userId: verifiedUserA.user.uid,
        ownerUid: verifiedUserA.user.uid,
      }),
    },
  );
  assert.equal(chatB.status, 403);
  const chatBText = await chatB.text();
  assert.equal(chatBText.includes(verifiedUserA.user.uid), false);
  assert.equal(chatBText.includes('ALLOWED_AI_OWNER_UID'), false);
  assert.equal((JSON.parse(chatBText) as {error?: string}).error, 'OWNER_ACCESS_DENIED');

  const streamB = await fetch(`${baseUrl}/api/ai/stream`, {
    method: 'POST',
    headers: nonOwnerHeaders,
    body: JSON.stringify({
      question: 'Stream bypass attempt',
      uid: verifiedUserA.user.uid,
      ownerUid: verifiedUserA.user.uid,
    }),
  });
  assert.equal(streamB.status, 403);
  assert.match(streamB.headers.get('content-type') || '', /application\/json/i);
  assert.doesNotMatch(streamB.headers.get('content-type') || '', /text\/event-stream/i);
  const streamBText = await streamB.text();
  assert.equal(streamBText.includes(verifiedUserA.user.uid), false);
  assert.equal(streamBText.includes('ALLOWED_AI_OWNER_UID'), false);
  assert.equal((JSON.parse(streamBText) as {error?: string}).error, 'OWNER_ACCESS_DENIED');

  const usageAfterBlocked = await readOwnerRateUsage();
  assert.equal(usageAfterBlocked.usedLastMinute, usageAfterOwner.usedLastMinute);
  assert.equal(usageAfterBlocked.usedToday, usageAfterOwner.usedToday);
  assert.equal(geminiChatCalls, 0);
  assert.equal(geminiStreamCalls, 0);
});

test('8b. Missing or empty ALLOWED_AI_OWNER_UID fails closed with 503 before validation, limits, Gemini, or SSE', async () => {
  resetSpies();
  const usageBefore = await readOwnerRateUsage();

  for (const badValue of [undefined, '', '   ']) {
    if (badValue === undefined) delete process.env.ALLOWED_AI_OWNER_UID;
    else process.env.ALLOWED_AI_OWNER_UID = badValue;

    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${verifiedUserA.token}`,
    };

    const statusRes = await fetch(`${baseUrl}/api/ai/status`, {headers});
    assert.equal(statusRes.status, 503);
    const statusText = await statusRes.text();
    assert.equal(statusText.includes('ALLOWED_AI_OWNER_UID'), false);
    assert.equal((JSON.parse(statusText) as {error?: string}).error, 'OWNER_CONFIG_UNAVAILABLE');

    // Even invalid empty question returns 503 (owner check runs before request validation)
    const chatRes = await fetch(`${baseUrl}/api/ai/chat`, {
      method: 'POST',
      headers,
      body: JSON.stringify({question: ''}),
    });
    assert.equal(chatRes.status, 503);
    const chatText = await chatRes.text();
    assert.equal(chatText.includes('ALLOWED_AI_OWNER_UID'), false);
    assert.equal((JSON.parse(chatText) as {error?: string}).error, 'OWNER_CONFIG_UNAVAILABLE');

    const streamRes = await fetch(`${baseUrl}/api/ai/stream`, {
      method: 'POST',
      headers,
      body: JSON.stringify({question: 'Should fail closed'}),
    });
    assert.equal(streamRes.status, 503);
    assert.match(streamRes.headers.get('content-type') || '', /application\/json/i);
    assert.doesNotMatch(streamRes.headers.get('content-type') || '', /text\/event-stream/i);
    const streamText = await streamRes.text();
    assert.equal(streamText.includes('ALLOWED_AI_OWNER_UID'), false);
    assert.equal((JSON.parse(streamText) as {error?: string}).error, 'OWNER_CONFIG_UNAVAILABLE');
  }

  process.env.ALLOWED_AI_OWNER_UID = verifiedUserA.user.uid;
  const usageAfter = await readOwnerRateUsage();
  assert.equal(usageAfter.usedLastMinute, usageBefore.usedLastMinute);
  assert.equal(usageAfter.usedToday, usageBefore.usedToday);
  assert.equal(geminiChatCalls, 0);
  assert.equal(geminiStreamCalls, 0);
});

test('9. Unused legacy /api/coach and /api/coach/status routes are removed', async () => {
  resetSpies();
  const statusRes = await fetch(`${baseUrl}/api/coach/status`);
  assert.equal(statusRes.status, 404);

  const postRes = await fetch(`${baseUrl}/api/coach`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({question: 'Legacy call'}),
  });
  assert.equal(postRes.status, 404);

  assert.equal(geminiChatCalls, 0);
  assert.equal(geminiStreamCalls, 0);
});

test('10. Guest Mode blocks frontend AI calls without network fetch while local app state stays usable', async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    throw new Error('Guest Mode must not call AI endpoints');
  }) as typeof fetch;

  try {
    const localState = createInitialState();
    assert.ok(Array.isArray(localState.tasks));
    assert.ok(Array.isArray(localState.habits));
    assert.ok(localState.settings.language === 'uz' || localState.settings.language === 'en');

    const status = await fetchGeminiStatus();
    assert.equal(status, null);

    const chatResp = await sendGeminiRequest({
      state: localState,
      taskType: 'coach',
      question: 'Hello as guest',
      language: 'en',
    });
    assert.equal(chatResp.ok, false);
    assert.equal(chatResp.status, 401);
    assert.equal(chatResp.data.error, 'AUTH_REQUIRED');

    const streamResp = await streamGeminiRequest({
      state: localState,
      taskType: 'coach',
      question: 'Stream as guest',
      language: 'uz',
      onDelta: () => {},
    });
    assert.equal(streamResp.ok, false);
    assert.equal(streamResp.data.error, 'AUTH_REQUIRED');

    assert.equal(fetchCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('11. Production verifyFirebaseIdToken calls verifyIdToken without enabling checkRevoked=true', async () => {
  const adminAuth = getAdminAuth(getFirebaseAdminApp());
  const originalVerifyIdToken = adminAuth.verifyIdToken;
  const capturedCalls: unknown[][] = [];

  adminAuth.verifyIdToken = (async (...args: unknown[]) => {
    capturedCalls.push(args);
    return {uid: 'contract-test-uid', email_verified: true} as never;
  }) as typeof adminAuth.verifyIdToken;

  try {
    const decoded = await verifyFirebaseIdToken('synthetic-contract-id-token');
    assert.equal(decoded.uid, 'contract-test-uid');
    assert.equal(decoded.email_verified, true);
    assert.equal(capturedCalls.length, 1);
    assert.equal(capturedCalls[0][0], 'synthetic-contract-id-token');
    assert.equal(capturedCalls[0].length, 1);
    assert.notEqual(capturedCalls[0][1], true);
  } finally {
    adminAuth.verifyIdToken = originalVerifyIdToken;
  }
});
