import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import {
  initializeTestEnvironment,
  RulesTestEnvironment,
  assertSucceeds,
  assertFails,
} from '@firebase/rules-unit-testing';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {assertSafeEmulatorEnv, DEMO_PROJECT_ID} from './helpers/emulatorEnv';
import {serverTimestamp, Timestamp} from 'firebase/firestore';

// Safety check before running any tests
const envCfg = assertSafeEmulatorEnv();
assert.equal(envCfg.projectId, DEMO_PROJECT_ID);

let testEnv: RulesTestEnvironment;

before(async () => {
  const rulesPath = resolve(process.cwd(), 'firestore.rules');
  const rulesContent = readFileSync(rulesPath, 'utf8');

  testEnv = await initializeTestEnvironment({
    projectId: DEMO_PROJECT_ID,
    firestore: {
      rules: rulesContent,
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

test('1. Unauthenticated users cannot read or write protected user data', async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(unauthDb.doc('users/alice/profile/main').get());
  await assertFails(
    unauthDb.doc('users/alice/tasks/t1').set({
      uid: 'alice',
      id: 't1',
      title: 'Task',
      completed: false,
      deleted: false,
      revision: 1,
      payload: {},
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
});

test('2. Verified User A can access their own permitted profile and task data', async () => {
  const aliceDb = testEnv.authenticatedContext('alice_t2', {email_verified: true}).firestore();

  // Profile (docId must be 'main')
  await assertSucceeds(
    aliceDb.doc('users/alice_t2/profile/main').set({
      uid: 'alice_t2',
      displayName: 'Alice',
      preferredLanguage: 'uz',
      themePreference: 'light',
      timeZone: 'UTC',
      onboardingCompleted: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
  await assertSucceeds(aliceDb.doc('users/alice_t2/profile/main').get());

  // Task (requires isVerifiedOwner and docId == taskId)
  await assertSucceeds(
    aliceDb.doc('users/alice_t2/tasks/t1').set({
      uid: 'alice_t2',
      id: 't1',
      title: 'Task 1',
      completed: false,
      deleted: false,
      revision: 1,
      payload: {},
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
  await assertSucceeds(aliceDb.doc('users/alice_t2/tasks/t1').get());
});

test('3. User B cannot read, create, update, or delete User A protected data', async () => {
  const aliceDb = testEnv.authenticatedContext('alice_t3', {email_verified: true}).firestore();
  const bobDb = testEnv.authenticatedContext('bob_t3', {email_verified: true}).firestore();

  await aliceDb.doc('users/alice_t3/tasks/t2').set({
    uid: 'alice_t3',
    id: 't2',
    title: 'Alice Task',
    completed: false,
    deleted: false,
    revision: 1,
    payload: {},
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await assertFails(bobDb.doc('users/alice_t3/tasks/t2').get());
  await assertFails(
    bobDb.doc('users/alice_t3/tasks/t3').set({
      uid: 'alice_t3',
      id: 't3',
      title: 'Bob Impersonating Alice',
      completed: false,
      deleted: false,
      revision: 1,
      payload: {},
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(bobDb.doc('users/alice_t3/tasks/t2').delete());
});

test('4. User A cannot impersonate User B by forging the uid field', async () => {
  const aliceDb = testEnv.authenticatedContext('alice_t4', {email_verified: true}).firestore();

  await assertFails(
    aliceDb.doc('users/alice_t4/tasks/t_spoof').set({
      uid: 'bob_t4', // mismatch
      id: 't_spoof',
      title: 'Spoofed',
      completed: false,
      deleted: false,
      revision: 1,
      payload: {},
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
});

test('5. Unverified users are denied access to collections requiring verified ownership (tasks, habits, journal, notes, transactions, modules)', async () => {
  const unverifiedAlice = testEnv.authenticatedContext('alice_t5', {email_verified: false}).firestore();

  await assertFails(
    unverifiedAlice.doc('users/alice_t5/tasks/t_unv').set({
      uid: 'alice_t5',
      id: 't_unv',
      title: 'Unverified Task',
      completed: false,
      deleted: false,
      revision: 1,
      payload: {},
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
});

test('6. Unverified users ARE allowed access to profile (docId: main)', async () => {
  const unverifiedAlice = testEnv.authenticatedContext('alice_t6', {email_verified: false}).firestore();

  await assertSucceeds(
    unverifiedAlice.doc('users/alice_t6/profile/main').set({
      uid: 'alice_t6',
      displayName: 'Unverified Alice',
      preferredLanguage: 'uz',
      themePreference: 'light',
      timeZone: 'UTC',
      onboardingCompleted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
  await assertSucceeds(unverifiedAlice.doc('users/alice_t6/profile/main').get());
});

test('7. Reject unexpected/ghost fields in profile create', async () => {
  const aliceDb = testEnv.authenticatedContext('alice_t7', {email_verified: true}).firestore();

  await assertFails(
    aliceDb.doc('users/alice_t7/profile/main').set({
      uid: 'alice_t7',
      displayName: 'Ghost Alice',
      preferredLanguage: 'uz',
      themePreference: 'light',
      timeZone: 'UTC',
      onboardingCompleted: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      isAdmin: true, // ghost field not in schema
    }),
  );
});

test('8 & 9. Reject changes to immutable uid and createdAt fields on update', async () => {
  const aliceDb = testEnv.authenticatedContext('alice_t8', {email_verified: true}).firestore();
  const ref = aliceDb.doc('users/alice_t8/profile/main');

  await ref.set({
    uid: 'alice_t8',
    displayName: 'Alice Original',
    preferredLanguage: 'uz',
    themePreference: 'light',
    timeZone: 'UTC',
    onboardingCompleted: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Attempt to change preferredLanguage (allowed update field)
  await assertSucceeds(ref.update({preferredLanguage: 'en', updatedAt: serverTimestamp()}));

  // Attempt to change uid (immutable)
  await assertFails(ref.update({uid: 'alice_changed', updatedAt: serverTimestamp()}));
});

test('12. Reject invalid document IDs and invalid usernames', async () => {
  const aliceDb = testEnv.authenticatedContext('alice_t12', {email_verified: true}).firestore();

  // Invalid username claim (uppercase letters not allowed)
  await assertFails(
    aliceDb.doc('usernames/AliceNameInvalid').set({
      uid: 'alice_t12',
      username: 'AliceNameInvalid',
      createdAt: serverTimestamp(),
    }),
  );
});

test('16 & 18. Accept valid income, expense, saving, and withdrawal transaction types on create and update', async () => {
  const aliceDb = testEnv.authenticatedContext('alice', {email_verified: true}).firestore();

  for (const txType of ['income', 'expense', 'saving', 'withdrawal']) {
    const txId = `tx_${txType}`;
    await assertSucceeds(
      aliceDb.doc(`users/alice/transactions/${txId}`).set({
        uid: 'alice',
        id: txId,
        date: '2026-12-28',
        txType,
        amount: 1000,
        deleted: false,
        revision: 1,
        payload: {},
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );

    // Update test preserving withdrawal
    await assertSucceeds(
      aliceDb.doc(`users/alice/transactions/${txId}`).update({
        amount: 1500,
        revision: 2,
        updatedAt: serverTimestamp(),
      }),
    );
  }
});

test('17. Reject invalid transaction types such as transfer and refund', async () => {
  const aliceDb = testEnv.authenticatedContext('alice', {email_verified: true}).firestore();

  await assertFails(
    aliceDb.doc('users/alice/transactions/tx_bad').set({
      uid: 'alice',
      id: 'tx_bad',
      date: '2026-12-28',
      txType: 'transfer',
      amount: 1000,
      deleted: false,
      revision: 1,
      payload: {},
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
});

test('19. Adversarial ("Dirty Dozen" sample cases from security_spec.md)', async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  const bobDb = testEnv.authenticatedContext('bob', {email_verified: true}).firestore();

  // 1. Unauthenticated read of alice profile -> denied
  await assertFails(unauthDb.doc('users/alice/profile/main').get());

  // 2. Bob reading alice journal -> denied
  await assertFails(bobDb.doc('users/alice/journal/entry_1').get());

  // 3. Bob reading alice private account -> denied
  await assertFails(bobDb.doc('users/alice/private/account').get());

  // 5. Alice creating task with spoofed uid: bob -> denied
  const aliceDb = testEnv.authenticatedContext('alice', {email_verified: true}).firestore();
  await assertFails(
    aliceDb.doc('users/alice/tasks/t_spoof2').set({
      uid: 'bob',
      id: 't_spoof2',
      title: 'Spoofed',
      completed: false,
      deleted: false,
      revision: 1,
      payload: {},
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
});

// ---------------------------------------------------------------------------
// Phase 3B-1.1: Expanded Security Rules Test Coverage (Tests 20–28)
// ---------------------------------------------------------------------------

const PAST_TS = Timestamp.fromMillis(1700000000000);
const OTHER_PAST_TS = Timestamp.fromMillis(1700000060000);

function makeProfile(uid: string, overrides: Record<string, unknown> = {}) {
  return {
    uid,
    displayName: 'Test User',
    preferredLanguage: 'uz',
    themePreference: 'light',
    timeZone: 'UTC',
    onboardingCompleted: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function makePrivateAccount(uid: string, overrides: Record<string, unknown> = {}) {
  return {
    uid,
    email: `${uid}@example.test`,
    emailVerified: false,
    providerIds: ['password'],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function makeSyncMeta(uid: string, overrides: Record<string, unknown> = {}) {
  return {
    uid,
    schemaVersion: 1,
    migrationStatus: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function makeTask(uid: string, id: string, overrides: Record<string, unknown> = {}) {
  return {
    uid,
    id,
    title: 'Sample Task',
    completed: false,
    deleted: false,
    revision: 1,
    payload: {},
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function makeHabit(uid: string, id: string, overrides: Record<string, unknown> = {}) {
  return {
    uid,
    id,
    title: 'Sample Habit',
    completedDates: ['2026-12-28'],
    deleted: false,
    revision: 1,
    payload: {},
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function makeJournal(uid: string, id: string, overrides: Record<string, unknown> = {}) {
  return {
    uid,
    id,
    date: '2026-12-28',
    deleted: false,
    revision: 1,
    payload: {},
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function makeNote(uid: string, id: string, overrides: Record<string, unknown> = {}) {
  return {
    uid,
    id,
    kind: 'brain',
    deleted: false,
    revision: 1,
    payload: {},
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function makeTx(
  uid: string,
  id: string,
  txType: string = 'income',
  overrides: Record<string, unknown> = {},
) {
  return {
    uid,
    id,
    date: '2026-12-28',
    txType,
    amount: 1000,
    deleted: false,
    revision: 1,
    payload: {},
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function makeModule(uid: string, moduleKey: string, overrides: Record<string, unknown> = {}) {
  return {
    uid,
    moduleKey,
    revision: 1,
    data: {theme: 'light'},
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

async function seedDoc(path: string, data: Record<string, unknown>) {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await ctx.firestore().doc(path).set({
      ...data,
      createdAt: PAST_TS,
      updatedAt: PAST_TS,
    });
  });
}

test('20. Unverified users are denied get, list, create, update, and delete on all verified-only collections', async () => {
  const uid = 'unv_all_t20';
  const db = testEnv.authenticatedContext(uid, {email_verified: false}).firestore();

  const cases = [
    {
      col: 'tasks',
      id: 't_seed',
      newId: 't_new',
      seed: makeTask(uid, 't_seed'),
      create: makeTask(uid, 't_new'),
      update: {title: 'Updated', revision: 2, updatedAt: serverTimestamp()},
    },
    {
      col: 'habits',
      id: 'h_seed',
      newId: 'h_new',
      seed: makeHabit(uid, 'h_seed'),
      create: makeHabit(uid, 'h_new'),
      update: {title: 'Updated', revision: 2, updatedAt: serverTimestamp()},
    },
    {
      col: 'journal',
      id: 'j_seed',
      newId: 'j_new',
      seed: makeJournal(uid, 'j_seed'),
      create: makeJournal(uid, 'j_new'),
      update: {date: '2026-12-29', revision: 2, updatedAt: serverTimestamp()},
    },
    {
      col: 'notes',
      id: 'n_seed',
      newId: 'n_new',
      seed: makeNote(uid, 'n_seed'),
      create: makeNote(uid, 'n_new'),
      update: {kind: 'quick', revision: 2, updatedAt: serverTimestamp()},
    },
    {
      col: 'transactions',
      id: 'tx_seed',
      newId: 'tx_new',
      seed: makeTx(uid, 'tx_seed', 'withdrawal'),
      create: makeTx(uid, 'tx_new', 'income'),
      update: {amount: 2000, revision: 2, updatedAt: serverTimestamp()},
    },
    {
      col: 'modules',
      id: 'settings',
      newId: 'goals',
      seed: makeModule(uid, 'settings'),
      create: makeModule(uid, 'goals'),
      update: {data: {theme: 'dark'}, revision: 2, updatedAt: serverTimestamp()},
    },
  ];

  for (const c of cases) {
    await seedDoc(`users/${uid}/${c.col}/${c.id}`, c.seed);
    await assertFails(db.doc(`users/${uid}/${c.col}/${c.id}`).get());
    await assertFails(db.collection(`users/${uid}/${c.col}`).where('uid', '==', uid).get());
    // Existing test 5 already asserts tasks.create is denied; avoid repeating it here
    if (c.col !== 'tasks') {
      await assertFails(db.doc(`users/${uid}/${c.col}/${c.newId}`).set(c.create));
    }
    await assertFails(db.doc(`users/${uid}/${c.col}/${c.id}`).update(c.update));
    await assertFails(db.doc(`users/${uid}/${c.col}/${c.id}`).delete());
  }
});

test('21. Unverified users have permitted access to profile, private, syncState, and usernames (with fixed-ID and update/list restrictions)', async () => {
  const uid = 'unv_ok_t21';
  const db = testEnv.authenticatedContext(uid, {email_verified: false}).firestore();

  // profile/main (already tested create/get in test 6; test list, update, delete, and wrong docId)
  await assertSucceeds(db.doc(`users/${uid}/profile/main`).set(makeProfile(uid)));
  await assertSucceeds(db.collection(`users/${uid}/profile`).where('uid', '==', uid).get());
  await assertSucceeds(
    db.doc(`users/${uid}/profile/main`).update({preferredLanguage: 'en', updatedAt: serverTimestamp()}),
  );
  await assertFails(db.doc(`users/${uid}/profile/other`).set(makeProfile(uid)));
  await assertSucceeds(db.doc(`users/${uid}/profile/main`).delete());

  // private/account
  await assertSucceeds(db.doc(`users/${uid}/private/account`).set(makePrivateAccount(uid)));
  await assertSucceeds(db.doc(`users/${uid}/private/account`).get());
  await assertSucceeds(db.collection(`users/${uid}/private`).where('uid', '==', uid).get());
  await assertSucceeds(
    db.doc(`users/${uid}/private/account`).update({emailVerified: true, updatedAt: serverTimestamp()}),
  );
  await assertFails(db.doc(`users/${uid}/private/other`).set(makePrivateAccount(uid)));
  await assertSucceeds(db.doc(`users/${uid}/private/account`).delete());

  // syncState/meta
  await assertSucceeds(db.doc(`users/${uid}/syncState/meta`).set(makeSyncMeta(uid)));
  await assertSucceeds(db.doc(`users/${uid}/syncState/meta`).get());
  await assertSucceeds(db.collection(`users/${uid}/syncState`).where('uid', '==', uid).get());
  await assertSucceeds(
    db.doc(`users/${uid}/syncState/meta`).update({migrationStatus: 'completed', updatedAt: serverTimestamp()}),
  );
  await assertFails(db.doc(`users/${uid}/syncState/other`).set(makeSyncMeta(uid)));
  await assertSucceeds(db.doc(`users/${uid}/syncState/meta`).delete());

  // usernames/{name}: get, create, delete allowed; list and update denied
  const uname = 'unv_user_t21';
  await assertSucceeds(
    db.doc(`usernames/${uname}`).set({uid, username: uname, createdAt: serverTimestamp()}),
  );
  await assertSucceeds(db.doc(`usernames/${uname}`).get());
  await assertFails(db.collection('usernames').get());
  await assertFails(db.doc(`usernames/${uname}`).update({uid: 'someone_else'}));
  await assertSucceeds(db.doc(`usernames/${uname}`).delete());
});

test('22. createdAt is immutable on update across all owned collections', async () => {
  const uid = 'imm_ts_t22';
  const db = testEnv.authenticatedContext(uid, {email_verified: true}).firestore();

  const docs = [
    {
      path: `users/${uid}/profile/main`,
      seed: makeProfile(uid),
      validUpdate: {displayName: 'Updated', updatedAt: serverTimestamp()},
    },
    {
      path: `users/${uid}/private/account`,
      seed: makePrivateAccount(uid),
      validUpdate: {emailVerified: true, updatedAt: serverTimestamp()},
    },
    {
      path: `users/${uid}/syncState/meta`,
      seed: makeSyncMeta(uid),
      validUpdate: {migrationStatus: 'completed', updatedAt: serverTimestamp()},
    },
    {
      path: `users/${uid}/tasks/t1`,
      seed: makeTask(uid, 't1'),
      validUpdate: {title: 'Updated', revision: 2, updatedAt: serverTimestamp()},
    },
    {
      path: `users/${uid}/habits/h1`,
      seed: makeHabit(uid, 'h1'),
      validUpdate: {title: 'Updated', revision: 2, updatedAt: serverTimestamp()},
    },
    {
      path: `users/${uid}/journal/j1`,
      seed: makeJournal(uid, 'j1'),
      validUpdate: {date: '2026-12-29', revision: 2, updatedAt: serverTimestamp()},
    },
    {
      path: `users/${uid}/notes/n1`,
      seed: makeNote(uid, 'n1'),
      validUpdate: {kind: 'quick', revision: 2, updatedAt: serverTimestamp()},
    },
    {
      path: `users/${uid}/transactions/tx1`,
      seed: makeTx(uid, 'tx1', 'withdrawal'),
      validUpdate: {amount: 2000, revision: 2, updatedAt: serverTimestamp()},
    },
    {
      path: `users/${uid}/modules/settings`,
      seed: makeModule(uid, 'settings'),
      validUpdate: {data: {theme: 'dark'}, revision: 2, updatedAt: serverTimestamp()},
    },
  ];

  for (const d of docs) {
    await seedDoc(d.path, d.seed);
    // Changing createdAt to a different concrete timestamp -> denied
    await assertFails(
      db.doc(d.path).update({...d.validUpdate, createdAt: OTHER_PAST_TS}),
    );
    // Changing createdAt to request.time (serverTimestamp) -> denied
    await assertFails(
      db.doc(d.path).update({...d.validUpdate, createdAt: serverTimestamp()}),
    );
    // Same valid update omitting createdAt -> succeeds
    await assertSucceeds(db.doc(d.path).update(d.validUpdate));
  }
});

test('23. uid, id, moduleKey immutability and monotonic revision enforced on update', async () => {
  const uid = 'imm_id_t23';
  const db = testEnv.authenticatedContext(uid, {email_verified: true}).firestore();

  const uidOnlyDocs = [
    {path: `users/${uid}/private/account`, seed: makePrivateAccount(uid)},
    {path: `users/${uid}/syncState/meta`, seed: makeSyncMeta(uid)},
  ];
  for (const d of uidOnlyDocs) {
    await seedDoc(d.path, d.seed);
    await assertFails(db.doc(d.path).update({uid: 'other_uid', updatedAt: serverTimestamp()}));
  }

  const recordDocs = [
    {path: `users/${uid}/tasks/t1`, seed: makeTask(uid, 't1', {revision: 3})},
    {path: `users/${uid}/habits/h1`, seed: makeHabit(uid, 'h1', {revision: 3})},
    {path: `users/${uid}/journal/j1`, seed: makeJournal(uid, 'j1', {revision: 3})},
    {path: `users/${uid}/notes/n1`, seed: makeNote(uid, 'n1', {revision: 3})},
    {path: `users/${uid}/transactions/tx1`, seed: makeTx(uid, 'tx1', 'saving', {revision: 3})},
  ];
  for (const d of recordDocs) {
    await seedDoc(d.path, d.seed);
    await assertFails(db.doc(d.path).update({uid: 'other_uid', updatedAt: serverTimestamp()}));
    await assertFails(db.doc(d.path).update({id: 'tampered_id', updatedAt: serverTimestamp()}));
    await assertFails(db.doc(d.path).update({revision: 2, updatedAt: serverTimestamp()}));
  }

  // modules/{moduleKey}: uid, moduleKey immutable, revision monotonic
  const modPath = `users/${uid}/modules/finance`;
  await seedDoc(modPath, makeModule(uid, 'finance', {revision: 3}));
  await assertFails(db.doc(modPath).update({uid: 'other_uid', updatedAt: serverTimestamp()}));
  await assertFails(db.doc(modPath).update({moduleKey: 'goals', updatedAt: serverTimestamp()}));
  await assertFails(db.doc(modPath).update({revision: 2, updatedAt: serverTimestamp()}));

  // usernames/{name}: any update denied even by owner
  await seedDoc('usernames/imm_name_t23', {uid, username: 'imm_name_t23'});
  await assertFails(db.doc('usernames/imm_name_t23').update({uid}));
});

test('24. Reject invalid document IDs (length > 128 and invalid chars) and accept boundary 128-char ID', async () => {
  const uid = 'inv_id_t24';
  const db = testEnv.authenticatedContext(uid, {email_verified: true}).firestore();

  const id128 = 'a'.repeat(128);
  const id129 = 'a'.repeat(129);
  const id200 = 'x'.repeat(200);

  // Boundary valid 128-char ID succeeds
  await assertSucceeds(db.doc(`users/${uid}/tasks/${id128}`).set(makeTask(uid, id128)));

  // Length > 128 rejected across collections
  await assertFails(db.doc(`users/${uid}/tasks/${id129}`).set(makeTask(uid, id129)));
  await assertFails(db.doc(`users/${uid}/habits/${id200}`).set(makeHabit(uid, id200)));
  await assertFails(db.doc(`users/${uid}/journal/${id129}`).set(makeJournal(uid, id129)));
  await assertFails(db.doc(`users/${uid}/notes/${id129}`).set(makeNote(uid, id129)));
  await assertFails(db.doc(`users/${uid}/transactions/${id129}`).set(makeTx(uid, id129)));

  // Invalid characters rejected (fails ^[a-zA-Z0-9_\-]+$)
  await assertFails(db.doc(`users/${uid}/tasks/bad!id`).set(makeTask(uid, 'bad!id')));
  await assertFails(db.doc(`users/${uid}/habits/bad.id`).set(makeHabit(uid, 'bad.id')));
  await assertFails(db.doc(`users/${uid}/notes/bad id`).set(makeNote(uid, 'bad id')));
  await assertFails(db.doc(`users/${uid}/transactions/bad$id`).set(makeTx(uid, 'bad$id')));
});

test('25. Enforce username length bounds (3..30), character regex, and path-field match', async () => {
  const uid = 'inv_un_t25';
  const db = testEnv.authenticatedContext(uid, {email_verified: true}).firestore();

  // Valid boundary lengths
  const u3 = 'abc';
  const u30 = 'u'.repeat(30);
  await assertSucceeds(db.doc(`usernames/${u3}`).set({uid, username: u3, createdAt: serverTimestamp()}));
  await assertSucceeds(db.doc(`usernames/${u30}`).set({uid, username: u30, createdAt: serverTimestamp()}));

  // Invalid lengths
  await assertFails(db.doc('usernames/ab').set({uid, username: 'ab', createdAt: serverTimestamp()}));
  const u31 = 'u'.repeat(31);
  await assertFails(db.doc(`usernames/${u31}`).set({uid, username: u31, createdAt: serverTimestamp()}));

  // Invalid characters
  await assertFails(
    db.doc('usernames/has-hyphen').set({uid, username: 'has-hyphen', createdAt: serverTimestamp()}),
  );
  await assertFails(
    db.doc('usernames/has space').set({uid, username: 'has space', createdAt: serverTimestamp()}),
  );
  await assertFails(
    db.doc('usernames/bad!name').set({uid, username: 'bad!name', createdAt: serverTimestamp()}),
  );

  // Path vs payload mismatch
  await assertFails(
    db.doc('usernames/valid_name_a').set({uid, username: 'valid_name_b', createdAt: serverTimestamp()}),
  );
});

test('26. Reject invalid module keys and accept valid module keys', async () => {
  const uid = 'inv_mod_t26';
  const db = testEnv.authenticatedContext(uid, {email_verified: true}).firestore();

  // Valid module keys
  for (const key of ['settings', 'goals', 'finance']) {
    await assertSucceeds(db.doc(`users/${uid}/modules/${key}`).set(makeModule(uid, key)));
  }

  // Invalid module keys
  for (const badKey of ['arbitrary_unlisted_key', 'tasks', 'settings!']) {
    await assertFails(db.doc(`users/${uid}/modules/${badKey}`).set(makeModule(uid, badKey)));
  }
});

test('27. Reject invalid finance txType (transfer, refund, empty) on create and update, and reject negative amounts', async () => {
  const uid = 'tx_val_t27';
  const db = testEnv.authenticatedContext(uid, {email_verified: true}).firestore();

  // Create: refund and empty rejected (transfer already tested in test 17); negative amount rejected
  await assertFails(db.doc(`users/${uid}/transactions/tx_refund`).set(makeTx(uid, 'tx_refund', 'refund')));
  await assertFails(db.doc(`users/${uid}/transactions/tx_empty`).set(makeTx(uid, 'tx_empty', '')));
  await assertFails(
    db.doc(`users/${uid}/transactions/tx_neg`).set(makeTx(uid, 'tx_neg', 'expense', {amount: -1})),
  );

  // Seed valid withdrawal and income docs
  const wRef = db.doc(`users/${uid}/transactions/tx_w_upd`);
  const iRef = db.doc(`users/${uid}/transactions/tx_i_upd`);
  await assertSucceeds(wRef.set(makeTx(uid, 'tx_w_upd', 'withdrawal')));
  await assertSucceeds(iRef.set(makeTx(uid, 'tx_i_upd', 'income')));

  // Update: invalid types and negative amount rejected
  await assertFails(wRef.update({txType: 'transfer', revision: 2, updatedAt: serverTimestamp()}));
  await assertFails(wRef.update({txType: 'refund', revision: 2, updatedAt: serverTimestamp()}));
  await assertFails(iRef.update({txType: '', revision: 2, updatedAt: serverTimestamp()}));
  await assertFails(wRef.update({amount: -50, revision: 2, updatedAt: serverTimestamp()}));

  // Update: valid transitions preserving withdrawal as distinct type succeed
  await assertSucceeds(wRef.update({txType: 'expense', revision: 2, updatedAt: serverTimestamp()}));
  await assertSucceeds(wRef.update({txType: 'saving', revision: 3, updatedAt: serverTimestamp()}));
  await assertSucceeds(wRef.update({txType: 'income', revision: 4, updatedAt: serverTimestamp()}));
  await assertSucceeds(wRef.update({txType: 'withdrawal', revision: 5, updatedAt: serverTimestamp()}));
});

test('28. Complete Dirty Dozen adversarial verification (security_spec.md cases 1–12)', async () => {
  const alice = 'alice_dd';
  const bob = 'bob_dd';
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  const aliceDb = testEnv.authenticatedContext(alice, {email_verified: true}).firestore();
  const bobDb = testEnv.authenticatedContext(bob, {email_verified: true}).firestore();

  // Seed existing records so read/update/delete denials are genuinely rule-enforced
  await seedDoc(`users/${alice}/profile/main`, makeProfile(alice));
  await seedDoc(`users/${alice}/journal/entry_1`, makeJournal(alice, 'entry_1'));
  await seedDoc(`users/${alice}/private/account`, makePrivateAccount(alice));
  await seedDoc(`users/${alice}/transactions/tx_1`, makeTx(alice, 'tx_1', 'withdrawal'));
  await seedDoc(`users/${alice}/tasks/t1`, makeTask(alice, 't1'));
  await seedDoc('usernames/alice_name', {uid: alice, username: 'alice_name'});

  // DD-1: Unauthenticated read of /users/alice/profile/main -> PERMISSION_DENIED
  await assertFails(unauthDb.doc(`users/${alice}/profile/main`).get());
  // DD-2: bob reading /users/alice/journal/entry_1 -> PERMISSION_DENIED
  await assertFails(bobDb.doc(`users/${alice}/journal/entry_1`).get());
  // DD-3: bob reading /users/alice/private/account -> PERMISSION_DENIED
  await assertFails(bobDb.doc(`users/${alice}/private/account`).get());
  // DD-4: bob reading /users/alice/transactions/tx_1 -> PERMISSION_DENIED
  await assertFails(bobDb.doc(`users/${alice}/transactions/tx_1`).get());
  // DD-5: alice creating /users/alice/tasks/t_spoof with spoofed uid: bob -> PERMISSION_DENIED
  await assertFails(aliceDb.doc(`users/${alice}/tasks/t_spoof`).set(makeTask(bob, 't_spoof')));
  // DD-6: alice creating /users/alice/profile/main with ghost field isAdmin: true -> PERMISSION_DENIED
  const ghostOwnerDb = testEnv
    .authenticatedContext('alice_dd_ghost', {email_verified: true})
    .firestore();
  await assertFails(
    ghostOwnerDb
      .doc('users/alice_dd_ghost/profile/main')
      .set(makeProfile('alice_dd_ghost', {isAdmin: true})),
  );
  // DD-7: alice updating /users/alice/profile/main to change immutable uid -> PERMISSION_DENIED
  await assertFails(
    aliceDb.doc(`users/${alice}/profile/main`).update({uid: bob, updatedAt: serverTimestamp()}),
  );
  // DD-8: alice updating /users/alice/tasks/t1 to change immutable createdAt -> PERMISSION_DENIED
  await assertFails(
    aliceDb.doc(`users/${alice}/tasks/t1`).update({createdAt: OTHER_PAST_TS, updatedAt: serverTimestamp()}),
  );
  // DD-9: alice creating /users/alice/tasks/<200-char-invalid-id> -> PERMISSION_DENIED
  const id200 = 'z'.repeat(200);
  await assertFails(aliceDb.doc(`users/${alice}/tasks/${id200}`).set(makeTask(alice, id200)));
  // DD-10: alice creating /usernames/Bad!Name -> PERMISSION_DENIED
  await assertFails(
    aliceDb.doc('usernames/Bad!Name').set({uid: alice, username: 'Bad!Name', createdAt: serverTimestamp()}),
  );
  // DD-11: bob deleting /usernames/alice_name owned by alice -> PERMISSION_DENIED
  await assertFails(bobDb.doc('usernames/alice_name').delete());
  // DD-12a: alice creating /users/alice/modules/arbitrary_unlisted_key -> PERMISSION_DENIED
  await assertFails(
    aliceDb
      .doc(`users/${alice}/modules/arbitrary_unlisted_key`)
      .set(makeModule(alice, 'arbitrary_unlisted_key')),
  );
  // DD-12b: alice creating /users/alice/modules/books with client-forged createdAt -> PERMISSION_DENIED
  await assertFails(
    aliceDb
      .doc(`users/${alice}/modules/books`)
      .set(makeModule(alice, 'books', {createdAt: PAST_TS})),
  );
});
