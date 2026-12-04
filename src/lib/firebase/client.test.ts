import assert from 'node:assert/strict';
import test from 'node:test';
import { getApps } from 'firebase/app';
import {
  FirebaseClientInitializationError,
  getFirebaseApp,
} from './client';

const requiredEnvironmentVariables = [
  'NEXT_PUBLIC_FIREBASE_API_KEY',
  'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN',
  'NEXT_PUBLIC_FIREBASE_PROJECT_ID',
  'NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET',
  'NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
  'NEXT_PUBLIC_FIREBASE_APP_ID',
] as const;

test('Firebase client module import does not initialize an app during SSR', () => {
  assert.equal(getApps().length, 0);
  assert.throws(
    () => getFirebaseApp(),
    (error: unknown) =>
      error instanceof FirebaseClientInitializationError
      && error.message.includes('only be initialized in the browser')
  );
  assert.equal(getApps().length, 0);
});

test('Firebase client initialization reports missing browser configuration', () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalEnvironment = new Map(
    requiredEnvironmentVariables.map((name) => [name, process.env[name]])
  );
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });

  for (const name of requiredEnvironmentVariables) {
    delete process.env[name];
  }

  try {
    assert.throws(
      () => getFirebaseApp(),
      (error: unknown) =>
        error instanceof FirebaseClientInitializationError
        && requiredEnvironmentVariables.every((name) => error.message.includes(name))
    );
    assert.equal(getApps().length, 0);
  } finally {
    for (const [name, value] of originalEnvironment) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }

    if (originalWindow) {
      Object.defineProperty(globalThis, 'window', originalWindow);
    } else {
      Reflect.deleteProperty(globalThis, 'window');
    }
  }
});
