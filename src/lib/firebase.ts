import {initializeApp, getApps, FirebaseApp} from 'firebase/app';
import {getAuth, Auth} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  Firestore,
  doc,
  getDocFromServer,
  disableNetwork,
  enableNetwork,
  setLogLevel,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {Language} from '../types';

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;
export const FIREBASE_AUTH_DOMAIN = firebaseConfig.authDomain;
export const FIREBASE_CONSOLE_DATA_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;
export const FIREBASE_CONSOLE_AUTH_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  code?: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string;
    email?: string | null;
    emailVerified?: boolean;
    isAnonymous?: boolean;
    tenantId?: string | null;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

const existingApps = getApps();
export const firebaseApp: FirebaseApp =
  existingApps.length > 0 ? existingApps[0] : initializeApp(firebaseConfig);

// CRITICAL: Always pass the explicit Enterprise database ID from firebase-applet-config.json.
// Force long-polling with a 25s hanging-GET timeout (within the valid 5-30s range) so
// buffering proxies, embedded preview iframes, and mobile carrier NATs do not stall
// WebChannel streaming handshakes past Firestore's 10s online-state timeout.
function createFirestoreInstance(app: FirebaseApp): Firestore {
  const databaseId = firebaseConfig.firestoreDatabaseId;
  if (typeof window === 'undefined') {
    return getFirestore(app, databaseId);
  }
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        experimentalLongPollingOptions: {
          timeoutSeconds: 25,
        },
      },
      databaseId,
    );
  } catch {
    return getFirestore(app, databaseId);
  }
}

export const db: Firestore = createFirestoreInstance(firebaseApp);
export const auth: Auth = getAuth(firebaseApp);

export class FirestoreOperationError extends Error {
  public readonly code: string;
  public readonly operationType: OperationType;
  public readonly path: string | null;
  public readonly diagnostics: FirestoreErrorInfo;

  constructor(safeMessage: string, code: string, diagnostics: FirestoreErrorInfo) {
    super(safeMessage);
    this.name = 'FirestoreOperationError';
    this.code = code;
    this.operationType = diagnostics.operationType;
    this.path = diagnostics.path;
    this.diagnostics = diagnostics;
  }
}

const SENSITIVE_KEY_NAMES =
  'authInfo|auth_info|providerInfo|provider_info|providerData|provider_data|userId|user_id|uid|accessToken|access_token|refreshToken|refresh_token|idToken|id_token|apiKey|api_key|credential|password|currentPassword|current_password|newPassword|new_password|passwd|secret|clientSecret|client_secret|displayName|display_name|photoUrl|photo_url|photoURL|email|token';

const SENSITIVE_PATTERN = new RegExp(
  `((?:"|\\b)(?:${SENSITIVE_KEY_NAMES})(?:"|\\b)\\s*[:=]|bearer\\s+[a-z0-9._~+/=-]+|eyJ[a-zA-Z0-9_-]{8,}\\.[a-zA-Z0-9_-]{8,}\\.[a-zA-Z0-9_-]{8,}|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})`,
  'i',
);

const RAW_JSON_OBJECT_PATTERN = /^\s*\{[\s\S]*"(error|authInfo|auth_info|operationType|providerInfo|provider_info)"[\s\S]*\}\s*$/;

// Matches key:value / key=value including JSON objects, arrays, quoted strings, and bare scalar values
const REDACT_KV_STRING_OR_SCALAR = new RegExp(
  `(["']?(?:${SENSITIVE_KEY_NAMES})["']?\\s*[:=]\\s*)(?:"(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\])*'|[^\\s,}\\]&;]+)`,
  'gi',
);

const REDACT_BEARER = /(bearer\s+)[a-z0-9._~+/=-]+/gi;
const REDACT_JWT = /\beyJ[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9_-]{8,}\b/g;
const REDACT_EMAIL = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

const REDACT_NESTED_KEYS = new Set([
  'authinfo',
  'auth_info',
  'providerinfo',
  'provider_info',
  'providerdata',
  'provider_data',
  'credential',
]);

const REDACT_EXACT_KEYS = new Set([
  'userid',
  'user_id',
  'uid',
  'accesstoken',
  'access_token',
  'refreshtoken',
  'refresh_token',
  'idtoken',
  'id_token',
  'apikey',
  'api_key',
  'credential',
  'password',
  'currentpassword',
  'current_password',
  'newpassword',
  'new_password',
  'passwd',
  'secret',
  'clientsecret',
  'client_secret',
  'displayname',
  'display_name',
  'photourl',
  'photo_url',
  'email',
  'token',
]);

function redactJsonValue(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return redactSensitiveScalarString(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactJsonValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const lower = k.toLowerCase();
      if (REDACT_NESTED_KEYS.has(lower) || REDACT_EXACT_KEYS.has(lower)) {
        out[k] = '[redacted]';
      } else {
        out[k] = redactJsonValue(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

function redactSensitiveScalarString(input: string): string {
  return input
    .replace(REDACT_BEARER, '$1[redacted]')
    .replace(REDACT_JWT, '[redacted]')
    .replace(REDACT_EMAIL, '[redacted]')
    .replace(REDACT_KV_STRING_OR_SCALAR, '$1[redacted]');
}

/**
 * Redacts sensitive field values (not just key names) from diagnostic text.
 * Handles JSON objects (including nested authInfo/providerInfo/providerData),
 * camelCase and snake_case token/password/credential fields, Bearer tokens, JWTs, and emails.
 */
export function redactSensitiveText(input: string | null | undefined): string {
  if (!input || typeof input !== 'string') return '';
  const trimmed = input.trim();
  if (!trimmed) return '';

  // Try structured JSON redaction first when the entire payload is a JSON object
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (parsed && typeof parsed === 'object') {
        return JSON.stringify(redactJsonValue(parsed));
      }
    } catch {
      // Fall through to regex-based redaction
    }
  }

  // Handle prefixed/embedded JSON objects by stripping matched balanced blocks for sensitive containers
  let result = input.replace(
    /(["']?(?:authInfo|auth_info|providerInfo|provider_info|providerData|provider_data)["']?\s*:\s*)(?:\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}|\[[^[\]]*(?:\{[^{}]*\}[^[\]]*)*\])/gi,
    '$1[redacted]',
  );
  // Run scalar/KV redaction twice to catch values inside leftover JSON fragments
  result = redactSensitiveScalarString(result);
  result = result.replace(/(["']?(?:password|currentPassword|current_password|newPassword|new_password|accessToken|access_token|refreshToken|refresh_token|idToken|id_token|apiKey|api_key|secret|clientSecret|client_secret|credential|userId|user_id|token)["']?\s*[:=]\s*)(?:\[redacted\])?/gi, '$1[redacted]');
  // Collapse double-redacted tokens if any
  result = result.replace(/(\[redacted\])(\s*\[redacted\])+/gi, '[redacted]');
  return result;
}

function extractRawErrorText(error: unknown): string {
  if (error instanceof FirestoreOperationError) {
    return `${error.code} ${error.diagnostics.error || ''} ${error.message}`;
  }
  if (error instanceof Error) {
    return error.message || '';
  }
  if (typeof error === 'string') {
    return error;
  }
  if (error && typeof error === 'object') {
    const rec = error as {message?: unknown; code?: unknown};
    return `${typeof rec.code === 'string' ? rec.code : ''} ${typeof rec.message === 'string' ? rec.message : ''}`;
  }
  return '';
}

function tryParseErrorJson(raw: string): {code?: string; error?: string} | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return null;
  try {
    const parsed = JSON.parse(trimmed) as {code?: unknown; error?: unknown; message?: unknown};
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      code: typeof parsed.code === 'string' ? parsed.code : undefined,
      error:
        typeof parsed.error === 'string'
          ? parsed.error
          : typeof parsed.message === 'string'
          ? parsed.message
          : undefined,
    };
  } catch {
    return null;
  }
}

export function extractErrorCode(error: unknown): string | undefined {
  if (error instanceof FirestoreOperationError && error.code) {
    return error.code;
  }
  if (error && typeof error === 'object') {
    const code = (error as {code?: unknown}).code;
    if (typeof code === 'string' && code.trim().length > 0) {
      return code.trim().toLowerCase();
    }
  }
  const msg = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  const parsed = tryParseErrorJson(msg);
  if (parsed?.code) {
    return parsed.code.trim().toLowerCase();
  }
  const combined = `${parsed?.error || ''} ${msg}`.toLowerCase();
  if (
    combined.includes('missing or insufficient permissions') ||
    combined.includes('permission-denied') ||
    combined.includes('permission_denied')
  ) {
    return 'permission-denied';
  }
  if (
    combined.includes('quota exceeded') ||
    combined.includes('resource-exhausted') ||
    combined.includes('free daily')
  ) {
    return 'resource-exhausted';
  }
  if (
    combined.includes('unavailable') ||
    combined.includes('the client is offline') ||
    combined.includes('could not reach cloud firestore backend') ||
    combined.includes("backend didn't respond") ||
    combined.includes('network-request-failed') ||
    combined.includes('failed to fetch') ||
    combined.includes('offline')
  ) {
    return 'unavailable';
  }
  if (combined.includes('unauthenticated') || combined.includes('auth/requires-recent-login')) {
    return 'unauthenticated';
  }
  if (combined.includes('deadline-exceeded') || combined.includes('timeout')) {
    return 'deadline-exceeded';
  }
  return undefined;
}

export function isQuotaExceededError(error: unknown): boolean {
  const code = extractErrorCode(error);
  if (code === 'resource-exhausted') return true;
  const msg = extractRawErrorText(error).toLowerCase();
  return (
    msg.includes('quota exceeded') ||
    msg.includes('resource-exhausted') ||
    msg.includes('free daily')
  );
}

export function isOfflineError(error: unknown): boolean {
  const code = extractErrorCode(error);
  if (code === 'unavailable' || code === 'network-request-failed') return true;
  const msg = extractRawErrorText(error).toLowerCase();
  return (
    msg.includes('the client is offline') ||
    msg.includes('could not reach cloud firestore backend') ||
    msg.includes("backend didn't respond") ||
    msg.includes('network-request-failed') ||
    msg.includes('failed to fetch') ||
    msg.includes('offline')
  );
}

export interface FormattedSyncError {
  code: string;
  message: string;
  isOffline: boolean;
  isQuota: boolean;
  isPermission: boolean;
}

export function formatSyncError(error: unknown, lang: Language = 'uz'): FormattedSyncError {
  const uz = lang !== 'en';
  const rawCode = (extractErrorCode(error) || '').toLowerCase();
  const normalizedCode = rawCode.replace(/^firestore\//, '').replace(/^auth\//, '');
  const offline = isOfflineError(error);
  const quota = isQuotaExceededError(error);
  const permission = normalizedCode === 'permission-denied' || normalizedCode === 'permission_denied';

  if (permission) {
    return {
      code: 'permission-denied',
      message: uz
        ? 'Bu maʼlumotlarga kirish ruxsati berilmadi. Hisobingizni tekshiring yoki qayta kiring.'
        : 'Permission denied while accessing cloud data. Please verify your account or sign in again.',
      isOffline: false,
      isQuota: false,
      isPermission: true,
    };
  }
  if (quota) {
    return {
      code: 'resource-exhausted',
      message: uz
        ? 'Kunlik Firestore bepul kvota tugadi. Kvota ertaga (Tinch okeani yarim tunda) yangilanadi.'
        : 'Daily Firestore free-tier quota exceeded. Quota resets tomorrow at midnight Pacific.',
      isOffline: false,
      isQuota: true,
      isPermission: false,
    };
  }
  if (offline) {
    return {
      code: normalizedCode || 'unavailable',
      message: uz
        ? 'Tarmoq aloqasi yoʻq yoki serverga ulanib boʻlmadi. Oʻzgarishlaringiz qurilmada saqlangan.'
        : 'Network unavailable or cloud server could not be reached. Your changes remain saved locally.',
      isOffline: true,
      isQuota: false,
      isPermission: false,
    };
  }
  if (normalizedCode === 'unauthenticated' || normalizedCode === 'requires-recent-login') {
    return {
      code: normalizedCode,
      message: uz
        ? 'Sessiya muddati tugagan. Sinxronizatsiyani davom ettirish uchun qayta kiring.'
        : 'Your session expired. Please sign in again to continue syncing.',
      isOffline: false,
      isQuota: false,
      isPermission: false,
    };
  }
  if (normalizedCode === 'deadline-exceeded') {
    return {
      code: 'deadline-exceeded',
      message: uz
        ? 'Server javob berish vaqti tugadi. Birozdan soʻng qayta urinib koʻring.'
        : 'The sync request timed out. Please try again shortly.',
      isOffline: false,
      isQuota: false,
      isPermission: false,
    };
  }
  if (normalizedCode === 'failed-precondition') {
    return {
      code: 'failed-precondition',
      message: uz
        ? 'Sinxronizatsiya hozircha bajarilmadi. Ilovani yangilab qayta urinib koʻring.'
        : 'Sync could not complete due to an invalid state. Refresh and try again.',
      isOffline: false,
      isQuota: false,
      isPermission: false,
    };
  }
  if (normalizedCode === 'invalid-argument') {
    return {
      code: 'invalid-argument',
      message: uz
        ? 'Ayrim maʼlumotlar bulut formatiga mos kelmadi va yuborilmadi.'
        : 'Some data did not match the required cloud format and could not be uploaded.',
      isOffline: false,
      isQuota: false,
      isPermission: false,
    };
  }
  if (normalizedCode === 'not-found') {
    return {
      code: 'not-found',
      message: uz
        ? 'Kerakli bulut yozuvi topilmadi. Qayta sinxronlashga urinib koʻring.'
        : 'The requested cloud record was not found. Try syncing again.',
      isOffline: false,
      isQuota: false,
      isPermission: false,
    };
  }
  if (normalizedCode === 'already-exists') {
    return {
      code: 'already-exists',
      message: uz
        ? 'Bulutda bir xil yozuv allaqachon mavjud. Qayta sinxronlab tekshiring.'
        : 'A conflicting record already exists in the cloud. Try syncing again.',
      isOffline: false,
      isQuota: false,
      isPermission: false,
    };
  }
  if (normalizedCode === 'aborted' || normalizedCode === 'cancelled') {
    return {
      code: normalizedCode,
      message: uz
        ? 'Sinxronizatsiya bekor qilindi. Keyinroq qayta urinib koʻring.'
        : 'Sync was interrupted. Please try again.',
      isOffline: false,
      isQuota: false,
      isPermission: false,
    };
  }

  return {
    code: normalizedCode || 'unknown',
    message: uz
      ? 'Sinxronizatsiya vaqtida kutilmagan xatolik yuz berdi. Oʻzgarishlaringiz qurilmada xavfsiz saqlangan.'
      : 'An unexpected sync error occurred. Your changes remain safely saved on this device.',
    isOffline: false,
    isQuota: false,
    isPermission: false,
  };
}

/**
 * Defense-in-depth sanitizer for any error text rendered in the UI.
 * Prevents raw JSON, authInfo, userId, emails, tokens, or provider internals from reaching users.
 */
export function sanitizeErrorForDisplay(
  raw: string | null | undefined,
  lang: Language = 'uz',
): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (RAW_JSON_OBJECT_PATTERN.test(trimmed) || SENSITIVE_PATTERN.test(trimmed)) {
    return formatSyncError(trimmed, lang).message;
  }
  return trimmed;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  if (error instanceof FirestoreOperationError) {
    throw error;
  }
  const rawMessage = error instanceof Error ? error.message : String(error ?? '');
  const code = extractErrorCode(error) || 'unknown';
  const errInfo: FirestoreErrorInfo = {
    error: rawMessage,
    code,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  // Log redacted internal diagnostics without dumping emails, UIDs, tokens, passwords, or provider metadata.
  // Downgrade expected offline/unavailable states to console.warn so graceful offline fallback does not spam errors.
  const redactedPath = path ? path.replace(/^(users\/)[^/]+/, '$1[uid]') : path;
  const logPayload = {
    code,
    operationType,
    path: redactedPath,
    error: redactSensitiveText(rawMessage),
    isAuthenticated: Boolean(auth.currentUser),
    emailVerified: Boolean(auth.currentUser?.emailVerified),
  };
  if (code === 'unavailable' || isOfflineError(error)) {
    console.warn('Firestore unavailable (operating offline):', logPayload);
  } else {
    console.error('Firestore Error:', logPayload);
  }
  throw new FirestoreOperationError(
    `Firestore ${operationType} failed (${code})`,
    code,
    errInfo,
  );
}

export type BrowserConnectivityState = 'online' | 'offline' | 'unknown';

export function getBrowserConnectivityState(
  nav: {onLine?: boolean} | undefined = typeof navigator !== 'undefined' ? navigator : undefined,
): BrowserConnectivityState {
  if (!nav || typeof nav.onLine === 'undefined') return 'unknown';
  return nav.onLine === false ? 'offline' : 'online';
}

export function isDefinitelyOffline(
  nav: {onLine?: boolean} | undefined = typeof navigator !== 'undefined' ? navigator : undefined,
): boolean {
  return getBrowserConnectivityState(nav) === 'offline';
}

export type ConnectionCheckResult =
  | {status: 'online'}
  | {status: 'offline'; message: string}
  | {status: 'misconfigured'; message: string};

const DEFAULT_CONNECTION_PROBE_TIMEOUT_MS = 7_500;
const OFFLINE_CONNECTION_MESSAGE = 'Firestore offline — working with local device storage.';

let connectionCheckPromise: Promise<ConnectionCheckResult> | null = null;
let networkPausedByOfflineGuard = false;
let networkTransitionPromise: Promise<void> | null = null;
let activeConnectionProbes = 0;

export function resetConnectionCheckCache(): void {
  connectionCheckPromise = null;
}

export function isFirestoreNetworkPaused(): boolean {
  return networkPausedByOfflineGuard;
}

function beginProbeLogSilence(): void {
  activeConnectionProbes += 1;
  if (activeConnectionProbes === 1) {
    try {
      setLogLevel('silent');
    } catch {
      // Non-fatal in non-browser/mocked environments
    }
  }
}

function endProbeLogSilence(): void {
  activeConnectionProbes = Math.max(0, activeConnectionProbes - 1);
  if (activeConnectionProbes === 0) {
    try {
      setLogLevel('error');
    } catch {
      // Non-fatal in non-browser/mocked environments
    }
  }
}

async function runSerializedNetworkTransition(
  shouldPause: boolean,
  action: () => Promise<void>,
): Promise<void> {
  if (networkTransitionPromise) {
    await networkTransitionPromise.catch(() => {});
  }
  let task: Promise<void> | null = null;
  task = (async () => {
    try {
      await action();
      networkPausedByOfflineGuard = shouldPause;
    } catch {
      // Keep best-effort state consistent
      networkPausedByOfflineGuard = shouldPause;
    } finally {
      if (networkTransitionPromise === task) {
        networkTransitionPromise = null;
      }
    }
  })();
  networkTransitionPromise = task;
  await task;
}

export async function ensureFirestoreNetworkEnabled(): Promise<void> {
  if (!networkPausedByOfflineGuard && !networkTransitionPromise) return;
  if (networkTransitionPromise) {
    await networkTransitionPromise.catch(() => {});
  }
  if (!networkPausedByOfflineGuard) return;
  await runSerializedNetworkTransition(false, async () => {
    await enableNetwork(db);
  });
}

async function pauseFirestoreNetworkForOfflineProbe(): Promise<void> {
  await runSerializedNetworkTransition(true, async () => {
    await disableNetwork(db);
  });
}

/**
 * Startup connectivity check against the configured Enterprise Firestore database.
 * Note: Under default-deny rules, permission-denied confirms live server reachability
 * without exposing any public test document.
 * Explicitly distinguishes navigator.onLine === false (offline), true (online),
 * and undefined / missing navigator (unknown — do NOT assume offline).
 *
 * Uses a bounded timeout strictly under Firestore's internal 10s OnlineStateTracker
 * timeout and tears down the hanging watch stream via disableNetwork() so offline
 * or firewalled clients fall back cleanly without emitting unhandled SDK console.error logs.
 */
export function testConnection(options?: {
  navigator?: {onLine?: boolean} | undefined;
  probe?: () => Promise<unknown>;
  bypassCache?: boolean;
  timeoutMs?: number;
  onTimeout?: () => Promise<void> | void;
}): Promise<ConnectionCheckResult> {
  const hasExplicitNavigator = Boolean(options && 'navigator' in options);
  const nav = hasExplicitNavigator
    ? options?.navigator
    : typeof navigator !== 'undefined'
    ? navigator
    : undefined;

  if (isDefinitelyOffline(nav)) {
    return Promise.resolve({
      status: 'offline',
      message: OFFLINE_CONNECTION_MESSAGE,
    });
  }

  const isCustomProbe = Boolean(options?.probe);
  const useCache =
    !options?.bypassCache &&
    !isCustomProbe &&
    !hasExplicitNavigator &&
    options?.timeoutMs === undefined &&
    !options?.onTimeout;
  if (useCache && connectionCheckPromise) return connectionCheckPromise;

  const timeoutMs =
    typeof options?.timeoutMs === 'number' && options.timeoutMs > 0
      ? options.timeoutMs
      : isCustomProbe
      ? 0
      : DEFAULT_CONNECTION_PROBE_TIMEOUT_MS;

  const task = (async (): Promise<ConnectionCheckResult> => {
    if (!isCustomProbe) {
      beginProbeLogSilence();
      await ensureFirestoreNetworkEnabled();
    }

    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const probePromise = (
        options?.probe
          ? Promise.resolve().then(() => options.probe!())
          : getDocFromServer(doc(db, 'test', 'connection'))
      );
      // Prevent dangling unhandled rejections if the timeout branch wins first
      void probePromise.catch(() => {});

      if (timeoutMs > 0) {
        let timedOut = false;
        const timeoutPromise = new Promise<'__probe_timeout__'>((resolve) => {
          timer = setTimeout(() => {
            timedOut = true;
            resolve('__probe_timeout__');
          }, timeoutMs);
        });

        const raceOutcome = await Promise.race([
          probePromise.then(() => 'ok' as const),
          timeoutPromise,
        ]);

        if (timedOut || raceOutcome === '__probe_timeout__') {
          if (options?.onTimeout) {
            await Promise.resolve(options.onTimeout()).catch(() => {});
          } else if (!isCustomProbe) {
            await pauseFirestoreNetworkForOfflineProbe();
          }
          return {
            status: 'offline',
            message: OFFLINE_CONNECTION_MESSAGE,
          } as const;
        }
      } else {
        await probePromise;
      }

      return {status: 'online'} as const;
    } catch (error) {
      const code = extractErrorCode(error) ?? '';
      if (code === 'permission-denied') {
        return {status: 'online'} as const;
      }
      if (isOfflineError(error)) {
        return {
          status: 'offline',
          message: OFFLINE_CONNECTION_MESSAGE,
        } as const;
      }
      console.warn('Firestore connection check warning:', code || 'unknown');
      return {
        status: 'misconfigured',
        message: formatSyncError(error, 'en').message,
      } as const;
    } finally {
      if (timer !== null) {
        clearTimeout(timer);
      }
      if (!isCustomProbe) {
        endProbeLogSilence();
      }
    }
  })();

  if (useCache) {
    connectionCheckPromise = task;
    // Do not permanently cache transient offline/error states so later reconnects can retry.
    void task.then((res) => {
      if (res.status !== 'online' && connectionCheckPromise === task) {
        connectionCheckPromise = null;
      }
    });
  }
  return task;
}

export function getOrCreateDeviceId(): string {
  const key = 'my_life_os_device_id_v1';
  try {
    const existing = localStorage.getItem(key);
    if (existing && /^[a-zA-Z0-9_-]{4,80}$/.test(existing)) return existing;
    const generated = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(key, generated);
    return generated;
  } catch {
    return 'dev_browser_fallback';
  }
}

export function isValidFirestoreId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

export function sanitizeFirestoreId(raw: string, prefix = 'rec'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  if (cleaned.length > 0) return cleaned;
  return `${prefix}_${Date.now().toString(36)}`;
}
