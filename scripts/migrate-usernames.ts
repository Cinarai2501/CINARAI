import { adminFirestore } from '@/lib/firebase/admin';
import { isValidUsername, normalizeUsername } from '@/lib/auth/username';

async function main() {
  if (!adminFirestore) {
    throw new Error('Firebase Admin is unavailable; username migration cannot run.');
  }

  const applyChanges = process.argv.includes('--apply');
  const usersSnapshot = await adminFirestore.collection('users').get();
  const identityConflicts = usersSnapshot.docs.filter((snapshot) => {
    const uid = snapshot.get('uid');
    return typeof uid !== 'string' || snapshot.id !== uid;
  });
  const entries = usersSnapshot.docs.flatMap((snapshot) => {
    const data = snapshot.data();
    const uid = typeof data.uid === 'string' ? data.uid : '';
    const rawUsername = typeof data.username === 'string' ? data.username : '';
    const username = normalizeUsername(rawUsername);
    return uid && snapshot.id === uid && isValidUsername(username)
      ? [{ uid, username, wasNormalized: rawUsername !== username }]
      : [];
  });
  const groups = new Map<string, typeof entries>();
  for (const entry of entries) {
    const group = groups.get(entry.username) ?? [];
    group.push(entry);
    groups.set(entry.username, group);
  }

  const duplicateGroups = Array.from(groups.values()).filter((group) => {
    return new Set(group.map(({ uid }) => uid)).size > 1;
  });
  const usersCollection = adminFirestore.collection('users');
  let reservationConflicts = 0;
  let completed = 0;

  for (const entry of entries) {
    const reservationRef = adminFirestore.collection('usernames').doc(entry.username);
    const reservationSnapshot = await reservationRef.get();
    if (reservationSnapshot.exists && reservationSnapshot.get('uid') !== entry.uid) {
      reservationConflicts += 1;
    }
  }

  console.log(`User profiles scanned: ${usersSnapshot.size}`);
  console.log(`Valid username profiles: ${entries.length}`);
  console.log(`Profiles with missing/mismatched UID identity: ${identityConflicts.length}`);
  console.log(`Case-normalization updates needed: ${entries.filter(({ wasNormalized }) => wasNormalized).length}`);
  console.log(`Duplicate normalized username groups: ${duplicateGroups.length}`);
  console.log(`Conflicting existing reservations: ${reservationConflicts}`);
  console.log(`Mode: ${applyChanges ? 'apply' : 'dry-run'}`);

  if (!applyChanges) {
    console.log('No changes made. Resolve reported conflicts before running with --apply.');
    return;
  }

  if (identityConflicts.length > 0 || duplicateGroups.length > 0 || reservationConflicts > 0) {
    throw new Error('Username conflicts must be resolved before migration can apply any changes.');
  }

  for (const entry of entries) {
    const userRef = usersCollection.doc(entry.uid);
    const reservationRef = adminFirestore.collection('usernames').doc(entry.username);
    await adminFirestore.runTransaction(async (transaction) => {
      const [userSnapshot, reservationSnapshot] = await Promise.all([
        transaction.get(userRef),
        transaction.get(reservationRef),
      ]);
      if (!userSnapshot.exists || normalizeUsername(String(userSnapshot.get('username') ?? '')) !== entry.username) {
        throw new Error('User profile changed during migration; rerun the dry-run.');
      }
      if (reservationSnapshot.exists && reservationSnapshot.get('uid') !== entry.uid) {
        throw new Error('Username reservation changed during migration; rerun the dry-run.');
      }

      transaction.set(reservationRef, { uid: entry.uid, username: entry.username });
      if (userSnapshot.get('username') !== entry.username) {
        transaction.update(userRef, { username: entry.username });
      }
    });
    completed += 1;
  }

  console.log(`Username reservations migrated: ${completed}`);
}

main().catch((error: unknown) => {
  console.error('Username migration failed:', error instanceof Error ? error.message : 'Unknown error');
  process.exitCode = 1;
});
