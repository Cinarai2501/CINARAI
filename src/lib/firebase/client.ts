import { getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';

export class FirebaseClientInitializationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FirebaseClientInitializationError';
  }
}

type FirebaseClientEnvironment = {
  NEXT_PUBLIC_FIREBASE_API_KEY: string | undefined;
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: string | undefined;
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: string | undefined;
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: string | undefined;
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: string | undefined;
  NEXT_PUBLIC_FIREBASE_APP_ID: string | undefined;
};

type CompleteFirebaseClientEnvironment = {
  [Key in keyof FirebaseClientEnvironment]: string;
};

function isCompleteFirebaseClientEnvironment(
  environment: FirebaseClientEnvironment
): environment is CompleteFirebaseClientEnvironment {
  return Object.values(environment).every((value) => typeof value === 'string' && value.trim().length > 0);
}

function getFirebaseConfig(): FirebaseOptions {
  const environment: FirebaseClientEnvironment = {
    NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };

  if (!isCompleteFirebaseClientEnvironment(environment)) {
    const missing = Object.entries(environment)
      .filter(([, value]) => typeof value !== 'string' || value.trim().length === 0)
      .map(([name]) => name);
    throw new FirebaseClientInitializationError(
      `Firebase Client configuration is missing required environment variables: ${missing.join(', ')}`
    );
  }

  return {
    apiKey: environment.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: environment.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: environment.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: environment.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: environment.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: environment.NEXT_PUBLIC_FIREBASE_APP_ID,
    ...(process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL
      ? { databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL }
      : {}),
  };
}

export function getFirebaseApp(): FirebaseApp {
  if (typeof window === 'undefined') {
    throw new FirebaseClientInitializationError(
      'Firebase Client services can only be initialized in the browser.'
    );
  }

  const config = getFirebaseConfig();
  const existingApp = getApps().find((app) => app.name === '[DEFAULT]');
  return existingApp ?? initializeApp(config);
}

export function getFirebaseAuth(): Auth {
  return getAuth(getFirebaseApp());
}

export function getFirebaseFirestore(): Firestore {
  return getFirestore(getFirebaseApp());
}

export function getFirebaseStorage(): FirebaseStorage {
  return getStorage(getFirebaseApp());
}
