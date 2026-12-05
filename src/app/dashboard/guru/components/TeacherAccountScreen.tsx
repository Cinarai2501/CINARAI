'use client';

import { useState } from 'react';
import type { ChangeEvent, FormEvent, ReactNode } from 'react';
import Link from 'next/link';
import appPackage from '../../../../../package.json';
import { changePassword, getCurrentUser } from '@/lib/firebase/auth';
import { uploadFile } from '@/lib/firebase/storage';
import { useAuth } from '@/hooks/useAuth';
import type { TeacherAccountProfileUpdate, User } from '@/types/auth';
import { Card } from './ui';
import { TeacherScreenHeader } from './GuruHeader';
import {
  ACCOUNT_MENU_VIEWS,
  filterTeacherHelpQuestions,
  normalizeTeacherPhoneNumber,
  TEACHER_HELP_QUESTIONS,
  toggleTeacherHelpQuestion,
  validateEmailAddress,
  validatePasswordChange,
  validateTeacherUsername,
} from '../account/teacherAccountData';
import type { TeacherAccountView } from '../account/teacherAccountData';

interface Props {
  user: User | null;
  onBack: () => void;
  onLogout: () => void;
}

const viewTitles: Record<TeacherAccountView, string> = {
  menu: 'Akun Guru',
  profile: 'Profil Saya',
  settings: 'Pengaturan',
  help: 'Pusat Bantuan',
};

export function TeacherAccountScreen({ user, onBack, onLogout }: Props) {
  const [view, setView] = useState<TeacherAccountView>('menu');
  const title = viewTitles[view];

  return (
    <section aria-labelledby="teacher-account-title" className="mx-auto w-full max-w-4xl">
      <Card className="overflow-hidden rounded-[26px] border-blue-100/80 shadow-[0_12px_30px_rgba(30,64,175,0.12)] sm:rounded-[30px]">
        <TeacherScreenHeader
          onBack={view === 'menu' ? onBack : () => setView('menu')}
          title={title}
          titleId="teacher-account-title"
          icon={<AccountHeaderIcon />}
          showBackButton
        />

        <div className="space-y-4 px-4 pb-5 pt-4 sm:space-y-5 sm:px-6 sm:pb-6 sm:pt-5">
          {view === 'menu' ? (
            <AccountMenu user={user} onOpen={setView} onLogout={onLogout} />
          ) : view === 'profile' ? (
            <TeacherProfilePanel key={`${user?.uid ?? 'signed-out'}-profile`} user={user} />
          ) : view === 'settings' ? (
            <TeacherSettingsPanel key={`${user?.uid ?? 'signed-out'}-settings`} user={user} />
          ) : (
            <TeacherHelpPanel />
          )}
        </div>
      </Card>
    </section>
  );
}

function AccountMenu({
  user,
  onOpen,
  onLogout,
}: {
  user: User | null;
  onOpen: (view: TeacherAccountView) => void;
  onLogout: () => void;
}) {
  const displayName = user?.displayName?.trim() || 'Nama belum tersedia';
  const roleLabel = user?.role === 'teacher' ? 'Guru' : user?.role ?? 'Role belum tersedia';

  return (
    <>
      <Card className="rounded-2xl border-blue-100 bg-gradient-to-r from-blue-50 to-white p-4 shadow-sm sm:p-5">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <ProfileAvatar user={user} displayName={displayName} />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-black text-slate-900 sm:text-xl">{displayName}</h2>
            <p className="mt-0.5 truncate text-[13px] text-slate-600 sm:text-sm">
              {user?.email || 'Email belum tersedia'}
            </p>
            <span className="mt-2 inline-flex rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-800 ring-1 ring-violet-200">
              {roleLabel}
            </span>
          </div>
        </div>
      </Card>

      <div className="overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-sm">
        <AccountMenuItem
          href="/guru/report"
          icon={<ReportIcon />}
          title="Laporan Pembelajaran"
          description="Lihat dan unduh laporan kelas"
        />
        <AccountMenuItem
          icon={<ProfileIcon />}
          title="Profil Saya"
          description="Perbarui informasi profil dan foto"
          onClick={() => onOpen(ACCOUNT_MENU_VIEWS.profile)}
        />
        <AccountMenuItem
          icon={<SettingsIcon />}
          title="Pengaturan"
          description="Kelola username, email, telepon, dan sandi"
          onClick={() => onOpen(ACCOUNT_MENU_VIEWS.settings)}
        />
        <AccountMenuItem
          icon={<HelpIcon />}
          title="Pusat Bantuan"
          description="Panduan penggunaan dan pertanyaan umum"
          onClick={() => onOpen(ACCOUNT_MENU_VIEWS.help)}
          isLast
        />
      </div>

      <button
        type="button"
        onClick={onLogout}
        className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-rose-200 bg-gradient-to-r from-white to-rose-50 px-4 text-left transition hover:border-rose-300 hover:bg-rose-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 sm:px-5"
      >
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-700">
          <LogoutIcon />
        </span>
        <span className="min-w-0 flex-1 text-base font-bold text-rose-800">Keluar</span>
        <ChevronRightIcon />
      </button>
    </>
  );
}

function TeacherProfilePanel({ user }: { user: User | null }) {
  const { updateTeacherAccountProfile } = useAuth();
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [schoolName, setSchoolName] = useState(user?.schoolName ?? '');
  const [subject, setSubject] = useState(user?.subject ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<AccountNotice | null>(null);

  const handlePhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setNotice({ kind: 'error', text: 'Foto harus berformat JPG, PNG, atau WebP.' });
      event.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setNotice({ kind: 'error', text: 'Ukuran foto maksimal 5 MB.' });
      event.target.value = '';
      return;
    }
    setPhoto(file);
    setNotice(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user?.uid || user.role !== 'teacher') {
      setNotice({ kind: 'error', text: 'Akun guru aktif tidak ditemukan.' });
      return;
    }
    const normalizedName = displayName.trim();
    if (normalizedName.length < 2 || normalizedName.length > 100) {
      setNotice({ kind: 'error', text: 'Nama tampilan harus 2–100 karakter.' });
      return;
    }
    if (schoolName.trim().length > 120 || subject.trim().length > 120 || bio.trim().length > 500) {
      setNotice({ kind: 'error', text: 'Periksa batas panjang sekolah, mata pelajaran, dan bio.' });
      return;
    }

    setBusy(true);
    setNotice(null);
    try {
      const profile: TeacherAccountProfileUpdate = {
        displayName: normalizedName,
        schoolName: schoolName.trim(),
        subject: subject.trim(),
        bio: bio.trim(),
      };
      if (photo) {
        profile.photoURL = await uploadFile(
          `profile-photos/${user.uid}/avatar`,
          photo,
          { contentType: photo.type },
        );
      }
      await updateTeacherAccountProfile(profile);
      setPhoto(null);
      setNotice({ kind: 'success', text: 'Profil berhasil disimpan.' });
    } catch (error) {
      setNotice({ kind: 'error', text: describeAccountError(error) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" aria-label="Formulir profil guru">
      <p className="text-sm leading-6 text-slate-600">Informasi disimpan pada profil akun guru yang sedang masuk.</p>
      <div className="flex items-center gap-4 rounded-2xl border border-blue-100 bg-blue-50/60 p-4">
        <ProfileAvatar user={user} displayName={displayName || 'Guru'} />
        <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
          <label className="flex min-h-11 cursor-pointer items-center rounded-xl border border-blue-200 bg-white px-4 text-sm font-bold text-blue-800 hover:bg-blue-50">
            Pilih foto
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoChange}
              className="sr-only"
              aria-label="Pilih foto profil"
            />
          </label>
          <span className="text-xs leading-5 text-slate-500">JPG, PNG, WebP · maks. 5 MB</span>
        </div>
      </div>
      {photo && <p className="text-xs text-slate-600">Foto dipilih: {photo.name}</p>}

      <FormField label="Nama tampilan">
        <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={100} required className={inputClassName} />
      </FormField>
      <FormField label="Email akun">
        <input value={user?.email ?? ''} readOnly className={`${inputClassName} bg-slate-50 text-slate-500`} />
      </FormField>
      <FormField label="Sekolah">
        <input value={schoolName} onChange={(event) => setSchoolName(event.target.value)} maxLength={120} className={inputClassName} />
      </FormField>
      <FormField label="Mata pelajaran">
        <input value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={120} className={inputClassName} />
      </FormField>
      <FormField label="Bio">
        <textarea value={bio} onChange={(event) => setBio(event.target.value)} maxLength={500} rows={3} className={inputClassName} />
      </FormField>
      {notice && <AccountNotice notice={notice} />}
      <SubmitButton busy={busy} label="Simpan Profil" />
    </form>
  );
}

function TeacherSettingsPanel({ user }: { user: User | null }) {
  const {
    updateTeacherAccountProfile,
    requestEmailChange,
    sendVerificationEmail,
    refreshTeacherAuthUser,
  } = useAuth();
  const [username, setUsername] = useState(user?.username ?? '');
  const [phone, setPhone] = useState(user?.phoneNumber ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<AccountNotice | null>(null);
  const emailVerified = user?.emailVerified ?? false;

  const runAction = async (name: string, action: () => Promise<void>, success: string) => {
    setBusy(name);
    setNotice(null);
    try {
      await action();
      setNotice({ kind: 'success', text: success });
    } catch (error) {
      setNotice({ kind: 'error', text: describeAccountError(error) });
    } finally {
      setBusy(null);
    }
  };

  const saveUsername = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    let normalized: string;
    try {
      normalized = validateTeacherUsername(username);
    } catch (error) {
      setNotice({ kind: 'error', text: describeAccountError(error) });
      return;
    }
    void runAction('username', async () => {
      await updateTeacherAccountProfile({ username: normalized });
      setUsername(normalized);
    }, 'Username berhasil diperbarui.');
  };

  const savePhone = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    let normalized: string;
    try {
      normalized = normalizeTeacherPhoneNumber(phone);
    } catch (error) {
      setNotice({ kind: 'error', text: describeAccountError(error) });
      return;
    }
    void runAction('phone', async () => {
      await updateTeacherAccountProfile({ phoneNumber: normalized });
      setPhone(normalized);
    }, 'Nomor telepon berhasil diperbarui. Nomor ini belum diverifikasi.');
  };

  const changeEmail = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    let normalized: string;
    try {
      normalized = validateEmailAddress(newEmail);
    } catch (error) {
      setNotice({ kind: 'error', text: describeAccountError(error) });
      return;
    }
    void runAction('email', async () => {
      await requestEmailChange(normalized, emailPassword || undefined);
      setEmailPassword('');
      setNewEmail('');
    }, 'Tautan verifikasi perubahan email telah dikirim ke alamat baru.');
  };

  const changeAccountPassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      validatePasswordChange(newPassword, confirmPassword);
    } catch (error) {
      setNotice({ kind: 'error', text: describeAccountError(error) });
      return;
    }
    void runAction('password', async () => {
      const currentUser = getCurrentUser();
      if (!currentUser || currentUser.uid !== user?.uid) throw new Error('Akun guru aktif tidak ditemukan.');
      await changePassword(currentUser, currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }, 'Password berhasil diperbarui.');
  };

  return (
    <div className="space-y-5">
      <section className="space-y-3" aria-labelledby="username-settings">
        <h2 id="username-settings" className={sectionTitleClassName}>Username</h2>
        <form onSubmit={saveUsername} className="space-y-3">
          <FormField label="Username unik">
            <input value={username} onChange={(event) => setUsername(event.target.value)} minLength={3} maxLength={24} autoComplete="username" required className={inputClassName} />
          </FormField>
          <SubmitButton busy={busy === 'username'} label="Simpan Username" />
        </form>
      </section>

      <section className="space-y-3 border-t border-slate-100 pt-4" aria-labelledby="email-settings">
        <h2 id="email-settings" className={sectionTitleClassName}>Email dan verifikasi</h2>
        <FormField label="Email aktif">
          <input value={user?.email ?? ''} readOnly className={`${inputClassName} bg-slate-50 text-slate-500`} />
        </FormField>
        <p className={`text-sm font-semibold ${emailVerified ? 'text-emerald-700' : 'text-amber-700'}`}>
          {emailVerified ? 'Email terverifikasi' : 'Email belum terverifikasi'}
        </p>
        {!emailVerified && (
          <button type="button" disabled={busy !== null} onClick={() => void runAction('verify', sendVerificationEmail, 'Email verifikasi telah dikirim.')} className={secondaryButtonClassName}>
            Kirim ulang email verifikasi
          </button>
        )}
        <form onSubmit={changeEmail} className="space-y-3">
          <FormField label="Email baru">
            <input type="email" value={newEmail} onChange={(event) => setNewEmail(event.target.value)} autoComplete="email" required className={inputClassName} />
          </FormField>
          <FormField label="Password saat ini (jika diminta)">
            <input type="password" value={emailPassword} onChange={(event) => setEmailPassword(event.target.value)} autoComplete="current-password" className={inputClassName} />
          </FormField>
          <SubmitButton busy={busy === 'email'} label="Minta Perubahan Email" />
        </form>
        <button type="button" disabled={busy !== null} onClick={() => void runAction('refresh', refreshTeacherAuthUser, 'Status akun sudah diperbarui.')} className={secondaryButtonClassName}>
          Perbarui status akun
        </button>
      </section>

      <section className="space-y-3 border-t border-slate-100 pt-4" aria-labelledby="phone-settings">
        <h2 id="phone-settings" className={sectionTitleClassName}>Nomor telepon</h2>
        <form onSubmit={savePhone} className="space-y-3">
          <FormField label="Nomor telepon">
            <input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" placeholder="+6281234567890" className={inputClassName} />
          </FormField>
          <p className="text-xs text-slate-500">Nomor disimpan dalam format internasional. CINARAI tidak memverifikasi nomor ini.</p>
          <SubmitButton busy={busy === 'phone'} label="Simpan Nomor Telepon" />
        </form>
      </section>

      <section className="space-y-3 border-t border-slate-100 pt-4" aria-labelledby="password-settings">
        <h2 id="password-settings" className={sectionTitleClassName}>Password</h2>
        <form onSubmit={changeAccountPassword} className="space-y-3">
          <FormField label="Password saat ini">
            <input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" className={inputClassName} />
          </FormField>
          <FormField label="Password baru">
            <input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password" minLength={8} required className={inputClassName} />
          </FormField>
          <FormField label="Konfirmasi password baru">
            <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" minLength={8} required className={inputClassName} />
          </FormField>
          <SubmitButton busy={busy === 'password'} label="Ubah Password" />
        </form>
      </section>

      <section className="space-y-2 border-t border-slate-100 pt-4" aria-labelledby="security-settings">
        <h2 id="security-settings" className={sectionTitleClassName}>Keamanan akun</h2>
        <p className="text-sm text-slate-600">Akun: {user?.email ?? '—'}</p>
        <p className="text-sm text-slate-600">Peran: Guru (dikelola administrator)</p>
        <p className="text-sm text-slate-600">Sesi dan perangkat aktif tidak ditampilkan karena belum tersedia.</p>
      </section>

      {notice && <AccountNotice notice={notice} />}
    </div>
  );
}

export function TeacherHelpPanel() {
  const [search, setSearch] = useState('');
  const [openQuestion, setOpenQuestion] = useState<string | null>(null);
  const filteredQuestions = filterTeacherHelpQuestions(TEACHER_HELP_QUESTIONS, search);

  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-slate-600">Panduan fitur yang tersedia pada dashboard guru CINARAI.</p>
      <FormField label="Cari panduan">
        <input
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setOpenQuestion(null);
          }}
          placeholder="Contoh: progres, siswa, login"
          className={inputClassName}
        />
      </FormField>
      {filteredQuestions.length ? (
        <div className="space-y-3">
          {filteredQuestions.map((item) => {
            const isOpen = openQuestion === item.question;
            const answerId = `teacher-help-${slug(item.question)}`;
            return (
              <section key={item.question} className="overflow-hidden rounded-2xl border border-blue-100 bg-white">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={answerId}
                  onClick={() => setOpenQuestion(toggleTeacherHelpQuestion(openQuestion, item.question))}
                  className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-[10px] font-bold uppercase tracking-wide text-violet-700">{item.category}</span>
                    <span className="mt-1 block text-sm font-bold text-slate-900">{item.question}</span>
                  </span>
                  <span aria-hidden="true" className="text-lg font-bold text-blue-700">{isOpen ? '−' : '+'}</span>
                </button>
                {isOpen && (
                  <div id={answerId} className="border-t border-blue-50 px-4 py-3 text-sm leading-6 text-slate-600">
                    {item.answer}
                    {item.steps && (
                      <ol className="mt-2 list-decimal space-y-1 pl-5">
                        {item.steps.map((step) => <li key={step}>{step}</li>)}
                      </ol>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">Tidak ada panduan yang cocok dengan pencarian.</p>
      )}
      <p className="border-t border-slate-100 pt-3 text-xs text-slate-500">Versi aplikasi: {appPackage.version}</p>
    </div>
  );
}

function FormField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-bold text-slate-700">{label}</span>
      {children}
    </label>
  );
}

type AccountNotice = { kind: 'success' | 'error'; text: string };

function AccountNotice({ notice }: { notice: AccountNotice }) {
  return (
    <p role={notice.kind === 'error' ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 text-sm ${
      notice.kind === 'error' ? 'bg-rose-50 text-rose-800' : 'bg-emerald-50 text-emerald-800'
    }`}>
      {notice.text}
    </p>
  );
}

function SubmitButton({ busy, label }: { busy: boolean; label: string }) {
  return (
    <button type="submit" disabled={busy} className={primaryButtonClassName}>
      {busy ? 'Menyimpan…' : label}
    </button>
  );
}

const inputClassName = 'min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50';
const primaryButtonClassName = 'inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto';
const secondaryButtonClassName = 'inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-blue-200 bg-white px-4 py-2 text-center text-sm font-bold text-blue-800 hover:bg-blue-50 disabled:opacity-60 sm:w-auto';
const sectionTitleClassName = 'text-base font-black text-slate-900';

function describeAccountError(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error
    ? String((error as { code?: unknown }).code)
    : '';
  if (code === 'username-already-taken') return 'Username sudah digunakan. Pilih username lain.';
  if (code === 'username-invalid') return 'Format username tidak valid.';
  if (code === 'auth/email-already-in-use') return 'Email tersebut sudah digunakan akun lain.';
  if (code === 'auth/invalid-email') return 'Alamat email tidak valid.';
  if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') return 'Password saat ini tidak sesuai.';
  if (code === 'auth/requires-recent-login') return 'Silakan masuk kembali untuk mengonfirmasi tindakan ini.';
  if (error instanceof Error && error.message) return error.message;
  return 'Perubahan akun gagal disimpan. Silakan coba kembali.';
}

function slug(value: string) {
  return value.toLocaleLowerCase('id-ID').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function ProfileAvatar({ user, displayName }: { user: User | null; displayName: string }) {
  const imageUrl = user?.photoURL?.trim() || user?.avatar?.trim() || null;
  const initials = displayName === 'Nama belum tersedia'
    ? 'G'
    : displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase() || 'G';

  return (
    <span className="flex h-[68px] w-[68px] flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-100 text-xl font-black text-blue-800 ring-2 ring-white shadow-sm sm:h-[76px] sm:w-[76px]">
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt="" className="h-full w-full object-cover" />
      ) : initials}
    </span>
  );
}

function AccountMenuItem({
  href,
  icon,
  title,
  description,
  onClick,
  isLast = false,
}: {
  href?: string;
  icon: ReactNode;
  title: string;
  description: string;
  onClick?: () => void;
  isLast?: boolean;
}) {
  const content = (
    <>
      <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-violet-50 text-violet-700">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-bold text-slate-900">{title}</span>
        <span className="mt-0.5 block line-clamp-2 text-xs leading-4 text-slate-500 sm:text-[13px] sm:leading-[18px]">{description}</span>
      </span>
      <ChevronRightIcon />
    </>
  );
  const className = `flex min-h-[84px] w-full items-center gap-3 px-3.5 py-3 text-left sm:px-4 ${
    !isLast ? 'border-b border-slate-100' : ''
  } ${href || onClick ? 'transition hover:bg-blue-50/60 focus-visible:bg-blue-50/60 focus-visible:outline-none' : ''}`;

  if (href) {
    return <Link href={href} className={className}>{content}</Link>;
  }
  return <button type="button" onClick={onClick} className={className}>{content}</button>;
}

function ChevronRightIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4 flex-shrink-0 text-blue-700" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function ReportIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
      <path d="M14 3v5h5M9 13h6m-6 4h6" />
    </svg>
  );
}

function ProfileIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="4" />
      <path d="M5 21v-2a7 7 0 0 1 14 0v2Z" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" />
      <path d="m19.4 15 .1.1a1.7 1.7 0 0 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 0 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 0 1-2.4-2.4l.1-.1A1.7 1.7 0 0 0 4.2 12H4a1.7 1.7 0 0 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 0 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2v-.2a1.7 1.7 0 0 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 0 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 0 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2 2.9Z" />
    </svg>
  );
}

function AccountHeaderIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 6h16M4 12h16M4 18h16" />
      <circle cx="9" cy="6" r="2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="12" r="2" fill="currentColor" stroke="none" />
      <circle cx="8" cy="18" r="2" fill="currentColor" stroke="none" />
    </svg>
  );
}

function HelpIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.5 2.5 0 1 1 4.2 1.8c-1.1 1-1.7 1.4-1.7 2.7M12 17h.01" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 17l5-5-5-5m5 5H3" />
      <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
    </svg>
  );
}
