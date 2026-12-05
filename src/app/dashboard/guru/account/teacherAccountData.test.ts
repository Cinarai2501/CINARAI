import test from 'node:test';
import assert from 'node:assert/strict';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ACCOUNT_MENU_VIEWS, filterTeacherHelpQuestions, normalizeTeacherPhoneNumber, TEACHER_HELP_QUESTIONS, toggleTeacherHelpQuestion, validateEmailAddress, validatePasswordChange, validateTeacherUsername } from './teacherAccountData';
import { TeacherAccountScreen, TeacherHelpPanel } from '../components/TeacherAccountScreen';

test('all account menu items navigate to their matching panels', () => {
  assert.deepEqual(ACCOUNT_MENU_VIEWS, {
    profile: 'profile',
    settings: 'settings',
    help: 'help',
  });

  Object.assign(globalThis, { React });
  const markup = renderToStaticMarkup(createElement(TeacherAccountScreen, {
    user: {
      uid: 'teacher-1',
      email: 'teacher@example.test',
      displayName: 'Guru CINARAI',
      role: 'teacher',
      photoURL: null,
      emailVerified: true,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    },
    onBack: () => {},
    onLogout: () => {},
  }));
  assert.match(markup, /Profil Saya/);
  assert.match(markup, /Pengaturan/);
  assert.match(markup, /Pusat Bantuan/);
  assert.match(markup, /Kembali/);
  assert.match(markup, /Kelola username, email, telepon, dan sandi/);
  assert.match(markup, /Panduan penggunaan dan pertanyaan umum/);
  assert.doesNotMatch(markup, /Belum tersedia/);
});

test('profile validation normalizes unique usernames and phone numbers', () => {
  assert.equal(validateTeacherUsername(' Guru.Baru '), 'guru.baru');
  assert.throws(() => validateTeacherUsername('ab'), /Username harus/);
  assert.equal(normalizeTeacherPhoneNumber('0812 3456 7890'), '+6281234567890');
  assert.equal(normalizeTeacherPhoneNumber(''), '');
  assert.throws(() => normalizeTeacherPhoneNumber('123'), /nomor telepon internasional/);
});

test('email and password changes require valid input', () => {
  assert.equal(validateEmailAddress(' teacher@example.test '), 'teacher@example.test');
  assert.throws(() => validateEmailAddress('bukan-email'), /alamat email yang valid/);
  assert.doesNotThrow(() => validatePasswordChange('password-baru', 'password-baru'));
  assert.throws(() => validatePasswordChange('short', 'short'), /minimal 8 karakter/);
  assert.throws(() => validatePasswordChange('password-1', 'password-2'), /tidak sama/);
});

test('FAQ search returns matching topics and accordion state toggles accessibly', () => {
  const matches = filterTeacherHelpQuestions(TEACHER_HELP_QUESTIONS, 'analisis');
  assert.ok(matches.length >= 2);
  assert.ok(matches.every((item) => item.category === 'Analitik AI'));
  assert.equal(filterTeacherHelpQuestions(TEACHER_HELP_QUESTIONS, 'tidak ada pertanyaan ini').length, 0);

  const question = TEACHER_HELP_QUESTIONS[0].question;
  assert.equal(toggleTeacherHelpQuestion(null, question), question);
  assert.equal(toggleTeacherHelpQuestion(question, question), null);

  Object.assign(globalThis, { React });
  const markup = renderToStaticMarkup(createElement(TeacherHelpPanel));
  assert.match(markup, /aria-expanded="false"/);
  assert.match(markup, /Cari panduan/);
  assert.match(markup, /Login dan akun/);
  assert.match(markup, /Versi aplikasi: 1\.0\.0/);
});
