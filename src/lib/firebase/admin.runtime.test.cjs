const test = require('node:test');
const assert = require('node:assert/strict');
const { deleteApp, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

test('Firebase Admin initializes its ID token verifier and rejects malformed tokens', async () => {
  const app = initializeApp(
    { projectId: 'cinarai-runtime-compatibility-test' },
    `cinarai-runtime-compatibility-test-${process.pid}`,
  );

  try {
    const auth = getAuth(app);
    await assert.rejects(
      auth.verifyIdToken('not-a-firebase-id-token'),
      (error) => error?.code === 'auth/argument-error',
    );
  } finally {
    await deleteApp(app);
  }
});
