import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import {initializeApp, deleteApp, FirebaseApp} from 'firebase/app';
import {
  getAuth,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendEmailVerification,
  applyActionCode,
  reauthenticateWithCredential,
  EmailAuthProvider,
  deleteUser,
  Auth,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  connectFirestoreEmulator,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  documentId,
  writeBatch,
  serverTimestamp,
  Query,
  QuerySnapshot,
  QueryDocumentSnapshot,
  DocumentData,
  Firestore,
} from 'firebase/firestore';
import {
  assertSafeEmulatorEnv,
  DEMO_PROJECT_ID,
} from './helpers/emulatorEnv';
import {
  isValidFinanceTxType,
  mergeTasksDomain,
  mergeTransactionsDomain,
  computeSyncRecordHash,
} from '../src/lib/accountLogic';
import type {FinanceTransaction, TaskItem} from '../src/types';

// ---------------------------------------------------------------------------
// Hard safety guard — never connects to production or imports prod config
// ---------------------------------------------------------------------------
const envCfg = assertSafeEmulatorEnv();
assert.equal(envCfg.projectId, DEMO_PROJECT_ID);

const SYNTHETIC_CONFIG = {
  apiKey: 'demo-api-key-only',
  authDomain: `${DEMO_PROJECT_ID}.firebaseapp.com`,
  projectId: DEMO_PROJECT_ID,
};

const appsToCleanup: FirebaseApp[] = [];

function createIsolatedClient(label: string): {app: FirebaseApp; auth: Auth; db: Firestore} {
  const app = initializeApp(SYNTHETIC_CONFIG, `emu_${label}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const auth = getAuth(app);
  const db = getFirestore(app);
  connectAuthEmulator(auth, `http://${envCfg.authHostPort}`, {disableWarnings: true});
  connectFirestoreEmulator(db, envCfg.firestoreHost, envCfg.firestorePort);
  appsToCleanup.push(app);
  return {app, auth, db};
}

async function fetchAuthEmulatorOobCode(email: string, requestType: 'VERIFY_EMAIL'): Promise<string> {
  const url = `http://${envCfg.authHostPort}/emulator/v1/projects/${DEMO_PROJECT_ID}/oobCodes`;
  const res = await fetch(url);
  assert.equal(res.ok, true, `Failed to query Auth Emulator oobCodes endpoint: ${res.status}`);
  const body = (await res.json()) as {
    oobCodes?: Array<{email?: string; requestType?: string; oobCode?: string}>;
  };
  const match = (body.oobCodes || [])
    .reverse()
    .find((item) => item.email?.toLowerCase() === email.toLowerCase() && item.requestType === requestType);
  assert.ok(match?.oobCode, `No ${requestType} oobCode found for ${email} in Auth Emulator`);
  return match.oobCode;
}

async function verifyEmailViaEmulator(auth: Auth, user: User): Promise<void> {
  await sendEmailVerification(user);
  const oobCode = await fetchAuthEmulatorOobCode(user.email!, 'VERIFY_EMAIL');
  await applyActionCode(auth, oobCode);
  await user.reload();
  await user.getIdToken(true);
}

async function createVerifiedUser(
  label: string,
  email: string,
  password: string,
): Promise<{app: FirebaseApp; auth: Auth; db: Firestore; user: User}> {
  const client = createIsolatedClient(label);
  const cred = await createUserWithEmailAndPassword(client.auth, email, password);
  await verifyEmailViaEmulator(client.auth, cred.user);
  assert.equal(client.auth.currentUser?.emailVerified, true);
  return {...client, user: client.auth.currentUser!};
}

function getErrCode(err: unknown): string {
  return String((err as {code?: unknown})?.code || '');
}

async function assertRejectedWithCode(fn: () => Promise<unknown>, allowedCodes: string[]): Promise<string> {
  try {
    await fn();
  } catch (err) {
    const code = getErrCode(err);
    assert.ok(
      allowedCodes.some((allowed) => code.includes(allowed)),
      `Expected error code in [${allowedCodes.join(', ')}], got "${code}" (${String(err)})`,
    );
    return code;
  }
  assert.fail(`Expected rejection with code in [${allowedCodes.join(', ')}], but call succeeded`);
}

function makeTaskDoc(uid: string, id: string, title: string, revision = 1, deleted = false) {
  return {
    uid,
    id,
    title,
    date: '2026-12-29',
    completed: false,
    deleted,
    revision,
    payload: {
      id,
      title,
      priority: 'medium',
      category: 'Personal',
      completed: false,
      dueDate: '2026-12-29',
      createdAt: '2026-12-29T00:00:00.000Z',
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function makeTxDoc(
  uid: string,
  id: string,
  txType: 'income' | 'expense' | 'saving' | 'withdrawal',
  amount: number,
  revision = 1,
) {
  return {
    uid,
    id,
    date: '2026-12-29',
    txType,
    amount,
    deleted: false,
    revision,
    payload: {
      id,
      type: txType,
      amount,
      category: txType === 'withdrawal' ? 'Savings Withdrawal' : 'General',
      note: `Test ${txType}`,
      date: '2026-12-29',
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

const tsSuffix = Date.now().toString(36);
const TEST_PASS = 'DemoPass!2026#';

before(() => {
  // Confirm loopback-only safety before any test executes
  assert.match(envCfg.authHost, /^(127\.0\.0\.1|localhost)$/);
  assert.match(envCfg.firestoreHost, /^(127\.0\.0\.1|localhost)$/);
});

after(async () => {
  for (const app of appsToCleanup) {
    try {
      await deleteApp(app);
    } catch {
      // Ignore cleanup errors for already-deleted apps
    }
  }
});

// ---------------------------------------------------------------------------
// STEP 2: Auth Emulator Integration Tests
// ---------------------------------------------------------------------------

test('Auth 1. Account creation, auth state transitions, sign-out, and sign-in', async () => {
  const {auth} = createIsolatedClient('auth1');
  const email = `auth1_${tsSuffix}@example.test`;
  const events: Array<string | null> = [];
  const unsub = onAuthStateChanged(auth, (u) => {
    events.push(u ? u.uid : null);
  });

  try {
    const created = await createUserWithEmailAndPassword(auth, email, TEST_PASS);
    assert.equal(created.user.email, email);
    assert.equal(created.user.emailVerified, false);

    await signOut(auth);
    assert.equal(auth.currentUser, null);

    const signedIn = await signInWithEmailAndPassword(auth, email, TEST_PASS);
    assert.equal(signedIn.user.uid, created.user.uid);
    assert.equal(signedIn.user.uid, created.user.uid);
    assert.ok(auth.currentUser !== null);

    // Allow final auth listener tick
    await new Promise((r) => setTimeout(r, 50));
    assert.ok(events.includes(created.user.uid), 'onAuthStateChanged should emit signed-in uid');
    assert.ok(events.includes(null), 'onAuthStateChanged should emit null after sign-out');
  } finally {
    unsub();
  }
});

test('Auth 2. Invalid credentials, weak password, and duplicate email fail as expected', async () => {
  const {auth} = createIsolatedClient('auth2');
  const email = `auth2_${tsSuffix}@example.test`;

  await assertRejectedWithCode(
    () => createUserWithEmailAndPassword(auth, email, '123'),
    ['auth/weak-password'],
  );

  await createUserWithEmailAndPassword(auth, email, TEST_PASS);
  await assertRejectedWithCode(
    () => createUserWithEmailAndPassword(auth, email, TEST_PASS),
    ['auth/email-already-in-use'],
  );

  await signOut(auth);
  await assertRejectedWithCode(
    () => signInWithEmailAndPassword(auth, email, 'WrongPass!999'),
    ['auth/wrong-password', 'auth/invalid-credential'],
  );
  await assertRejectedWithCode(
    () => signInWithEmailAndPassword(auth, `missing_${tsSuffix}@example.test`, TEST_PASS),
    ['auth/user-not-found', 'auth/invalid-credential'],
  );
});

test('Auth 3. Real email verification via Auth Emulator updates token claim and unlocks verified Firestore collections', async () => {
  const {auth, db} = createIsolatedClient('auth3');
  const email = `auth3_${tsSuffix}@example.test`;
  const {user} = await createUserWithEmailAndPassword(auth, email, TEST_PASS);
  const uid = user.uid;

  // Unverified: permitted on profile/main, private/account, syncState/meta
  await setDoc(doc(db, 'users', uid, 'profile', 'main'), {
    uid,
    displayName: 'Unverified User',
    preferredLanguage: 'en',
    themePreference: 'light',
    timeZone: 'UTC',
    onboardingCompleted: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await setDoc(doc(db, 'users', uid, 'private', 'account'), {
    uid,
    email,
    emailVerified: false,
    providerIds: ['password'],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await setDoc(doc(db, 'users', uid, 'syncState', 'meta'), {
    uid,
    schemaVersion: 1,
    migrationStatus: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Unverified: denied on verified-only tasks collection
  await assertRejectedWithCode(
    () => setDoc(doc(db, 'users', uid, 'tasks', 't_gate'), makeTaskDoc(uid, 't_gate', 'Blocked Task')),
    ['permission-denied'],
  );

  // Real verification via Auth Emulator oobCode + applyActionCode + token refresh
  await verifyEmailViaEmulator(auth, user);
  const tokenResult = await user.getIdTokenResult(false);
  assert.equal(tokenResult.claims.email_verified, true);

  // Now verified: exact same tasks write and read succeed
  await setDoc(doc(db, 'users', uid, 'tasks', 't_gate'), makeTaskDoc(uid, 't_gate', 'Unlocked Task'));
  const snap = await getDoc(doc(db, 'users', uid, 'tasks', 't_gate'));
  assert.equal(snap.exists(), true);
  assert.equal(snap.data()?.title, 'Unlocked Task');
});

test('Auth 4. User A and User B sessions are strictly isolated in both Auth and Firestore', async () => {
  const userA = await createVerifiedUser('isoA', `iso_a_${tsSuffix}@example.test`, TEST_PASS);
  const userB = await createVerifiedUser('isoB', `iso_b_${tsSuffix}@example.test`, TEST_PASS);
  assert.notEqual(userA.user.uid, userB.user.uid);

  await setDoc(
    doc(userA.db, 'users', userA.user.uid, 'tasks', 'secret_a'),
    makeTaskDoc(userA.user.uid, 'secret_a', 'Alice Secret'),
  );
  await setDoc(
    doc(userA.db, 'users', userA.user.uid, 'transactions', 'tx_a'),
    makeTxDoc(userA.user.uid, 'tx_a', 'withdrawal', 50000),
  );

  // User B denied direct get, list query, update, and delete on User A's records
  await assertRejectedWithCode(
    () => getDoc(doc(userB.db, 'users', userA.user.uid, 'tasks', 'secret_a')),
    ['permission-denied'],
  );
  await assertRejectedWithCode(
    () =>
      getDocs(
        query(collection(userB.db, 'users', userA.user.uid, 'tasks'), where('uid', '==', userA.user.uid)),
      ),
    ['permission-denied'],
  );
  await assertRejectedWithCode(
    () =>
      updateDoc(doc(userB.db, 'users', userA.user.uid, 'tasks', 'secret_a'), {
        title: 'Hijacked',
        revision: 2,
        updatedAt: serverTimestamp(),
      }),
    ['permission-denied'],
  );
  await assertRejectedWithCode(
    () => deleteDoc(doc(userB.db, 'users', userA.user.uid, 'tasks', 'secret_a')),
    ['permission-denied'],
  );
  await assertRejectedWithCode(
    () => getDoc(doc(userB.db, 'users', userA.user.uid, 'transactions', 'tx_a')),
    ['permission-denied'],
  );
});

// ---------------------------------------------------------------------------
// STEP 3: Firestore Emulator Integration Tests
// ---------------------------------------------------------------------------

test('Firestore 1. CRUD lifecycle and cross-session sync preserve revisions and data', async () => {
  const email = `crud_${tsSuffix}@example.test`;
  const session1 = await createVerifiedUser('s1', email, TEST_PASS);
  const uid = session1.user.uid;

  // Create across collections
  const taskRef1 = doc(session1.db, 'users', uid, 'tasks', 't_sync_1');
  await setDoc(taskRef1, makeTaskDoc(uid, 't_sync_1', 'Initial Title', 1));
  await setDoc(doc(session1.db, 'users', uid, 'habits', 'h_sync_1'), {
    uid,
    id: 'h_sync_1',
    title: 'Read 20m',
    completedDates: ['2026-12-29'],
    deleted: false,
    revision: 1,
    payload: {id: 'h_sync_1', title: 'Read 20m'},
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Independent second authenticated session for the same user
  const session2 = createIsolatedClient('s2');
  await signInWithEmailAndPassword(session2.auth, email, TEST_PASS);

  const s2Snap = await getDoc(doc(session2.db, 'users', uid, 'tasks', 't_sync_1'));
  assert.equal(s2Snap.exists(), true);
  assert.equal(s2Snap.data()?.title, 'Initial Title');
  assert.equal(s2Snap.data()?.revision, 1);

  // Session 2 updates the task
  await updateDoc(doc(session2.db, 'users', uid, 'tasks', 't_sync_1'), {
    title: 'Updated from Session 2',
    completed: true,
    revision: 2,
    updatedAt: serverTimestamp(),
  });

  // Session 1 reads updated record
  const s1After = await getDoc(taskRef1);
  assert.equal(s1After.data()?.title, 'Updated from Session 2');
  assert.equal(s1After.data()?.completed, true);
  assert.equal(s1After.data()?.revision, 2);

  // Delete from Session 1 and verify removal from Session 2
  await deleteDoc(taskRef1);
  const s2Deleted = await getDoc(doc(session2.db, 'users', uid, 'tasks', 't_sync_1'));
  assert.equal(s2Deleted.exists(), false);
});

test('Firestore 2. Finance withdrawal type is preserved end-to-end across real Firestore read/write and merge', async () => {
  const {db, user} = await createVerifiedUser('fin', `fin_${tsSuffix}@example.test`, TEST_PASS);
  const uid = user.uid;

  const types: Array<'income' | 'expense' | 'saving' | 'withdrawal'> = [
    'income',
    'expense',
    'saving',
    'withdrawal',
  ];
  for (const t of types) {
    await setDoc(doc(db, 'users', uid, 'transactions', `tx_${t}`), makeTxDoc(uid, `tx_${t}`, t, 12500));
  }

  const snap = await getDocs(
    query(collection(db, 'users', uid, 'transactions'), where('uid', '==', uid)),
  );
  assert.equal(snap.size, 4);

  const cloudEnvelopes = snap.docs.map((d) => {
    const raw = d.data();
    const rawPayload = (raw.payload || {}) as Record<string, unknown>;
    const resolvedType = isValidFinanceTxType(rawPayload.type)
      ? rawPayload.type
      : isValidFinanceTxType(raw.txType)
      ? raw.txType
      : 'expense';
    return {
      id: d.id,
      deleted: Boolean(raw.deleted),
      revision: Number(raw.revision) || 1,
      updatedAtIso: new Date().toISOString(),
      payload: {...rawPayload, type: resolvedType} as FinanceTransaction,
    };
  });

  const withdrawalEnv = cloudEnvelopes.find((e) => e.id === 'tx_withdrawal');
  assert.ok(withdrawalEnv);
  assert.equal(withdrawalEnv.payload.type, 'withdrawal');

  const merged = mergeTransactionsDomain([], cloudEnvelopes, {});
  const mergedWithdrawal = merged.merged.find((tx) => tx.id === 'tx_withdrawal');
  assert.ok(mergedWithdrawal);
  assert.equal(mergedWithdrawal.type, 'withdrawal');
  assert.equal(mergedWithdrawal.amount, 12500);
});

test('Firestore 3. Conflict detection works on real Firestore Emulator envelopes (delete_vs_edit & local_delete_vs_cloud_edit)', async () => {
  const email = `conf_${tsSuffix}@example.test`;
  const s1 = await createVerifiedUser('conf1', email, TEST_PASS);
  const uid = s1.user.uid;

  const baseTask: TaskItem = {
    id: 't_conf_1',
    title: 'Original Task',
    date: '2026-12-29',
    priority: 'medium',
    category: 'personal',
    completed: false,
    createdAt: '2026-12-29T00:00:00.000Z',
  };
  const syncedRevs = {t_conf_1: 1};
  const syncedHashes = {t_conf_1: computeSyncRecordHash(baseTask)};

  await setDoc(doc(s1.db, 'users', uid, 'tasks', 't_conf_1'), {
    ...makeTaskDoc(uid, 't_conf_1', baseTask.title, 1),
    payload: baseTask,
  });

  // Case A: Cloud soft-deletes (rev 2) while local has offline edit -> delete_vs_edit
  await updateDoc(doc(s1.db, 'users', uid, 'tasks', 't_conf_1'), {
    deleted: true,
    revision: 2,
    updatedAt: serverTimestamp(),
  });
  const delSnap = await getDoc(doc(s1.db, 'users', uid, 'tasks', 't_conf_1'));
  const delRaw = delSnap.data()!;
  const offlineEditedTask: TaskItem = {...baseTask, title: 'Offline Local Edit'};

  const resA = mergeTasksDomain(
    [offlineEditedTask],
    [
      {
        id: 't_conf_1',
        deleted: Boolean(delRaw.deleted),
        revision: Number(delRaw.revision),
        updatedAtIso: new Date().toISOString(),
        payload: delRaw.payload as TaskItem,
      },
    ],
    {},
    syncedRevs,
    syncedHashes,
  );
  assert.equal(resA.conflicts.length, 1);
  assert.equal(resA.conflicts[0].conflictKind, 'delete_vs_edit');

  // Case B: Cloud edits (rev 3, deleted: false) while local has offline deletion tombstone -> local_delete_vs_cloud_edit
  const cloudEditedPayload: TaskItem = {...baseTask, title: 'Newer Cloud Edit'};
  await updateDoc(doc(s1.db, 'users', uid, 'tasks', 't_conf_1'), {
    deleted: false,
    title: cloudEditedPayload.title,
    payload: cloudEditedPayload,
    revision: 3,
    updatedAt: serverTimestamp(),
  });
  const editSnap = await getDoc(doc(s1.db, 'users', uid, 'tasks', 't_conf_1'));
  const editRaw = editSnap.data()!;

  const resB = mergeTasksDomain(
    [],
    [
      {
        id: 't_conf_1',
        deleted: Boolean(editRaw.deleted),
        revision: Number(editRaw.revision),
        updatedAtIso: new Date().toISOString(),
        payload: editRaw.payload as TaskItem,
      },
    ],
    {t_conf_1: '2026-12-29T01:00:00.000Z'},
    syncedRevs,
    syncedHashes,
  );
  assert.equal(resB.conflicts.length, 1);
  assert.equal(resB.conflicts[0].conflictKind, 'local_delete_vs_cloud_edit');
});

test('Firestore 4. >500 records: multi-batch write, DocumentSnapshot pagination, AND string documentId() cursor deletion', async () => {
  const {db, user} = await createVerifiedUser('bulk', `bulk_${tsSuffix}@example.test`, TEST_PASS);
  const uid = user.uid;
  const TOTAL_DOCS = 550;
  const WRITE_CHUNK = 300; // Matches BATCH_CHUNK_SIZE in src/lib/syncEngine.ts

  // 1. Write 550 documents across 2 real Firestore writeBatches (300 + 250)
  const writtenIds: string[] = [];
  for (let start = 0; start < TOTAL_DOCS; start += WRITE_CHUNK) {
    const end = Math.min(start + WRITE_CHUNK, TOTAL_DOCS);
    const batch = writeBatch(db);
    for (let i = start; i < end; i++) {
      const id = `bulk_${String(i).padStart(4, '0')}`;
      writtenIds.push(id);
      batch.set(doc(db, 'users', uid, 'tasks', id), makeTaskDoc(uid, id, `Bulk Task ${i}`));
    }
    await batch.commit();
  }
  assert.equal(writtenIds.length, TOTAL_DOCS);

  // 2. Paginated read using DocumentSnapshot cursor (matches listUserSubcollection)
  const readIds = new Set<string>();
  let lastDoc: QueryDocumentSnapshot<DocumentData> | null = null;
  let readPages = 0;
  while (true) {
    const q: Query<DocumentData> = lastDoc
      ? query(
          collection(db, 'users', uid, 'tasks'),
          where('uid', '==', uid),
          orderBy(documentId()),
          startAfter(lastDoc),
          limit(200),
        )
      : query(
          collection(db, 'users', uid, 'tasks'),
          where('uid', '==', uid),
          orderBy(documentId()),
          limit(200),
        );
    const snap: QuerySnapshot<DocumentData> = await getDocs(q);
    if (snap.empty) break;
    readPages += 1;
    snap.forEach((d: QueryDocumentSnapshot<DocumentData>) => readIds.add(d.id));
    lastDoc = snap.docs[snap.docs.length - 1];
    if (snap.size < 200) break;
  }
  assert.equal(readPages, 3); // 200 + 200 + 150
  assert.equal(readIds.size, TOTAL_DOCS);
  assert.equal(readIds.has('bulk_0000'), true);
  assert.equal(readIds.has('bulk_0549'), true);

  // 3. Explicit test of plain STRING document-ID cursor used by defaultDeleteSubcollectionBatch
  //    in src/lib/syncEngine.ts:2423-2449: startAfter(afterId) where afterId is a string
  let afterId: string | null = null;
  let deletedTotal = 0;
  let deleteRounds = 0;
  while (true) {
    const q: Query<DocumentData> = afterId
      ? query(
          collection(db, 'users', uid, 'tasks'),
          where('uid', '==', uid),
          orderBy(documentId()),
          startAfter(afterId), // Exact plain-string cursor pattern from syncEngine.ts
          limit(200),
        )
      : query(
          collection(db, 'users', uid, 'tasks'),
          where('uid', '==', uid),
          orderBy(documentId()),
          limit(200),
        );
    const snap: QuerySnapshot<DocumentData> = await getDocs(q);
    if (snap.empty) break;
    const batch = writeBatch(db);
    snap.forEach((d: QueryDocumentSnapshot<DocumentData>) => batch.delete(d.ref));
    await batch.commit();
    deletedTotal += snap.size;
    deleteRounds += 1;
    const tail: QueryDocumentSnapshot<DocumentData> | undefined = snap.docs[snap.docs.length - 1];
    if (!tail || snap.size < 200) break;
    afterId = tail.id;
  }

  assert.equal(deleteRounds, 3);
  assert.equal(deletedTotal, TOTAL_DOCS);

  // Confirm 0 documents remain
  const remaining = await getDocs(
    query(collection(db, 'users', uid, 'tasks'), where('uid', '==', uid), limit(10)),
  );
  assert.equal(remaining.size, 0);
});

// ---------------------------------------------------------------------------
// STEP 4: Full Account Lifecycle Integration Test
// ---------------------------------------------------------------------------

test('Lifecycle 1. Creation -> verification -> sync -> account switch -> failed/valid reauth -> deletion', async () => {
  const client = createIsolatedClient('life');
  const emailA = `life_a_${tsSuffix}@example.test`;
  const emailB = `life_b_${tsSuffix}@example.test`;
  const unameA = `life_a_${tsSuffix.slice(-6)}`.toLowerCase().replace(/[^a-z0-9_]/g, 'x');

  // 1. Create User A (unverified initially)
  const credA = await createUserWithEmailAndPassword(client.auth, emailA, TEST_PASS);
  const uidA = credA.user.uid;
  await setDoc(doc(client.db, 'users', uidA, 'profile', 'main'), {
    uid: uidA,
    displayName: 'Life User A',
    username: unameA,
    preferredLanguage: 'en',
    themePreference: 'light',
    timeZone: 'UTC',
    onboardingCompleted: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await setDoc(doc(client.db, 'usernames', unameA), {
    uid: uidA,
    username: unameA,
    createdAt: serverTimestamp(),
  });
  await setDoc(doc(client.db, 'users', uidA, 'private', 'account'), {
    uid: uidA,
    email: emailA,
    emailVerified: false,
    providerIds: ['password'],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await setDoc(doc(client.db, 'users', uidA, 'syncState', 'meta'), {
    uid: uidA,
    schemaVersion: 1,
    migrationStatus: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 2. Verify User A and sync protected data
  await verifyEmailViaEmulator(client.auth, credA.user);
  await setDoc(doc(client.db, 'users', uidA, 'tasks', 'life_t1'), makeTaskDoc(uidA, 'life_t1', 'User A Task'));
  await setDoc(
    doc(client.db, 'users', uidA, 'transactions', 'life_tx1'),
    makeTxDoc(uidA, 'life_tx1', 'withdrawal', 9900),
  );

  // 3. Switch to User B on the exact same client instance
  await signOut(client.auth);
  const credB = await createUserWithEmailAndPassword(client.auth, emailB, TEST_PASS);
  await verifyEmailViaEmulator(client.auth, credB.user);
  assert.notEqual(credB.user.uid, uidA);

  // User B cannot access User A's synced records or username claim deletion
  await assertRejectedWithCode(
    () => getDoc(doc(client.db, 'users', uidA, 'tasks', 'life_t1')),
    ['permission-denied'],
  );
  await assertRejectedWithCode(
    () => getDoc(doc(client.db, 'users', uidA, 'profile', 'main')),
    ['permission-denied'],
  );
  await assertRejectedWithCode(
    () => deleteDoc(doc(client.db, 'usernames', unameA)),
    ['permission-denied'],
  );

  // 4. Switch back to User A and test failed reauthentication (preserves cloud data)
  await signOut(client.auth);
  await signInWithEmailAndPassword(client.auth, emailA, TEST_PASS);
  const wrongCred = EmailAuthProvider.credential(emailA, 'WrongReauth!123');
  await assertRejectedWithCode(
    () => reauthenticateWithCredential(client.auth.currentUser!, wrongCred),
    ['auth/wrong-password', 'auth/invalid-credential'],
  );
  const stillThere = await getDoc(doc(client.db, 'users', uidA, 'tasks', 'life_t1'));
  assert.equal(stillThere.exists(), true, 'Failed reauth must not delete cloud data');

  // 5. Succeed reauthentication -> delete subcollections + core docs + username + Auth user
  const goodCred = EmailAuthProvider.credential(emailA, TEST_PASS);
  await reauthenticateWithCredential(client.auth.currentUser!, goodCred);

  await deleteDoc(doc(client.db, 'users', uidA, 'tasks', 'life_t1'));
  await deleteDoc(doc(client.db, 'users', uidA, 'transactions', 'life_tx1'));
  await deleteDoc(doc(client.db, 'usernames', unameA));
  await deleteDoc(doc(client.db, 'users', uidA, 'syncState', 'meta'));
  await deleteDoc(doc(client.db, 'users', uidA, 'private', 'account'));
  await deleteDoc(doc(client.db, 'users', uidA, 'profile', 'main'));
  await deleteUser(client.auth.currentUser!);

  assert.equal(client.auth.currentUser, null);
  await assertRejectedWithCode(
    () => signInWithEmailAndPassword(client.auth, emailA, TEST_PASS),
    ['auth/user-not-found', 'auth/invalid-credential'],
  );
});
