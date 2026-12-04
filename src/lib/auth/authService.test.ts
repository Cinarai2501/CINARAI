import test from 'node:test';
import assert from 'node:assert/strict';
import { signUpUser, signInUser } from './authService';
import type { UserDocument } from '@/types/firestore';
import type { User, UserCredential } from 'firebase/auth';

const makeMockEmailUser = (email: string, uid = 'user-123') => ({
  uid,
  email,
  displayName: 'Test User',
  photoURL: null,
  metadata: { creationTime: new Date().toISOString() },
  getIdTokenResult: async () => ({ token: 'token' }),
});

const createSignUpDeps = (overrides: Partial<Record<string, unknown>> = {}) => {
  return {
    getSignInMethods: overrides.getSignInMethods as ((email: string) => Promise<string[]>) ?? (async () => []),
    queryUserDocumentsByEmail: overrides.queryUserDocumentsByEmail as ((email: string) => Promise<UserDocument[]>) ?? (async () => []),
    firebaseSignUp: overrides.firebaseSignUp as ((email: string, password: string) => Promise<UserCredential>) ?? (async (email: string) => ({ user: makeMockEmailUser(email) as User, providerId: 'password', operationType: 'signIn' } as unknown as UserCredential)),
    updateUserProfile: overrides.updateUserProfile as ((user: User, displayName: string) => Promise<void>) ?? (async () => undefined),
    deleteFirebaseUser: overrides.deleteFirebaseUser as ((user: User) => Promise<void>) ?? (async () => undefined),
    createUserWithUniqueUsername: overrides.createUserWithUniqueUsername as ((user: Omit<UserDocument, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>) ?? (async () => undefined),
  } as const;
};

const createSignInDeps = (overrides: Partial<Record<string, unknown>> = {}) => {
  return {
    firebaseSignIn: overrides.firebaseSignIn as ((email: string, password: string) => Promise<UserCredential>) ?? (async (email: string) => ({ user: makeMockEmailUser(email) as User, providerId: 'password', operationType: 'signIn' } as unknown as UserCredential)),
  } as const;
};

test('signUpUser registers a new email and preserves profile update', async () => {
  let userProfileUpdated = false;
  let createdUser: Omit<UserDocument, 'id' | 'createdAt' | 'updatedAt'> | null = null;

  const deps = createSignUpDeps({
    updateUserProfile: async (user: User, displayName: string) => {
      assert.equal(user.email, 'new@example.com');
      assert.equal(displayName, 'Nama Baru');
      userProfileUpdated = true;
    },
    createUserWithUniqueUsername: async (user: Omit<UserDocument, 'id' | 'createdAt' | 'updatedAt'>) => {
      createdUser = user;
    },
  });

  const result = await signUpUser('new@example.com', 'password123', 'Nama Baru', deps);

  assert.equal(result.email, 'new@example.com');
  assert.equal(userProfileUpdated, true);
  assert.deepEqual(createdUser, {
    uid: 'user-123',
    email: 'new@example.com',
    displayName: 'Test User',
    username: 'new',
    role: 'student',
    isActive: true,
    duplicate: false,
  });
});

test('signUpUser rejects when email already exists in auth methods', async () => {
  const deps = createSignUpDeps({
    getSignInMethods: async () => ['password'],
  });

  await assert.rejects(
    () => signUpUser('exists@example.com', 'password123', 'Nama', deps),
    /Email ini sudah terdaftar/,
  );
});

test('signUpUser rejects when duplicate user document exists', async () => {
  const deps = createSignUpDeps({
    queryUserDocumentsByEmail: async () => [
      {
        id: 'doc-1',
        uid: 'user-123',
        email: 'exists@example.com',
        displayName: 'Exists',
        role: 'student',
        isActive: true,
      } as UserDocument,
    ],
  });

  await assert.rejects(
    () => signUpUser('exists@example.com', 'password123', 'Nama', deps),
    /Email ini sudah terdaftar/,
  );
});

test('signUpUser ignores duplicate-check permission errors and registers as a student', async () => {
  let createdUser: Omit<UserDocument, 'id' | 'createdAt' | 'updatedAt'> | undefined;

  const deps = createSignUpDeps({
    queryUserDocumentsByEmail: async () => {
      const error = new Error('Missing or insufficient permissions');
      (error as Error & { code?: string }).code = 'permission-denied';
      throw error;
    },
    createUserWithUniqueUsername: async (user: Omit<UserDocument, 'id' | 'createdAt' | 'updatedAt'>) => {
      createdUser = user;
    },
  });

  const result = await signUpUser('new@example.com', 'password123', 'Nama Baru', deps);

  assert.equal(result.email, 'new@example.com');
  assert.ok(createdUser);
  assert.equal(createdUser.role, 'student');
  assert.equal(createdUser.email, 'new@example.com');
});

test('signUpUser removes the auth account when profile creation fails', async () => {
  let deletedUid: string | null = null;
  const deps = createSignUpDeps({
    createUserWithUniqueUsername: async () => {
      throw new Error('Firestore unavailable');
    },
    deleteFirebaseUser: async (user: User) => {
      deletedUid = user.uid;
    },
  });

  await assert.rejects(
    () => signUpUser('new@example.com', 'password123', 'Nama Baru', deps),
    /Firestore unavailable/,
  );
  assert.equal(deletedUid, 'user-123');
});

test('signInUser signs in an existing account', async () => {
  const deps = createSignInDeps({
    firebaseSignIn: async (email: string) => ({ user: makeMockEmailUser(email, 'existing-uid') }),
  });

  const result = await signInUser('existing@example.com', 'password123', deps);

  assert.equal(result.uid, 'existing-uid');
  assert.equal(result.email, 'existing@example.com');
});
