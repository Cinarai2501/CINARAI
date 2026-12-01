'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';
import Link from 'next/link';
import type { User } from '@/types/auth';
import { Card } from './ui';
import { TeacherScreenHeader } from './GuruHeader';

interface Props {
  user: User | null;
  onBack: () => void;
  onLogout: () => void;
}

export function TeacherAccountScreen({ user, onBack, onLogout }: Props) {
  const displayName = user?.displayName?.trim() || 'Nama belum tersedia';
  const roleLabel = user?.role === 'teacher' ? 'Guru' : user?.role ?? 'Role belum tersedia';

  return (
    <section aria-labelledby="teacher-account-title" className="mx-auto w-full max-w-4xl">
      <Card className="overflow-hidden rounded-[26px] border-blue-100/80 shadow-[0_12px_30px_rgba(30,64,175,0.12)] sm:rounded-[30px]">
        <TeacherScreenHeader onBack={onBack}>
          <span className="mr-3 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-white/15 text-sky-100 ring-1 ring-white/20">
            <AccountHeaderIcon />
          </span>
          <h1 id="teacher-account-title" className="min-w-0 truncate text-xl font-black text-white sm:text-2xl">
            Akun Guru
          </h1>
        </TeacherScreenHeader>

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
              description="Pengelolaan profil guru belum tersedia"
              unavailable
            />
            <AccountMenuItem
              icon={<SettingsIcon />}
              title="Pengaturan"
              description="Pengaturan akun guru belum tersedia"
              unavailable
            />
            <AccountMenuItem
              icon={<HelpIcon />}
              title="Pusat Bantuan"
              description="Pusat bantuan untuk guru belum tersedia"
              unavailable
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
      </Card>
    </section>
  );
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
  icon,
  title,
  description,
  unavailable = false,
  isLast = false,
}: {
  href?: string;
  icon: ReactNode;
  title: string;
  description: string;
  unavailable?: boolean;
  isLast?: boolean;
}) {
  const content = (
    <>
      <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full ${
        unavailable ? 'bg-slate-100 text-slate-500' : 'bg-violet-50 text-violet-700'
      }`}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[15px] font-bold ${unavailable ? 'text-slate-600' : 'text-slate-900'}`}>
          {title}
        </span>
        <span className="mt-0.5 block truncate text-xs text-slate-500 sm:text-[13px]">{description}</span>
      </span>
      {unavailable ? (
        <span className="flex-shrink-0 rounded-full bg-slate-100 px-2 py-1 text-[9px] font-semibold text-slate-500 sm:text-[10px]">
          Belum tersedia
        </span>
      ) : (
        <ChevronRightIcon />
      )}
    </>
  );
  const className = `flex min-h-[74px] w-full items-center gap-3 px-3.5 py-3 sm:px-4 ${
    !isLast ? 'border-b border-slate-100' : ''
  } ${href ? 'transition hover:bg-blue-50/60 focus-visible:bg-blue-50/60 focus-visible:outline-none' : ''}`;

  if (href) {
    return (
      <Link href={href} className={className}>
        {content}
      </Link>
    );
  }

  return <div aria-disabled="true" className={className}>{content}</div>;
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
