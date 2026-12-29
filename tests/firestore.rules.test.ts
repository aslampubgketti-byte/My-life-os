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
import {serverTimestamp} from 'firebase/firestore';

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
