'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import { useAuth } from '@/hooks/useAuth';

interface Props {
  accountMenuOpen: boolean;
  onToggleAccount: () => void;
  onLogout: () => void;
}

export function GuruHeader({ accountMenuOpen, onToggleAccount, onLogout }: Props) {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-5xl px-3 pt-3 sm:px-6 sm:pt-5">
      <section
        aria-label="Dashboard Guru"
        className="relative isolate overflow-hidden rounded-[28px] border border-blue-100/70 bg-blue-900 shadow-[0_16px_38px_rgba(30,64,175,0.2)] sm:rounded-[32px]"
      >
        <div className="absolute inset-0 z-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/dashboard/guru/teacher-dashboard-hero.webp"
            alt=""
            className="h-full w-full object-cover object-[60%_center]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-blue-950/40 via-blue-950/15 to-blue-950/10" />
          <div className="absolute inset-0 bg-gradient-to-b from-blue-950/15 via-transparent to-blue-950/10" />
        </div>

        <header className="relative z-20 flex h-[56px] items-center justify-between gap-3 px-3 sm:h-[68px] sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <Image
              src="/images/logo/logo.png"
              alt="CINARAI"
              width={48}
              height={48}
              className="h-9 w-9 flex-shrink-0 rounded-xl bg-white/95 object-contain p-0.5 shadow-sm sm:h-10 sm:w-10"
              priority
            />
            <div className="min-w-0 text-white">
              <p className="text-base font-black tracking-[0.1em] sm:text-lg">CINARAI</p>
              <p className="truncate text-[10px] font-medium text-blue-50 sm:text-xs">Critical Numeracy with AR &amp; AI</p>
            </div>
          </div>

          <div id="teacher-account" className="relative flex flex-shrink-0 items-center gap-2 sm:gap-3">
            <span
              role="img"
              aria-label="Notifikasi"
              title="Notifikasi"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white ring-1 ring-white/25 sm:h-10 sm:w-10"
            >
              <BellIcon />
            </span>
            <div className="hidden text-right text-white sm:block">
              <p className="max-w-40 truncate text-sm font-semibold">
                {user?.displayName || 'Guru'}
              </p>
              <p className="text-xs text-blue-100">Guru</p>
            </div>
            <button
              type="button"
              onClick={onToggleAccount}
              aria-label="Buka menu akun"
              aria-haspopup="menu"
              aria-expanded={accountMenuOpen}
              className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-blue-100 text-sm font-bold text-blue-800 ring-2 ring-white/90 shadow-sm transition hover:ring-amber-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:h-11 sm:w-11"
            >
              {user?.photoURL ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.photoURL} alt="" className="h-full w-full object-cover" />
              ) : (
                user?.displayName?.trim().charAt(0).toUpperCase() || 'G'
              )}
            </button>
            {accountMenuOpen && (
              <div
                role="menu"
                aria-label="Menu akun"
                className="absolute right-0 top-full z-40 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-3 text-slate-900 shadow-xl"
              >
                <div className="border-b border-slate-100 px-2 pb-3">
                  <p className="truncate text-sm font-bold">{user?.displayName || 'Guru'}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">{user?.email || ''}</p>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={onLogout}
                  className="mt-2 flex min-h-11 w-full items-center rounded-xl px-2 text-left text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-600"
                >
                  Keluar dari akun
                </button>
              </div>
            )}
          </div>
        </header>

        <TeacherDashboardHero />
      </section>
    </div>
  );
}

export function TeacherScreenHeader({
  onBack,
  title,
  titleId,
  eyebrow,
  subtitle,
  icon,
  showBackButton = false,
}: {
  onBack: () => void;
  title: string;
  titleId: string;
  eyebrow?: string;
  subtitle?: string;
  icon?: ReactNode;
  showBackButton?: boolean;
}) {
  return (
    <div className="relative h-[152px] overflow-hidden bg-blue-900 sm:h-[176px]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/assets/dashboard/guru/teacher-dashboard-hero.webp"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover object-[72%_38%]"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-blue-950/75 via-blue-900/55 to-blue-950/30" />
      <div className="absolute inset-0 flex items-center px-3 py-3 sm:px-5 sm:py-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {showBackButton && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Kembali"
              className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-white/15 text-white ring-1 ring-white/30 transition hover:bg-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m15 18-6-6 6-6M9 12h12" />
              </svg>
            </button>
          )}
          {icon && (
            <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-white/15 text-white ring-1 ring-white/30 shadow-sm sm:h-11 sm:w-11">
              {icon}
            </span>
          )}
          <div className="min-w-0 flex-1">
            {eyebrow && (
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-blue-100 sm:text-[11px] sm:tracking-[0.14em]">
                {eyebrow}
              </p>
            )}
            <h1 id={titleId} className="text-lg font-black leading-tight tracking-tight text-white sm:text-2xl">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-0.5 text-xs leading-snug text-blue-50 sm:text-sm">
                {subtitle}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function TeacherDashboardHero() {
  return (
    <section
      aria-labelledby="teacher-dashboard-welcome"
      className="relative flex min-h-[164px] items-center px-4 pb-2 pt-1 sm:min-h-[205px] sm:px-8 sm:pb-6 sm:pt-2 lg:px-10"
    >
      <div className="relative z-20 max-w-[60%] text-white sm:max-w-[58%]">
        <p className="mb-2 inline-flex rounded-full border border-amber-100/80 bg-amber-300 px-3.5 py-1.5 text-xs font-extrabold tracking-[0.04em] text-blue-950 shadow-sm sm:mb-2.5 sm:text-xs">
          Dashboard Guru
        </p>
        <h1
          id="teacher-dashboard-welcome"
          className="text-[clamp(1.5rem,6.8vw,1.75rem)] font-black leading-[1.08] tracking-tight sm:text-3xl lg:text-4xl"
        >
          Selamat Datang,
          <br />
          Bu Guru!
        </h1>
        <p className="mt-2 max-w-[25rem] text-[13px] leading-relaxed text-blue-50 sm:mt-2.5 sm:text-sm">
          Pantau, analisis, dan dampingi
          <br />
          proses belajar siswa di CINARAI.
        </p>
      </div>

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/assets/dashboard/guru/teacher-dashboard-teacher.webp"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-1 z-10 h-[164px] max-w-[42%] object-contain object-bottom sm:right-6 sm:h-[198px] sm:max-w-[38%] lg:right-10 lg:h-[212px] lg:max-w-[36%]"
      />
    </section>
  );
}

function BellIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4" />
    </svg>
  );
}
