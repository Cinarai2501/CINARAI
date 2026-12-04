import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteObject, getBytes, ref, uploadBytes } from 'firebase/storage';

let testEnvironment: RulesTestEnvironment;

before(async () => {
  testEnvironment = await initializeTestEnvironment({
    projectId: 'demo-cinarai-storage-rules',
    storage: {
      rules: readFileSync(resolve(process.cwd(), 'storage.rules'), 'utf8'),
    },
  });
});

after(async () => {
  await testEnvironment?.cleanup();
});

beforeEach(async () => {
  await testEnvironment.clearStorage();
});

test('profile images are readable by authenticated dashboard users but writable only by their owner', async () => {
  const ownerStorage = testEnvironment.authenticatedContext('owner').storage();
  const teacherStorage = testEnvironment.authenticatedContext('teacher').storage();
  const anonymousStorage = testEnvironment.unauthenticatedContext().storage();
  const ownerImage = ref(ownerStorage, 'profile-photos/owner/avatar.png');
  const foreignImage = ref(teacherStorage, 'profile-photos/owner/avatar.png');

  await assertSucceeds(uploadBytes(ownerImage, new Uint8Array([1, 2, 3]), {
    contentType: 'image/png',
  }));
  assert.equal((await assertSucceeds(getBytes(foreignImage))).byteLength, 3);
  await assertFails(uploadBytes(ref(teacherStorage, 'profile-photos/owner/replace.png'), new Uint8Array([1]), {
    contentType: 'image/png',
  }));
  await assertFails(deleteObject(foreignImage));
  await assertFails(getBytes(ref(anonymousStorage, 'profile-photos/owner/avatar.png')));
  await assertSucceeds(deleteObject(ownerImage));
});

test('profile uploads reject unsupported MIME types and files over the size limit', async () => {
  const storage = testEnvironment.authenticatedContext('owner').storage();

  await assertFails(uploadBytes(ref(storage, 'profile-photos/owner/script.png'), new Uint8Array([1]), {
    contentType: 'application/javascript',
  }));
  await assertFails(uploadBytes(
    ref(storage, 'profile-photos/owner/large.png'),
    new Uint8Array(5 * 1024 * 1024 + 1),
    { contentType: 'image/png' },
  ));
});

test('student quiz drawing upload path remains available only to its owner', async () => {
  const ownerStorage = testEnvironment.authenticatedContext('student-1').storage();
  const otherStorage = testEnvironment.authenticatedContext('student-2').storage();
  const ownerImage = ref(ownerStorage, 'student-quiz/student-1/quiz-1/drawing.png');

  await assertSucceeds(uploadBytes(ownerImage, new Uint8Array([1]), { contentType: 'image/png' }));
  await assertFails(getBytes(ref(otherStorage, 'student-quiz/student-1/quiz-1/drawing.png')));
  await assertFails(uploadBytes(
    ref(ownerStorage, 'student-quiz/student-1/quiz-1/drawing.svg'),
    new Uint8Array([1]),
    { contentType: 'image/svg+xml' },
  ));
});
