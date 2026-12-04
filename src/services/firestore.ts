'use client';

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
  type FirestoreDataConverter,
  type PartialWithFieldValue,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  type SnapshotOptions,
  type Unsubscribe,
  type UpdateData,
  type WhereFilterOp,
  type WithFieldValue,
} from 'firebase/firestore';
import { getFirebaseFirestore } from '@/lib/firebase/client';
import { getUsernameCandidates, isValidUsername, normalizeUsername } from '@/lib/auth/username';
import type { FirestoreCollectionMap, UserDocument } from '@/types/firestore';

const FIRESTORE_LOG_PREFIX = '[DashboardGuruFirestore]';

function getCurrentStack() {
  return new Error().stack?.split('\n').slice(2).join('\n') ?? 'no stack';
}

function formatWhereClause(filters?: Array<FirestoreQueryFilter<FirestoreCollectionName>>): string {
  if (!filters || filters.length === 0) return 'none';
  return filters.map((filter) => `${filter.field} ${filter.operator} ${JSON.stringify(filter.value)}`).join(' | ');
}

function logFirestoreQuery(
  fileName: string,
  functionName: string,
  collectionName: string,
  path: string,
  whereClause: string,
  orderByClause: string | undefined,
  limitClause: number | undefined,
  status: 'running' | 'success' | 'failed',
  error?: unknown
) {
  const firestoreError = error ? (error as { code?: string; message?: string }) : undefined;
  console.error(`${FIRESTORE_LOG_PREFIX} ========================`);
  console.error(`${FIRESTORE_LOG_PREFIX} file: ${fileName}`);
  console.error(`${FIRESTORE_LOG_PREFIX} function: ${functionName}`);
  console.error(`${FIRESTORE_LOG_PREFIX} collection: ${collectionName}`);
  console.error(`${FIRESTORE_LOG_PREFIX} path: ${path}`);
  console.error(`${FIRESTORE_LOG_PREFIX} where: ${whereClause}`);
  console.error(`${FIRESTORE_LOG_PREFIX} orderBy: ${orderByClause ?? 'none'}`);
  console.error(`${FIRESTORE_LOG_PREFIX} limit: ${limitClause ?? 'none'}`);
  console.error(`${FIRESTORE_LOG_PREFIX} status: ${status}`);
  console.error(`${FIRESTORE_LOG_PREFIX} FirebaseError.code: ${firestoreError?.code ?? 'n/a'}`);
  console.error(`${FIRESTORE_LOG_PREFIX} FirebaseError.message: ${firestoreError?.message ?? 'n/a'}`);
  if (status === 'failed') {
    console.error(`${FIRESTORE_LOG_PREFIX} stack:\n${getCurrentStack()}`);
  }
  console.error(`${FIRESTORE_LOG_PREFIX} ========================`);
}

declare global {
  interface Window {
    __cinaraiAuthDebug?: {
      uid?: string;
      role?: string;
      route?: string;
    };
  }
}

export const FIRESTORE_COLLECTIONS = {
  users: 'users',
  progress: 'progress',
  reflection: 'reflection',
  leaderboard: 'leaderboard',
  badge: 'badge',
  activity: 'activity',
  identificationAnswers: 'identification_answers',
  comics: 'comics',
} as const;

export type FirestoreCollectionName = keyof FirestoreCollectionMap;

export interface FirestoreQueryFilter<
  TCollectionName extends FirestoreCollectionName,
> {
  field: keyof FirestoreCollectionMap[TCollectionName] & string;
  operator: WhereFilterOp;
  value: unknown;
}

export interface FirestoreQueryOptions<
  TCollectionName extends FirestoreCollectionName,
> {
  filters?: Array<FirestoreQueryFilter<TCollectionName>>;
  orderByField?: keyof FirestoreCollectionMap[TCollectionName] & string;
  orderDirection?: 'asc' | 'desc';
  limitCount?: number;
}

const firestoreConverter = <TDocument extends DocumentData>(): FirestoreDataConverter<TDocument> => ({
  toFirestore(data: WithFieldValue<TDocument>): DocumentData {
    return data;
  },
  fromFirestore(
    snapshot: QueryDocumentSnapshot,
    options: SnapshotOptions
  ): TDocument {
    return {
      id: snapshot.id,
      ...snapshot.data(options),
    } as unknown as TDocument;
  },
});

const getFirestoreDebugContext = () => {
  if (typeof window === 'undefined') {
    return { uid: 'anonymous', role: 'unknown', route: '/' };
  }

  return {
    uid: window.__cinaraiAuthDebug?.uid ?? 'anonymous',
    role: window.__cinaraiAuthDebug?.role ?? 'unknown',
    route: window.__cinaraiAuthDebug?.route ?? window.location.pathname,
  };
};

const normalizeFirestoreError = (error: unknown): Error => {
  if (error instanceof Error) {
    return error;
  }

  return new Error(typeof error === 'string' ? error : 'Firestore request failed');
};

const logFirestoreRequest = (
  operation: string,
  collectionName: string,
  queryDescription: string,
  error?: unknown
) => {
  const debugContext = getFirestoreDebugContext();
  const firestoreError = error ? (error as { code?: string; message?: string }) : undefined;

  console.error('[Firestore]', {
    uid: debugContext.uid,
    role: debugContext.role,
    route: debugContext.route,
    operation,
    collection: collectionName,
    query: queryDescription,
    errorCode: firestoreError?.code ?? 'unknown',
    errorMessage: firestoreError?.message ?? 'unknown',
  });
};

declare global {
  // eslint-disable-next-line no-var
  var __firstPermissionDeniedLogged: boolean | undefined;
}

function logFirstPermissionDenied(
  fileName: string,
  functionName: string,
  collectionName: string,
  path: string,
  whereClause: string,
  orderByClause: string | undefined,
  limitClause: number | undefined,
  error: unknown
) {
  if (typeof globalThis !== 'undefined' && globalThis.__firstPermissionDeniedLogged) return;
  if (typeof globalThis !== 'undefined') globalThis.__firstPermissionDeniedLogged = true;

  const firestoreError = error as { code?: string; message?: string; stack?: string } | undefined;
  if (firestoreError?.code !== 'permission-denied') return;

  const stack = firestoreError?.stack ?? new Error().stack ?? 'no stack';

  console.error(`${FIRESTORE_LOG_PREFIX} ════════ FIRST PERMISSION-DENIED ════════`);
  console.error(`${FIRESTORE_LOG_PREFIX} file: ${fileName}`);
  console.error(`${FIRESTORE_LOG_PREFIX} function: ${functionName}`);
  console.error(`${FIRESTORE_LOG_PREFIX} collection: ${collectionName}`);
  console.error(`${FIRESTORE_LOG_PREFIX} path: ${path}`);
  console.error(`${FIRESTORE_LOG_PREFIX} where: ${whereClause}`);
  console.error(`${FIRESTORE_LOG_PREFIX} orderBy: ${orderByClause ?? 'none'}`);
  console.error(`${FIRESTORE_LOG_PREFIX} limit: ${limitClause ?? 'none'}`);
  console.error(`${FIRESTORE_LOG_PREFIX} FirebaseError.code: ${firestoreError?.code ?? 'n/a'}`);
  console.error(`${FIRESTORE_LOG_PREFIX} FirebaseError.message: ${firestoreError?.message ?? 'n/a'}`);
  console.error(`${FIRESTORE_LOG_PREFIX} stack:\n${stack}`);
  console.error(`${FIRESTORE_LOG_PREFIX} ════════════════════════════════════════`);
}

const getTypedCollection = <TCollectionName extends FirestoreCollectionName>(
  collectionName: TCollectionName
) => {
  return collection(getFirebaseFirestore(), collectionName).withConverter(
    firestoreConverter<FirestoreCollectionMap[TCollectionName]>()
  );
};

const getTypedDoc = <TCollectionName extends FirestoreCollectionName>(
  collectionName: TCollectionName,
  docId: string
) => {
  return doc(getFirebaseFirestore(), collectionName, docId).withConverter(
    firestoreConverter<FirestoreCollectionMap[TCollectionName]>()
  );
};

export const getFirestoreDocument = async <
  TCollectionName extends FirestoreCollectionName,
>(
  collectionName: TCollectionName,
  docId: string
): Promise<FirestoreCollectionMap[TCollectionName] | null> => {
  try {
    const snapshot = await getDoc(getTypedDoc(collectionName, docId));
    return snapshot.exists() ? snapshot.data() : null;
  } catch (error) {
    logFirestoreRequest('getDocument', collectionName, `doc:${docId}`, error);
    throw normalizeFirestoreError(error);
  }
};

export const getFirestoreCollection = async <
  TCollectionName extends FirestoreCollectionName,
>(
  collectionName: TCollectionName
): Promise<Array<FirestoreCollectionMap[TCollectionName]>> => {
  const fileName = 'src/services/firestore.ts';
  const functionName = 'getFirestoreCollection';
  const path = `/collections/${collectionName}`;
  try {
    logFirestoreQuery(fileName, functionName, collectionName, path, 'none', 'none', undefined, 'running');
    const snapshot = await getDocs(getTypedCollection(collectionName));
    logFirestoreQuery(fileName, functionName, collectionName, path, 'none', 'none', undefined, 'success');
    return snapshot.docs.map((documentSnapshot) => documentSnapshot.data());
  } catch (error) {
    logFirestoreQuery(fileName, functionName, collectionName, path, 'none', 'none', undefined, 'failed', error);
    logFirestoreRequest('getCollection', collectionName, 'collection', error);
    throw normalizeFirestoreError(error);
  }
};

export const queryFirestoreCollection = async <
  TCollectionName extends FirestoreCollectionName,
>(
  collectionName: TCollectionName,
  options: FirestoreQueryOptions<TCollectionName> = {}
): Promise<Array<FirestoreCollectionMap[TCollectionName]>> => {
  const queryConstraints: QueryConstraint[] = [];
  const fileName = 'src/services/firestore.ts';
  const functionName = 'queryFirestoreCollection';
  const path = `/collections/${collectionName}`;

  options.filters?.forEach((filter) => {
    queryConstraints.push(where(filter.field, filter.operator, filter.value));
  });

  if (options.orderByField) {
    queryConstraints.push(
      orderBy(options.orderByField, options.orderDirection ?? 'asc')
    );
  }

  if (options.limitCount) {
    queryConstraints.push(limit(options.limitCount));
  }

  try {
    logFirestoreQuery(
      fileName,
      functionName,
      collectionName,
      path,
      formatWhereClause(options.filters as Array<FirestoreQueryFilter<FirestoreCollectionName>> | undefined),
      options.orderByField ? `${options.orderByField} ${options.orderDirection ?? 'asc'}` : undefined,
      options.limitCount,
      'running'
    );
    const snapshot = await getDocs(
      query(getTypedCollection(collectionName), ...queryConstraints)
    );
    logFirestoreQuery(
      fileName,
      functionName,
      collectionName,
      path,
      formatWhereClause(options.filters as Array<FirestoreQueryFilter<FirestoreCollectionName>> | undefined),
      options.orderByField ? `${options.orderByField} ${options.orderDirection ?? 'asc'}` : undefined,
      options.limitCount,
      'success'
    );

    return snapshot.docs.map((documentSnapshot) => documentSnapshot.data());
  } catch (error) {
    logFirestoreQuery(
      fileName,
      functionName,
      collectionName,
      path,
      formatWhereClause(options.filters as Array<FirestoreQueryFilter<FirestoreCollectionName>> | undefined),
      options.orderByField ? `${options.orderByField} ${options.orderDirection ?? 'asc'}` : undefined,
      options.limitCount,
      'failed',
      error
    );
    logFirestoreRequest('queryCollection', collectionName, JSON.stringify(options), error);
    throw normalizeFirestoreError(error);
  }
};

export const setFirestoreDocument = async <
  TCollectionName extends FirestoreCollectionName,
>(
  collectionName: TCollectionName,
  docId: string,
  data: WithFieldValue<Omit<FirestoreCollectionMap[TCollectionName], 'id'>>
): Promise<void> => {
  try {
    await setDoc(getTypedDoc(collectionName, docId), data);
  } catch (error) {
    logFirestoreRequest('setDocument', collectionName, `doc:${docId}`, error);
    throw normalizeFirestoreError(error);
  }
};

/** setDoc dengan merge:true — aman untuk dokumen baru maupun yang sudah ada. */
export const mergeFirestoreDocument = async <
  TCollectionName extends FirestoreCollectionName,
>(
  collectionName: TCollectionName,
  docId: string,
  data: PartialWithFieldValue<FirestoreCollectionMap[TCollectionName]>
): Promise<void> => {
  try {
    await setDoc(getTypedDoc(collectionName, docId), data, { merge: true });
  } catch (error) {
    logFirestoreRequest('mergeDocument', collectionName, `doc:${docId}`, error);
    throw normalizeFirestoreError(error);
  }
};

export const updateFirestoreDocument = async <
  TCollectionName extends FirestoreCollectionName,
>(
  collectionName: TCollectionName,
  docId: string,
  data: UpdateData<FirestoreCollectionMap[TCollectionName]>
): Promise<void> => {
  try {
    await updateDoc(getTypedDoc(collectionName, docId), data);
  } catch (error) {
    logFirestoreRequest('updateDocument', collectionName, `doc:${docId}`, error);
    throw normalizeFirestoreError(error);
  }
};

export const deleteFirestoreDocument = async <
  TCollectionName extends FirestoreCollectionName,
>(
  collectionName: TCollectionName,
  docId: string
): Promise<void> => {
  try {
    await deleteDoc(getTypedDoc(collectionName, docId));
  } catch (error) {
    logFirestoreRequest('deleteDocument', collectionName, `doc:${docId}`, error);
    throw normalizeFirestoreError(error);
  }
};

export const subscribeToFirestoreDocument = <
  TCollectionName extends FirestoreCollectionName,
>(
  collectionName: TCollectionName,
  docId: string,
  callback: (data: FirestoreCollectionMap[TCollectionName] | null) => void,
  onError?: (error: Error) => void
): Unsubscribe => {
  return onSnapshot(
    getTypedDoc(collectionName, docId),
    (snapshot) => {
      callback(snapshot.exists() ? snapshot.data() : null);
    },
    (error) => {
      const normalizedError = normalizeFirestoreError(error);
      logFirestoreRequest('subscribeDocument', collectionName, `doc:${docId}`, normalizedError);
      onError?.(normalizedError);
    }
  );
};

// ─── users helpers ───────────────────────────────────────────────────────────

/** Create or update a user document (upsert). */
export const upsertUser = async (user: Omit<UserDocument, 'id' | 'createdAt' | 'updatedAt'>): Promise<void> => {
  try {
    const userWithoutUndefined = Object.fromEntries(
      Object.entries(user).filter(([, value]) => value !== undefined)
    ) as Omit<UserDocument, 'id' | 'createdAt' | 'updatedAt'>;
    await setDoc(
      getTypedDoc('users', userWithoutUndefined.uid),
      { ...userWithoutUndefined, updatedAt: serverTimestamp() } as WithFieldValue<Omit<UserDocument, 'id'>>,
      { merge: true }
    );
  } catch (error) {
    logFirestoreRequest('upsertUser', 'users', `doc:${user.uid}`, error);
    throw normalizeFirestoreError(error);
  }
};

export const createUserWithUniqueUsername = async (
  user: Omit<UserDocument, 'id' | 'createdAt' | 'updatedAt'>
): Promise<void> => {
  const userRef = doc(getFirebaseFirestore(), 'users', user.uid);
  const userData = Object.fromEntries(
    Object.entries(user).filter(([, value]) => value !== undefined)
  ) as Omit<UserDocument, 'id' | 'createdAt' | 'updatedAt'>;
  const preferredUsername = userData.username ?? userData.email.split('@')[0] ?? '';

  await runTransaction(getFirebaseFirestore(), async (transaction) => {
    const userSnapshot = await transaction.get(userRef);
    const existingUser = userSnapshot.data() as UserDocument | undefined;
    if (existingUser && existingUser.role !== userData.role) {
      throw new Error('user-profile-role-mismatch');
    }

    const requestedUsername = existingUser?.username ?? preferredUsername;
    let selectedUsername: string | null = null;
    let selectedUsernameOwned = false;

    for (const candidate of getUsernameCandidates(requestedUsername)) {
      const usernameRef = doc(getFirebaseFirestore(), 'usernames', candidate);
      const usernameSnapshot = await transaction.get(usernameRef);
      const ownerUid = usernameSnapshot.data()?.uid;
      if (!usernameSnapshot.exists() || ownerUid === user.uid) {
        selectedUsername = candidate;
        selectedUsernameOwned = usernameSnapshot.exists();
        break;
      }
    }

    if (!selectedUsername) {
      throw new Error('username-candidates-exhausted');
    }

    if (existingUser) {
      transaction.set(userRef, {
        ...(existingUser.username === selectedUsername ? {} : { username: selectedUsername }),
        updatedAt: serverTimestamp(),
      }, { merge: true });
    } else {
      transaction.set(userRef, {
        ...userData,
        username: selectedUsername,
        updatedAt: serverTimestamp(),
      });
    }

    if (!selectedUsernameOwned) {
      transaction.set(doc(getFirebaseFirestore(), 'usernames', selectedUsername), {
        uid: user.uid,
        username: selectedUsername,
      });
    }
  });
};

export const updateUserWithReservedUsername = async (
  uid: string,
  data: UpdateData<UserDocument>,
  requestedUsername: string
): Promise<void> => {
  const normalizedUsername = normalizeUsername(requestedUsername);
  if (!isValidUsername(normalizedUsername)) {
    throw new Error('username-invalid');
  }

  const userRef = doc(getFirebaseFirestore(), 'users', uid);
  const newUsernameRef = doc(getFirebaseFirestore(), 'usernames', normalizedUsername);

  await runTransaction(getFirebaseFirestore(), async (transaction) => {
    const userSnapshot = await transaction.get(userRef);
    if (!userSnapshot.exists()) {
      throw new Error('user-profile-not-found');
    }

    const existingUsername = userSnapshot.get('username');
    const normalizedExistingUsername = typeof existingUsername === 'string'
      ? normalizeUsername(existingUsername)
      : null;
    const oldUsernameRef = normalizedExistingUsername && isValidUsername(normalizedExistingUsername)
      ? doc(getFirebaseFirestore(), 'usernames', normalizedExistingUsername)
      : null;
    const newUsernameSnapshot = await transaction.get(newUsernameRef);
    const oldUsernameSnapshot = oldUsernameRef
      && oldUsernameRef.path !== newUsernameRef.path
      ? await transaction.get(oldUsernameRef)
      : null;

    if (newUsernameSnapshot.exists() && newUsernameSnapshot.get('uid') !== uid) {
      throw new Error('username-already-taken');
    }

    transaction.update(userRef, {
      ...data,
      username: normalizedUsername,
      updatedAt: serverTimestamp(),
    });

    if (!newUsernameSnapshot.exists()) {
      transaction.set(newUsernameRef, {
        uid,
        username: normalizedUsername,
      });
    }
    if (oldUsernameRef && oldUsernameSnapshot?.exists() && oldUsernameSnapshot.get('uid') === uid) {
      transaction.delete(oldUsernameRef);
    }
  });
};

/** Subscribe to a user document in realtime. */
export const subscribeToUser = (
  uid: string,
  callback: (user: UserDocument | null) => void
): Unsubscribe => subscribeToFirestoreDocument('users', uid, callback);

export const subscribeToFirestoreCollection = <
  TCollectionName extends FirestoreCollectionName,
>(
  collectionName: TCollectionName,
  callback: (data: Array<FirestoreCollectionMap[TCollectionName]>) => void,
  options: FirestoreQueryOptions<TCollectionName> = {},
  onError?: (error: Error) => void
): Unsubscribe => {
  const queryConstraints: QueryConstraint[] = [];

  options.filters?.forEach((filter) => {
    queryConstraints.push(where(filter.field, filter.operator, filter.value));
  });

  if (options.orderByField) {
    queryConstraints.push(
      orderBy(options.orderByField, options.orderDirection ?? 'asc')
    );
  }

  if (options.limitCount) {
    queryConstraints.push(limit(options.limitCount));
  }

  const fileName = 'src/services/firestore.ts';
  const functionName = 'subscribeToFirestoreCollection';
  const path = `/collections/${collectionName}`;

  logFirestoreQuery(
    fileName,
    functionName,
    collectionName,
    path,
    formatWhereClause(options.filters as Array<FirestoreQueryFilter<FirestoreCollectionName>> | undefined),
    options.orderByField ? `${options.orderByField} ${options.orderDirection ?? 'asc'}` : undefined,
    options.limitCount,
    'running'
  );

  return onSnapshot(
    query(getTypedCollection(collectionName), ...queryConstraints),
    (snapshot) => {
      logFirestoreQuery(
        fileName,
        functionName,
        collectionName,
        path,
        formatWhereClause(options.filters as Array<FirestoreQueryFilter<FirestoreCollectionName>> | undefined),
        options.orderByField ? `${options.orderByField} ${options.orderDirection ?? 'asc'}` : undefined,
        options.limitCount,
        'success'
      );
      callback(
        snapshot.docs.map((documentSnapshot) => documentSnapshot.data())
      );
    },
    (error) => {
      const normalizedError = normalizeFirestoreError(error);
      logFirestoreQuery(
        fileName,
        functionName,
        collectionName,
        path,
        formatWhereClause(options.filters as Array<FirestoreQueryFilter<FirestoreCollectionName>> | undefined),
        options.orderByField ? `${options.orderByField} ${options.orderDirection ?? 'asc'}` : undefined,
        options.limitCount,
        'failed',
        normalizedError
      );
      logFirstPermissionDenied(
        fileName,
        functionName,
        collectionName,
        path,
        formatWhereClause(options.filters as Array<FirestoreQueryFilter<FirestoreCollectionName>> | undefined),
        options.orderByField ? `${options.orderByField} ${options.orderDirection ?? 'asc'}` : undefined,
        options.limitCount,
        error
      );
      logFirestoreRequest('subscribeCollection', collectionName, JSON.stringify(options), normalizedError);
      onError?.(normalizedError);
    }
  );
};
