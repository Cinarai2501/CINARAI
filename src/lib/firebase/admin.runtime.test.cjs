const test = require('node:test');
const assert = require('node:assert/strict');
const { deleteApp, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

test('Firebase Admin loads its ID token verifier on Node 24 and rejects malformed tokens', async () => {
  assert.equal(Number(process.versions.node.split('.')[0]), 24);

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
