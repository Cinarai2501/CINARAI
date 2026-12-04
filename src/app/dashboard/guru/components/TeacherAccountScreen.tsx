'use client';

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { useSnackbar } from '@/context/SnackbarContext';
import type { User } from '@/types/auth';
import { uploadFile } from '@/lib/firebase/storage';
import { resetPassword as firebaseResetPassword } from '@/lib/firebase/auth';
import { Card } from './ui';
import { TeacherScreenHeader } from './GuruHeader';

type AccountView = 'menu' | 'profile' | 'settings' | 'help';
const ACCOUNT_VIEW_HISTORY_KEY = '__cinaraiTeacherAccountView';
const TEACHER_CLASS_LEVELS = ['Kelas I', 'Kelas II', 'Kelas III', 'Kelas IV', 'Kelas V', 'Kelas VI'] as const;

interface Props {
  user: User | null;
  onBack: () => void;
  onLogout: () => void;
}

export function TeacherAccountScreen({ user, onBack, onLogout }: Props) {
  const displayName = user?.displayName?.trim() || 'Nama belum tersedia';
  const roleLabel = user?.role === 'teacher' ? 'Guru' : user?.role ?? 'Role belum tersedia';
  const [activeView, setActiveView] = useState<AccountView>('menu');

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      setActiveView(getAccountViewFromHistory(event.state));
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const openAccountView = (view: Exclude<AccountView, 'menu'>) => {
    const currentState = window.history.state;
    const preservedState = currentState && typeof currentState === 'object'
      ? currentState as Record<string, unknown>
      : {};

    window.history.pushState(
      { ...preservedState, [ACCOUNT_VIEW_HISTORY_KEY]: view },
      '',
      window.location.href,
    );
    setActiveView(view);
  };

  if (activeView !== 'menu') {
    const screen = activeView === 'profile'
      ? {
          title: 'Profil Saya',
          subtitle: 'Informasi dan data diri guru',
          icon: <ProfileIcon />,
          content: <TeacherProfileDetails user={user} displayName={displayName} />,
        }
      : activeView === 'settings'
        ? {
            title: 'Pengaturan Akun',
            subtitle: 'Kelola informasi dan keamanan akun',
            icon: <SettingsIcon />,
            content: <TeacherAccountSettings user={user} />,
          }
        : {
            title: 'Pusat Bantuan',
            subtitle: 'Panduan dan bantuan menggunakan CINARAI',
            icon: <HelpIcon />,
            content: <TeacherHelpCenter />,
          };

    return (
      <AccountScreenFrame
        title={screen.title}
        titleId="teacher-account-title"
        subtitle={screen.subtitle}
        icon={screen.icon}
        onBack={onBack}
      >
        {screen.content}
      </AccountScreenFrame>
    );
  }

  return (
    <AccountScreenFrame
      title="Akun Guru"
      titleId="teacher-account-title"
      icon={<AccountHeaderIcon />}
      onBack={onBack}
    >
      <div className="space-y-4 px-4 pb-5 pt-4 sm:space-y-5 sm:px-6 sm:pb-6 sm:pt-5">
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
            description="Informasi dan data diri guru"
            onClick={() => openAccountView('profile')}
          />
          <AccountMenuItem
            icon={<SettingsIcon />}
            title="Pengaturan Akun"
            description="Kelola informasi dan keamanan akun"
            onClick={() => openAccountView('settings')}
          />
          <AccountMenuItem
            icon={<HelpIcon />}
            title="Pusat Bantuan"
            description="Panduan penggunaan CINARAI"
            onClick={() => openAccountView('help')}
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
      </div>
    </AccountScreenFrame>
  );
}

function AccountScreenFrame({
  title,
  titleId,
  subtitle,
  icon,
  onBack,
  children,
}: {
  title: string;
  titleId: string;
  subtitle?: string;
  icon: ReactNode;
  onBack: () => void;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={titleId} className="mx-auto w-full max-w-4xl">
      <Card className="overflow-hidden rounded-[26px] border-blue-100/80 shadow-[0_12px_30px_rgba(30,64,175,0.12)] sm:rounded-[30px]">
        <TeacherScreenHeader
          onBack={onBack}
          title={title}
          titleId={titleId}
          subtitle={subtitle}
          icon={icon}
        />
        {children}
      </Card>
    </section>
  );
}

function getAccountViewFromHistory(state: unknown): AccountView {
  if (!state || typeof state !== 'object') return 'menu';
  const view = (state as Record<string, unknown>)[ACCOUNT_VIEW_HISTORY_KEY];
  return view === 'profile' || view === 'settings' || view === 'help' ? view : 'menu';
}

function ProfileAvatar({ user, displayName }: { user: User | null; displayName: string }) {
  const imageUrl = user?.photoURL?.trim() || user?.avatar?.trim() || null;
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const initials = displayName === 'Nama belum tersedia'
    ? 'G'
    : displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase() || 'G';

  return (
    <span className="flex h-[68px] w-[68px] flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-100 text-xl font-black text-blue-800 ring-2 ring-white shadow-sm sm:h-[76px] sm:w-[76px]">
      {imageUrl && imageUrl !== failedImageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailedImageUrl(imageUrl)}
        />
      ) : (
        initials
      )}
    </span>
  );
}

function AccountMenuItem({
  href,
  onClick,
  icon,
  title,
  description,
  isLast = false,
}: {
  href?: string;
  onClick?: () => void;
  icon: ReactNode;
  title: string;
  description: string;
  isLast?: boolean;
}) {
  const content = (
    <>
      <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-violet-50 text-violet-700">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-bold text-slate-900">
          {title}
        </span>
        <span className="mt-0.5 block truncate text-xs text-slate-500 sm:text-[13px]">{description}</span>
      </span>
      <ChevronRightIcon />
    </>
  );
  const className = `flex min-h-[74px] w-full items-center gap-3 px-3.5 py-3 sm:px-4 ${
    !isLast ? 'border-b border-slate-100' : ''
  } transition hover:bg-blue-50/60 focus-visible:bg-blue-50/60 focus-visible:outline-none`;

  if (href) {
    return (
      <Link href={href} className={className}>
        {content}
      </Link>
    );
  }

  return <button type="button" onClick={onClick} className={className}>{content}</button>;
}

function TeacherProfileDetails({ user, displayName }: { user: User | null; displayName: string }) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return <TeacherProfileEditForm user={user} onCancel={() => setEditing(false)} onSaved={() => setEditing(false)} />;
  }

  return (
    <div className="space-y-5 px-4 pb-5 pt-4 sm:space-y-6 sm:px-6 sm:pb-6 sm:pt-5">
      <Card className="rounded-2xl border-blue-100 bg-gradient-to-r from-blue-50 to-white p-4 shadow-sm sm:p-5">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <ProfileAvatar user={user} displayName={displayName} />
          <div className="min-w-0 flex-1">
            <h2 className="break-words text-lg font-black text-slate-900 sm:text-xl">{displayName}</h2>
            <p className="mt-0.5 break-all text-[13px] text-slate-600 sm:text-sm">
              {displayField(user?.username)}
            </p>
            <span className="mt-2 inline-flex rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-800 ring-1 ring-violet-200">
              Guru
            </span>
          </div>
        </div>
      </Card>

      <AccountInformationGroup title="Informasi Pribadi">
        <AccountInformationField label="Nama Lengkap" value={user?.displayName} />
        <AccountInformationField label="Username" value={user?.username} />
        <AccountInformationField label="Email" value={user?.email} />
        <AccountInformationField label="Nomor HP" value={user?.phoneNumber} />
      </AccountInformationGroup>

      <AccountInformationGroup title="Informasi Profesional">
        <AccountInformationField label="Sekolah/Instansi" value={user?.schoolName} />
        <AccountInformationField label="NIP/NUPTK" value={formatTeacherIds(user?.nip, user?.nuptk)} />
        <AccountInformationField label="Mata Pelajaran" value={user?.subject} />
        <AccountInformationField label="Kelas yang Diampu" value={user?.classLevel} />
      </AccountInformationGroup>

      <div>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="flex min-h-12 w-full items-center justify-center rounded-xl bg-blue-700 px-4 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          Edit Profil
        </button>
      </div>
    </div>
  );
}

function TeacherProfileEditForm({
  user,
  onCancel,
  onSaved,
}: {
  user: User | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { updateTeacherAccountProfile } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [username, setUsername] = useState(user?.username ?? '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber ?? '');
  const [schoolName, setSchoolName] = useState(user?.schoolName ?? '');
  const [nip, setNip] = useState(user?.nip ?? '');
  const [nuptk, setNuptk] = useState(user?.nuptk ?? '');
  const [subject, setSubject] = useState(user?.subject ?? '');
  const [classLevel, setClassLevel] = useState(user?.classLevel ?? '');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!photoFile) return undefined;
    const previewUrl = URL.createObjectURL(photoFile);
    setPhotoPreviewUrl(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [photoFile]);

  if (!user) {
    return <p className="p-5 text-sm text-slate-600">Data akun guru belum tersedia.</p>;
  }

  const previewUser = photoPreviewUrl ? { ...user, photoURL: photoPreviewUrl } : user;
  const usernamePattern = /^[a-z0-9](?:[a-z0-9._-]{1,22}[a-z0-9])$/;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedName = displayName.trim();
    const normalizedUsername = username.trim().toLowerCase();
    const normalizedPhone = normalizePhoneNumber(phoneNumber);
    const savedPhoneNumber = normalizedPhone ?? '';
    const normalizedNip = nip.replace(/\D/g, '');
    const normalizedNuptk = nuptk.replace(/\D/g, '');
    const selectedClassLevel = TEACHER_CLASS_LEVELS.find((level) => level === classLevel);

    if (normalizedName.length < 2 || normalizedName.length > 100) {
      showSnackbar('Nama lengkap harus berisi 2–100 karakter.', 'error');
      return;
    }
    if (!usernamePattern.test(normalizedUsername)) {
      showSnackbar('Username 3–24 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.', 'error');
      return;
    }
    if (phoneNumber.trim() && !normalizedPhone) {
      showSnackbar('Nomor HP tidak valid. Gunakan format nomor Indonesia atau internasional.', 'error');
      return;
    }
    if (normalizedNip && normalizedNip.length !== 18) {
      showSnackbar('NIP harus terdiri dari 18 angka.', 'error');
      return;
    }
    if (normalizedNuptk && normalizedNuptk.length !== 16) {
      showSnackbar('NUPTK harus terdiri dari 16 angka.', 'error');
      return;
    }
    if (schoolName.trim().length > 120 || subject.trim().length > 120) {
      showSnackbar('Sekolah dan mata pelajaran maksimal 120 karakter.', 'error');
      return;
    }
    if (classLevel && !selectedClassLevel) {
      showSnackbar('Pilih kelas yang valid.', 'error');
      return;
    }

    setSaving(true);
    try {
      let photoURL: string | undefined;
      if (photoFile) {
        const extension = photoFile.type === 'image/png'
          ? 'png'
          : photoFile.type === 'image/webp'
            ? 'webp'
            : 'jpg';
        photoURL = await uploadFile(
          `profile-photos/${user.uid}/teacher-${Date.now()}.${extension}`,
          photoFile,
          { contentType: photoFile.type }
        );
      }

      await updateTeacherAccountProfile({
        displayName: normalizedName,
        username: normalizedUsername,
        phoneNumber: savedPhoneNumber,
        schoolName: schoolName.trim(),
        nip: normalizedNip,
        nuptk: normalizedNuptk,
        subject: subject.trim(),
        classLevel: selectedClassLevel ?? null,
        ...(photoURL ? { photoURL } : {}),
      });
      showSnackbar('Profil guru berhasil disimpan.', 'success');
      onSaved();
    } catch (error) {
      console.error('Failed to save teacher profile:', error);
      showSnackbar(
        error instanceof Error && error.message === 'username-already-taken'
          ? 'Username sudah digunakan. Pilih username lain.'
          : 'Profil gagal disimpan. Periksa koneksi dan izin akun, lalu coba lagi.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 px-4 pb-5 pt-4 sm:space-y-6 sm:px-6 sm:pb-6 sm:pt-5">
      <Card className="rounded-2xl border-blue-100 bg-gradient-to-r from-blue-50 to-white p-4 shadow-sm sm:p-5">
        <div className="flex min-w-0 items-center gap-4">
          <ProfileAvatar user={previewUser} displayName={displayName || 'Nama belum tersedia'} />
          <div className="min-w-0 flex-1">
            <label htmlFor="teacher-profile-photo" className="text-sm font-bold text-slate-900">Foto Profil</label>
            <input
              id="teacher-profile-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                if (!file) return;
                if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
                  showSnackbar('Foto harus JPG, PNG, atau WebP dan maksimal 5 MB.', 'error');
                  event.target.value = '';
                  return;
                }
                setPhotoFile(file);
              }}
              className="mt-2 block w-full min-w-0 text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-blue-100 file:px-3 file:py-2 file:text-xs file:font-bold file:text-blue-800"
            />
            <p className="mt-1 text-[11px] text-slate-500">Pratinjau foto terlihat sebelum disimpan.</p>
          </div>
        </div>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        <AccountFormField label="Nama Lengkap" value={displayName} onChange={setDisplayName} required maxLength={100} />
        <AccountFormField label="Username" value={username} onChange={setUsername} required maxLength={24} autoCapitalize="none" />
        <AccountFormField label="Email" value={user.email ?? ''} readOnly description="Perubahan email tersedia di Pengaturan Akun." />
        <AccountFormField label="Nomor HP" value={phoneNumber} onChange={setPhoneNumber} type="tel" placeholder="+62..." />
        <AccountFormField label="Sekolah/Instansi" value={schoolName} onChange={setSchoolName} maxLength={120} />
        <AccountFormField label="Mata Pelajaran" value={subject} onChange={setSubject} maxLength={120} />
        <AccountFormField label="NIP" value={nip} onChange={setNip} inputMode="numeric" maxLength={18} />
        <AccountFormField label="NUPTK" value={nuptk} onChange={setNuptk} inputMode="numeric" maxLength={16} />
        <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">
          Kelas yang Diampu
          <select
            value={classLevel}
            onChange={(event) => setClassLevel(event.target.value)}
            className="mt-1.5 min-h-11 w-full rounded-xl border border-blue-100 bg-white px-3 text-sm font-normal text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
          >
            <option value="">Belum diisi</option>
            {TEACHER_CLASS_LEVELS.map((level) => (
              <option key={level} value={level}>{level}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="min-h-12 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={saving}
          className="min-h-12 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white shadow-sm hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60"
        >
          {saving ? 'Menyimpan...' : 'Simpan'}
        </button>
      </div>
    </form>
  );
}

function AccountFormField({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  required = false,
  readOnly = false,
  maxLength,
  inputMode,
  autoCapitalize,
  description,
}: {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
  readOnly?: boolean;
  maxLength?: number;
  inputMode?: 'numeric' | 'text';
  autoCapitalize?: string;
  description?: string;
}) {
  return (
    <label className="block min-w-0 text-xs font-semibold text-slate-700">
      {label}
      <input
        type={type}
        value={value}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
        placeholder={placeholder}
        required={required}
        readOnly={readOnly}
        maxLength={maxLength}
        inputMode={inputMode}
        autoCapitalize={autoCapitalize}
        className={`mt-1.5 min-h-11 w-full rounded-xl border px-3 text-sm font-normal text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 ${
          readOnly ? 'border-slate-200 bg-slate-50' : 'border-blue-100 bg-white'
        }`}
      />
      {description && <span className="mt-1 block text-[11px] font-normal text-slate-500">{description}</span>}
    </label>
  );
}

function normalizePhoneNumber(value: string) {
  const trimmed = value.trim();
  if (trimmed && !/^[+\d\s().-]+$/.test(trimmed)) return null;
  const digits = value.replace(/\D/g, '');
  if (!digits) return trimmed ? null : '';
  const normalized = trimmed.startsWith('+')
    ? `+${digits}`
    : digits.startsWith('00')
      ? `+${digits.slice(2)}`
    : digits.startsWith('0')
      ? `+62${digits.slice(1)}`
      : digits.startsWith('62')
        ? `+${digits}`
        : `+${digits}`;
  const normalizedDigits = normalized.slice(1);
  return normalizedDigits.length >= 8 && normalizedDigits.length <= 15 ? normalized : null;
}

function AccountInformationGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-2.5 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{title}</h2>
      <div className="grid gap-2 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function AccountInformationField({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="min-w-0 rounded-xl border border-blue-100 bg-white px-3.5 py-3 shadow-sm">
      <p className="text-[11px] font-semibold text-slate-500">{label}</p>
      <p className="mt-1 break-words text-sm font-semibold text-slate-900">{displayField(value)}</p>
    </div>
  );
}

function TeacherAccountSettings({ user }: { user: User | null }) {
  const {
    requestEmailChange,
    sendVerificationEmail,
    refreshTeacherAuthUser,
  } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [sendingReset, setSendingReset] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [changingEmail, setChangingEmail] = useState(false);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [refreshingAuth, setRefreshingAuth] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  const sendPasswordReset = async () => {
    const email = user?.email?.trim();
    if (!email) {
      showSnackbar('Email akun belum tersedia untuk mengirim tautan reset.', 'error');
      return;
    }

    setSendingReset(true);
    try {
      await firebaseResetPassword(email);
      showSnackbar('Tautan reset password telah dikirim ke email akun.', 'success');
    } catch {
      showSnackbar('Tautan reset password gagal dikirim. Silakan coba lagi.', 'error');
    } finally {
      setSendingReset(false);
    }
  };

  const submitEmailChange = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = newEmail.trim().toLowerCase();
    if (!email || email === user?.email?.trim().toLowerCase()) {
      showSnackbar('Masukkan alamat email baru yang berbeda dari email saat ini.', 'error');
      return;
    }

    setChangingEmail(true);
    try {
      await requestEmailChange(email, currentPassword || undefined);
      setPendingEmail(email);
      setNewEmail('');
      setCurrentPassword('');
      showSnackbar(`Tautan verifikasi perubahan email dikirim ke ${email}.`, 'success');
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === 'auth/current-password-required' || code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        showSnackbar('Masukkan password akun saat ini untuk mengonfirmasi perubahan email.', 'error');
      } else {
        console.error('Failed to request teacher email change:', error);
        showSnackbar('Permintaan perubahan email gagal. Periksa alamat email dan coba lagi.', 'error');
      }
    } finally {
      setChangingEmail(false);
    }
  };

  const resendVerification = async () => {
    setSendingVerification(true);
    try {
      await sendVerificationEmail();
      showSnackbar(`Email verifikasi dikirim ke ${user?.email ?? 'akun Anda'}.`, 'success');
    } catch (error) {
      console.error('Failed to resend teacher email verification:', error);
      showSnackbar('Email verifikasi gagal dikirim. Coba lagi nanti.', 'error');
    } finally {
      setSendingVerification(false);
    }
  };

  const refreshAuthStatus = async () => {
    setRefreshingAuth(true);
    try {
      await refreshTeacherAuthUser();
      showSnackbar('Status akun diperbarui dari Firebase Authentication.', 'success');
    } catch (error) {
      console.error('Failed to refresh teacher auth status:', error);
      showSnackbar('Status akun gagal diperbarui. Periksa koneksi lalu coba lagi.', 'error');
    } finally {
      setRefreshingAuth(false);
    }
  };

  return (
    <div className="space-y-5 px-4 pb-5 pt-4 sm:space-y-6 sm:px-6 sm:pb-6 sm:pt-5">
      <AccountSettingsGroup title="Akun">
        <TeacherUsernameEditor user={user} />
        <AccountSettingValue title="Email" description="Kelola alamat email melalui verifikasi Firebase" value={user?.email} />
        <AccountSettingValue title="Nomor HP" description="Kelola nomor HP di Profil Saya" value={user?.phoneNumber} />
        <form onSubmit={submitEmailChange} className="space-y-3 rounded-xl border border-blue-100 bg-white p-3.5 shadow-sm sm:p-4">
          <div>
            <label htmlFor="teacher-new-email" className="text-xs font-semibold text-slate-700">Email Baru</label>
            <input
              id="teacher-new-email"
              type="email"
              autoComplete="email"
              required
              value={newEmail}
              onChange={(event) => setNewEmail(event.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-blue-100 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <div>
            <label htmlFor="teacher-current-password" className="text-xs font-semibold text-slate-700">
              Password Saat Ini <span className="font-normal text-slate-500">(jika autentikasi ulang diminta)</span>
            </label>
            <input
              id="teacher-current-password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-blue-100 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <button
            type="submit"
            disabled={changingEmail || !user?.email}
            className="min-h-11 w-full rounded-xl bg-blue-700 px-4 text-sm font-bold text-white hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60"
          >
            {changingEmail ? 'Mengirim permintaan...' : 'Kirim Verifikasi Perubahan Email'}
          </button>
          {pendingEmail && (
            <p className="text-xs leading-relaxed text-blue-800">
              Email baru {pendingEmail} menunggu verifikasi. Email akun akan berubah setelah tautan dikonfirmasi.
            </p>
          )}
        </form>
      </AccountSettingsGroup>

      <AccountSettingsGroup title="Keamanan">
        <button
          type="button"
          onClick={() => void sendPasswordReset()}
          disabled={sendingReset || !user?.email}
          className="flex min-h-[72px] w-full items-center justify-between gap-3 rounded-xl border border-blue-100 bg-white px-3.5 py-3 text-left shadow-sm transition hover:bg-blue-50/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60 sm:px-4"
        >
          <span className="min-w-0">
            <span className="block text-sm font-bold text-slate-900">Ganti Password</span>
            <span className="mt-0.5 block text-xs text-slate-500">
              {sendingReset ? 'Mengirim tautan reset...' : `Kirim tautan reset ke ${user?.email ?? 'email akun'}`}
            </span>
          </span>
          <span className="flex-shrink-0 rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-800">
            {sendingReset ? 'Memproses' : 'Kirim tautan'}
          </span>
        </button>

        <div className="rounded-xl border border-blue-100 bg-white px-3.5 py-3 shadow-sm sm:px-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-slate-900">Verifikasi Email</p>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
              !user
                ? 'bg-slate-100 text-slate-700'
                : user.emailVerified
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'bg-orange-50 text-orange-800'
            }`}>
              {!user ? 'Status tidak tersedia' : user.emailVerified ? 'Terverifikasi' : 'Belum terverifikasi'}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            {!user
              ? 'Status verifikasi email tidak dapat dimuat.'
              : user.emailVerified
                ? 'Alamat email akun telah terverifikasi.'
                : 'Status ditampilkan dari Firebase Auth. Anda dapat meminta pengiriman ulang tautan verifikasi.'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {!user?.emailVerified && user && (
              <button
                type="button"
                onClick={() => void resendVerification()}
                disabled={sendingVerification}
                className="min-h-10 rounded-lg bg-blue-50 px-3 text-xs font-bold text-blue-800 hover:bg-blue-100 disabled:opacity-60"
              >
                {sendingVerification ? 'Mengirim...' : 'Kirim Ulang Verifikasi'}
              </button>
            )}
            <button
              type="button"
              onClick={() => void refreshAuthStatus()}
              disabled={refreshingAuth}
              className="min-h-10 rounded-lg border border-blue-100 bg-white px-3 text-xs font-bold text-blue-800 hover:bg-blue-50 disabled:opacity-60"
            >
              {refreshingAuth ? 'Memperbarui...' : 'Perbarui Status'}
            </button>
          </div>
        </div>

        <AccountSettingValue
          title="Verifikasi Nomor HP"
          description="Tidak terverifikasi; autentikasi nomor HP belum tersedia."
          value={user?.phoneNumber}
        />
      </AccountSettingsGroup>
    </div>
  );
}

function TeacherUsernameEditor({ user }: { user: User | null }) {
  const { updateTeacherAccountProfile } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [editing, setEditing] = useState(false);
  const [username, setUsername] = useState(user?.username ?? '');
  const [saving, setSaving] = useState(false);

  const saveUsername = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) return;
    const normalizedUsername = username.trim().toLowerCase();
    if (!/^[a-z0-9](?:[a-z0-9._-]{1,22}[a-z0-9])$/.test(normalizedUsername)) {
      showSnackbar('Username harus 3–24 karakter dan hanya memakai huruf, angka, titik, garis bawah, atau tanda hubung.', 'error');
      return;
    }

    setSaving(true);
    try {
      await updateTeacherAccountProfile({ username: normalizedUsername });
      setUsername(normalizedUsername);
      setEditing(false);
      showSnackbar('Username berhasil diperbarui.', 'success');
    } catch (error) {
      console.error('Failed to update teacher username:', error);
      showSnackbar(
        error instanceof Error && error.message === 'username-already-taken'
          ? 'Username sudah digunakan. Pilih username lain.'
          : 'Username gagal diperbarui. Coba lagi.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <div className="flex min-h-[72px] items-center justify-between gap-3 rounded-xl border border-blue-100 bg-white px-3.5 py-3 shadow-sm sm:px-4">
        <span className="min-w-0">
          <span className="block text-sm font-bold text-slate-900">Username</span>
          <span className="mt-0.5 block text-xs text-slate-500">Kelola username akun</span>
        </span>
        <span className="max-w-[45%] break-words text-right text-xs font-semibold text-slate-700">
          {displayField(user?.username)}
        </span>
        <button
          type="button"
          onClick={() => {
            setUsername(user?.username ?? '');
            setEditing(true);
          }}
          className="flex-shrink-0 rounded-lg bg-blue-50 px-2.5 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100"
        >
          Ubah
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={saveUsername} className="space-y-3 rounded-xl border border-blue-100 bg-white p-3.5 shadow-sm sm:p-4">
      <label htmlFor="teacher-settings-username" className="block text-xs font-semibold text-slate-700">
        Username
        <input
          id="teacher-settings-username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          autoCapitalize="none"
          maxLength={24}
          required
          className="mt-1.5 min-h-11 w-full rounded-xl border border-blue-100 bg-white px-3 text-sm font-normal text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setEditing(false)}
          disabled={saving}
          className="min-h-10 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 disabled:opacity-60"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={saving}
          className="min-h-10 rounded-lg bg-blue-700 text-xs font-bold text-white disabled:opacity-60"
        >
          {saving ? 'Menyimpan...' : 'Simpan Username'}
        </button>
      </div>
    </form>
  );
}

function AccountSettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-2.5 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{title}</h2>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function AccountSettingValue({
  title,
  description,
  value,
}: {
  title: string;
  description: string;
  value: string | null | undefined;
}) {
  return (
    <div className="flex min-h-[72px] min-w-0 items-center justify-between gap-3 rounded-xl border border-blue-100 bg-white px-3.5 py-3 shadow-sm sm:px-4">
      <span className="min-w-0">
        <span className="block text-sm font-bold text-slate-900">{title}</span>
        <span className="mt-0.5 block text-xs text-slate-500">{description}</span>
      </span>
      <span className="max-w-[45%] break-words text-right text-xs font-semibold text-slate-700">
        {displayField(value)}
      </span>
    </div>
  );
}

function TeacherHelpCenter() {
  return (
    <div className="space-y-5 px-4 pb-5 pt-4 sm:space-y-6 sm:px-6 sm:pb-6 sm:pt-5">
      <HelpGroup title="Mulai Menggunakan">
        <HelpCenterItem
          icon={<DashboardGuideIcon />}
          title="Panduan Dashboard Guru"
          description="Ringkasan dan navigasi dashboard"
        />
      </HelpGroup>
      <HelpGroup title="Pembelajaran">
        <HelpCenterItem
          icon={<StudentsGuideIcon />}
          title="Panduan Siswa"
          description="Mengelola daftar dan progres siswa"
        />
        <HelpCenterItem
          icon={<ModulesGuideIcon />}
          title="Panduan Modul Pembelajaran"
          description="Memahami modul dan progres kelas"
        />
        <HelpCenterItem
          icon={<AnalyticsGuideIcon />}
          title="Panduan Analitik AI"
          description="Memahami wawasan belajar kelas"
        />
      </HelpGroup>
      <HelpGroup title="Bantuan">
        <HelpCenterItem
          icon={<HelpIcon />}
          title="FAQ"
          description="Jawaban untuk pertanyaan umum"
        />
        <HelpCenterItem
          icon={<ContactIcon />}
          title="Hubungi Admin/Bantuan"
          description="Informasi kontak bantuan belum tersedia"
        />
      </HelpGroup>
    </div>
  );
}

function HelpGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-2.5 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{title}</h2>
      <div className="overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-sm">
        {children}
      </div>
    </section>
  );
}

function HelpCenterItem({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex min-h-[70px] items-center gap-3 border-b border-slate-100 px-3.5 py-3 last:border-b-0 sm:px-4">
      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-slate-900">{title}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">{description}</span>
      </span>
      <span className="flex-shrink-0 rounded-full bg-slate-100 px-2 py-1 text-[9px] font-semibold text-slate-500 sm:text-[10px]">
        Belum tersedia
      </span>
    </div>
  );
}

function displayField(value: string | null | undefined) {
  return value?.trim() || 'Belum diisi';
}

function formatTeacherIds(nip: string | undefined, nuptk: string | undefined) {
  return [nip, nuptk].filter((value): value is string => Boolean(value?.trim())).join(' / ');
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

function DashboardGuideIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M8 9h8M8 13h5M8 17h3" />
    </svg>
  );
}

function StudentsGuideIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 20v-1.5A5.5 5.5 0 0 1 9 13h1a5.5 5.5 0 0 1 5.5 5.5V20M16 5.5a3 3 0 0 1 0 5.8m2 2.2a4.5 4.5 0 0 1 2.5 4V20" />
    </svg>
  );
}

function ModulesGuideIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 7v14m0-14C10.5 5.7 8.5 5 5 5H3v13h3c2.5 0 4.5.7 6 2m0-13c1.5-1.3 3.5-2 7-2h2v13h-3c-2.5 0-4.5.7-6 2" />
    </svg>
  );
}

function AnalyticsGuideIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 3v18h18M7 14l4-4 4 3 6-7" />
    </svg>
  );
}

function ContactIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 5h16v12H8l-4 4V5Z" />
      <path d="M8 9h8m-8 4h5" />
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
