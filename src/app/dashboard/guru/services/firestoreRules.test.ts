import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestContext,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

let testEnvironment: RulesTestEnvironment;

before(async () => {
  testEnvironment = await initializeTestEnvironment({
    projectId: 'demo-cinarai-rules',
    firestore: {
      rules: readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8'),
    },
  });
});

after(async () => {
  await testEnvironment?.cleanup();
});

beforeEach(async () => {
  await testEnvironment.clearFirestore();
});

async function seedDashboardData() {
  await testEnvironment.withSecurityRulesDisabled(async (context: RulesTestContext) => {
    const db = context.firestore();
    const now = Timestamp.fromDate(new Date('2026-10-19T00:00:00.000Z'));
    await Promise.all([
      setDoc(doc(db, 'users', 'teacher-1'), {
        uid: 'teacher-1',
        email: 'teacher@example.test',
        role: 'teacher',
        isActive: true,
      }),
      setDoc(doc(db, 'users', 'student-1'), {
        uid: 'student-1',
        email: 'student@example.test',
        displayName: 'Siswa Satu',
        role: 'student',
        isActive: true,
      }),
      setDoc(doc(db, 'users', 'student-2'), {
        uid: 'student-2',
        email: 'student2@example.test',
        displayName: 'Siswa Dua',
        role: 'student',
        isActive: true,
      }),
      setDoc(doc(db, 'users', 'student-1', 'progress', 'comic-1'), {
        userId: 'student-1',
        comicId: 1,
        percentage: 25,
        status: 'in_progress',
      }),
      setDoc(doc(db, 'users', 'student-2', 'progress', 'comic-1'), {
        userId: 'student-2',
        comicId: 1,
        percentage: 50,
        status: 'in_progress',
      }),
      setDoc(doc(db, 'comics', 'comic-1'), { comicId: 1, order: 1 }),
      setDoc(doc(db, 'activity', 'activity-1'), { userId: 'student-1', occurredAt: now }),
      setDoc(doc(db, 'application_activity', 'application-1'), { userId: 'student-1', timestamp: now }),
      setDoc(doc(db, 'reflection', 'reflection-1'), { userId: 'student-1', createdAt: now }),
      setDoc(doc(db, 'identification_answers', 'identification-1'), { userId: 'student-1', updatedAt: now }),
    ]);
  });
}

test('a teacher with a trusted profile can read the dashboard student, progress, comic, and activity queries', async () => {
  await seedDashboardData();
  const db = testEnvironment.authenticatedContext('teacher-1').firestore();

  const students = await assertSucceeds(getDocs(query(
    collection(db, 'users'),
    where('role', '==', 'student'),
    orderBy('displayName', 'asc')
  )));
  assert.equal(students.size, 2);

  const progress = await assertSucceeds(getDocs(collection(db, 'users', 'student-1', 'progress')));
  assert.equal(progress.size, 1);
  assert.equal((await assertSucceeds(getDocs(query(collection(db, 'comics'), orderBy('order', 'asc'))))).size, 1);

  const recentQueries = [
    query(collection(db, 'activity'), orderBy('occurredAt', 'desc'), limit(20)),
    query(collection(db, 'application_activity'), orderBy('timestamp', 'desc'), limit(20)),
    query(collection(db, 'reflection'), orderBy('createdAt', 'desc'), limit(20)),
    query(collection(db, 'identification_answers'), orderBy('updatedAt', 'desc'), limit(20)),
  ];
  for (const recentQuery of recentQueries) {
    assert.equal((await assertSucceeds(getDocs(recentQuery))).size, 1);
  }
});

test('a signed-in student can read only their own profile and progress', async () => {
  await seedDashboardData();
  const db = testEnvironment.authenticatedContext('student-1').firestore();

  assert.equal((await assertSucceeds(getDoc(doc(db, 'users', 'student-1')))).exists(), true);
  await assertSucceeds(updateDoc(doc(db, 'users', 'student-1'), {
    displayName: 'Siswa Diperbarui',
    gender: 'Laki-laki',
    classLevel: 'Kelas V',
    bio: 'Profil siswa',
    updatedAt: Timestamp.now(),
  }));
  assert.equal((await assertSucceeds(getDocs(collection(db, 'users', 'student-1', 'progress')))).size, 1);
  await assertSucceeds(setDoc(doc(db, 'users', 'student-1', 'progress', 'comic-2'), {
    userId: 'student-1',
    comicId: 2,
    percentage: 10,
    status: 'in_progress',
  }));
  await assertFails(getDoc(doc(db, 'users', 'student-2')));
  await assertFails(getDocs(collection(db, 'users', 'student-2', 'progress')));
  await assertFails(setDoc(doc(db, 'users', 'student-2', 'progress', 'comic-2'), {
    userId: 'student-1',
    comicId: 2,
    percentage: 10,
    status: 'in_progress',
  }));
});

test('unauthenticated users cannot read protected dashboard data', async () => {
  await seedDashboardData();
  const db = testEnvironment.unauthenticatedContext().firestore();

  await assertFails(getDoc(doc(db, 'users', 'student-1')));
  await assertFails(updateDoc(doc(db, 'users', 'student-1'), { displayName: 'Tidak diizinkan' }));
  await assertFails(getDocs(collection(db, 'users', 'student-1', 'progress')));
  await assertFails(getDocs(collection(db, 'activity')));
});

test('a teacher claim without a trusted profile cannot read dashboard data', async () => {
  await seedDashboardData();
  const db = testEnvironment.authenticatedContext('claim-only-teacher', { role: 'teacher' }).firestore();

  await assertFails(getDocs(query(collection(db, 'users'), where('role', '==', 'student'))));
});

test('a profile with an invalid role cannot read dashboard data as a teacher', async () => {
  await testEnvironment.withSecurityRulesDisabled(async (context: RulesTestContext) => {
    await setDoc(doc(context.firestore(), 'users', 'invalid-role-user'), {
      uid: 'invalid-role-user',
      role: 'instructor',
    });
  });

  const db = testEnvironment.authenticatedContext('invalid-role-user').firestore();
  await assertFails(getDocs(query(collection(db, 'users'), where('role', '==', 'student'))));
});

test('self-service users can create student profiles but cannot assign themselves the teacher role', async () => {
  const db = testEnvironment.authenticatedContext('new-user', {
    email: 'new-user@example.test',
  }).firestore();

  await assertSucceeds(runTransaction(db, async (transaction) => {
    transaction.set(doc(db, 'usernames', 'new.user'), { uid: 'new-user', username: 'new.user' });
    transaction.set(doc(db, 'users', 'new-user'), {
      uid: 'new-user',
      email: 'new-user@example.test',
      username: 'new.user',
      role: 'student',
      isActive: true,
    });
  }));
  await assertFails(setDoc(doc(db, 'users', 'new-user'), {
    uid: 'new-user',
    email: 'new-user@example.test',
    role: 'teacher',
    isActive: true,
  }, { merge: true }));

  const selfAppointedTeacherDb = testEnvironment.authenticatedContext('self-appointed-teacher').firestore();
  await assertFails(setDoc(doc(selfAppointedTeacherDb, 'users', 'self-appointed-teacher'), {
    uid: 'self-appointed-teacher',
    email: 'attacker@example.test',
    username: 'attacker',
    role: 'teacher',
    isActive: true,
  }));
});

test('a user can update allowed profile fields but cannot change protected account fields', async () => {
  await seedDashboardData();
  const db = testEnvironment.authenticatedContext('teacher-1', {
    email: 'teacher@example.test',
  }).firestore();
  const ownProfile = doc(db, 'users', 'teacher-1');

  await assertSucceeds(runTransaction(db, async (transaction) => {
    transaction.set(doc(db, 'usernames', 'guru.baru'), { uid: 'teacher-1', username: 'guru.baru' });
    transaction.update(ownProfile, {
      displayName: 'Guru Baru',
      username: 'guru.baru',
      phoneNumber: '+6281234567890',
      schoolName: 'Sekolah CINARAI',
      nip: '123456789012345678',
      nuptk: '1234567890123456',
      subject: 'Matematika',
      updatedAt: Timestamp.now(),
    });
  }));
  assert.equal((await assertSucceeds(getDocs(query(
    collection(db, 'users'),
    where('username', '==', 'guru.baru')
  )))).size, 1);

  const verifiedEmailDb = testEnvironment.authenticatedContext('teacher-1', {
    email: 'verified@example.test',
    email_verified: true,
  }).firestore();
  await assertSucceeds(updateDoc(doc(verifiedEmailDb, 'users', 'teacher-1'), {
    email: 'verified@example.test',
  }));
  await assertFails(updateDoc(ownProfile, { role: 'admin' }));
  await assertFails(updateDoc(ownProfile, { uid: 'student-1' }));
  await assertFails(updateDoc(ownProfile, { isActive: false }));
  await assertFails(updateDoc(ownProfile, { email: 'unverified@example.test' }));
  await assertFails(updateDoc(ownProfile, { username: 'Invalid Username' }));
  await assertFails(updateDoc(doc(db, 'users', 'student-1'), { displayName: 'Tidak diizinkan' }));
  await assertFails(updateDoc(ownProfile, { admin: true }));
  await assertFails(updateDoc(ownProfile, { email: 'different-token@example.test' }));
  await assertFails(updateDoc(ownProfile, { username: 'username.tanpa.reservasi' }));
  await assertFails(setDoc(doc(db, 'usernames', 'taken.name'), {
    uid: 'teacher-1',
    username: 'taken.name',
  }));
  await assertFails(updateDoc(ownProfile, { isActive: false }));
});

test('username reservations cannot be stolen, reassigned, or released without an atomic profile update', async () => {
  await testEnvironment.withSecurityRulesDisabled(async (context: RulesTestContext) => {
    const db = context.firestore();
    await setDoc(doc(db, 'users', 'owner-1'), {
      uid: 'owner-1',
      email: 'owner@example.test',
      username: 'reserved.name',
      role: 'student',
      isActive: true,
    });
    await setDoc(doc(db, 'usernames', 'reserved.name'), {
      uid: 'owner-1',
      username: 'reserved.name',
    });
  });

  const attackerDb = testEnvironment.authenticatedContext('attacker', {
    email: 'attacker@example.test',
  }).firestore();
  await assertFails(setDoc(doc(attackerDb, 'usernames', 'reserved.name'), {
    uid: 'attacker',
    username: 'reserved.name',
  }));
  await assertFails(updateDoc(doc(attackerDb, 'users', 'owner-1'), { username: 'attacker.name' }));

  const ownerDb = testEnvironment.authenticatedContext('owner-1', {
    email: 'owner@example.test',
  }).firestore();
  await assertSucceeds(runTransaction(ownerDb, async (transaction) => {
    transaction.delete(doc(ownerDb, 'usernames', 'reserved.name'));
    transaction.set(doc(ownerDb, 'usernames', 'new.name'), { uid: 'owner-1', username: 'new.name' });
    transaction.update(doc(ownerDb, 'users', 'owner-1'), { username: 'new.name' });
  }));

  assert.equal((await getDoc(doc(ownerDb, 'usernames', 'reserved.name'))).exists(), false);
  assert.equal((await getDoc(doc(ownerDb, 'usernames', 'new.name'))).get('uid'), 'owner-1');
});

test('concurrent users cannot reserve the same username', async () => {
  const createProfile = async (uid: string) => {
    const db = testEnvironment.authenticatedContext(uid, { email: `${uid}@example.test` }).firestore();
    return runTransaction(db, async (transaction) => {
      const usernameRef = doc(db, 'usernames', 'shared.name');
      const existingReservation = await transaction.get(usernameRef);
      if (existingReservation.exists()) {
        throw new Error('username-already-taken');
      }

      transaction.set(usernameRef, { uid, username: 'shared.name' });
      transaction.set(doc(db, 'users', uid), {
        uid,
        email: `${uid}@example.test`,
        username: 'shared.name',
        role: 'student',
        isActive: true,
      });
    });
  };

  const results = await Promise.allSettled([
    createProfile('race-user-1'),
    createProfile('race-user-2'),
  ]);
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
  const owner = results[0].status === 'fulfilled' ? 'race-user-1' : 'race-user-2';
  await testEnvironment.withSecurityRulesDisabled(async (context: RulesTestContext) => {
    assert.equal(
      (await getDoc(doc(context.firestore(), 'usernames', 'shared.name'))).get('uid'),
      owner
    );
  });
});
