'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import { Card, ProgressBar, Skeleton } from './ui';
import type { DashboardSummary, StudentRow } from '../types';
import { FirestoreOperationErrors } from './FirestoreOperationErrors';
import type { FirestoreOperationFailure } from '../services/firestoreDiagnostics';

const ATTENTION_PROGRESS_THRESHOLD = 40;

interface Props {
  summary: DashboardSummary;
  rows: StudentRow[];
  loading: boolean;
  dataUnavailable: boolean;
  progressUnavailable: boolean;
  errors: FirestoreOperationFailure[];
  onRetry: () => void;
  onViewAiRecommendations: () => void;
}

export function DashboardOverview({
  summary,
  rows,
  loading,
  dataUnavailable,
  progressUnavailable,
  errors,
  onRetry,
  onViewAiRecommendations,
}: Props) {
  const attentionStudents = [...rows]
    .filter((student) => student.averageProgress < ATTENTION_PROGRESS_THRESHOLD)
    .sort((left, right) => left.averageProgress - right.averageProgress);
  const dashboardErrors = errors.filter((failure) =>
    failure.operation === 'subscribeStudents'
    || failure.operation === 'subscribeComics'
    || failure.operation === 'subscribeStudentProgress'
  );

  if (loading) {
    return (
      <div className="-mt-7 w-full min-w-0 space-y-4">
        <Card className="rounded-[26px] border-white/80 p-2.5 shadow-[0_12px_30px_rgba(30,64,175,0.1)] sm:p-3">
          <div className="grid grid-cols-4 gap-1.5 sm:gap-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="flex min-h-[84px] flex-col items-center justify-center gap-1 rounded-[18px] bg-blue-50/80 p-1.5 sm:min-h-[128px] sm:gap-2 sm:p-3">
                <Skeleton className="h-8 w-8 rounded-full sm:h-10 sm:w-10" />
                <Skeleton className="h-6 w-10 rounded sm:h-7 sm:w-14" />
                <Skeleton className="h-3 w-12 rounded sm:w-20" />
                <Skeleton className="h-4 w-12 rounded-full sm:w-16" />
              </div>
            ))}
          </div>
        </Card>
        <div className="grid min-w-0 grid-cols-2 items-start gap-3 sm:gap-4">
          <Skeleton className="h-40 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="-mt-7 w-full min-w-0 space-y-4">
      {dashboardErrors.length > 0 && (
        <FirestoreOperationErrors failures={dashboardErrors} onRetry={onRetry} />
      )}

      <section aria-label="Statistik kelas" className="w-full min-w-0">
        <Card className="rounded-[24px] border-white/90 p-2 shadow-[0_10px_26px_rgba(30,64,175,0.12)] sm:rounded-[28px] sm:p-3">
          <div className="grid grid-cols-4 gap-1.5 sm:gap-3">
            <KpiCard
              label="Siswa"
              value={dataUnavailable ? '—' : String(summary.totalStudents)}
              detail={dataUnavailable ? 'Data belum tersedia' : 'Siswa terdata'}
              icon={<PeopleIcon />}
              tone="blue"
            />
            <KpiCard
              label="Aktif Belajar"
              value={dataUnavailable || !summary.progressDocuments ? '—' : String(summary.activeStudents)}
              detail={dataUnavailable || !summary.progressDocuments ? 'Data belum tersedia' : 'Progres aktif'}
              icon={<ProgressIcon />}
              tone="green"
            />
            <KpiCard
              label="Tuntas"
              value={dataUnavailable || !summary.progressDocuments ? '—' : String(summary.studentsCompleted)}
              detail={dataUnavailable || !summary.progressDocuments ? 'Data belum tersedia' : 'Progres selesai'}
              icon={<CheckIcon />}
              tone="purple"
            />
            <KpiCard
              label="Perlu Perhatian"
              value={progressUnavailable ? '—' : String(attentionStudents.length)}
              detail={progressUnavailable ? 'Data belum tersedia' : 'Ambang di bawah 40%'}
              icon={<AttentionIcon />}
              tone="attention"
            />
          </div>
        </Card>
      </section>

      <div className="grid w-full min-w-0 grid-cols-[repeat(2,minmax(0,1fr))] items-start gap-3 sm:gap-4">
        <ClassProgressCard summary={summary} unavailable={progressUnavailable} />
        <ClassInsightCard
          summary={summary}
          rows={rows}
          unavailable={progressUnavailable}
          onViewRecommendations={onViewAiRecommendations}
        />
      </div>
    </div>
  );
}

function ClassProgressCard({
  summary,
  unavailable,
}: {
  summary: DashboardSummary;
  unavailable: boolean;
}) {
  const hasProgress = summary.progressDocuments > 0;
  const value = unavailable || !hasProgress ? null : summary.averageProgress;

  return (
    <Card className="flex h-auto w-full min-w-0 self-start flex-col gap-3 overflow-hidden rounded-[20px] border-blue-100/90 p-3 shadow-[0_8px_22px_rgba(30,64,175,0.1)] sm:rounded-[24px] sm:p-5">
      <header className="grid grid-cols-[32px_minmax(0,1fr)] items-center gap-2 sm:grid-cols-[48px_minmax(0,1fr)] sm:gap-3">
        <ClassProgressIcon />
        <div className="min-w-0">
          <h2 className="text-base font-black leading-tight text-slate-900 sm:text-lg">Progress Kelas</h2>
          <p className="mt-1 text-xs leading-snug text-slate-500 sm:text-sm">
            Rata-rata penyelesaian modul
          </p>
        </div>
      </header>
      <div className="space-y-2">
        <p className="text-right text-[28px] font-black leading-none tracking-tight text-blue-800 tabular-nums sm:text-4xl">
          {value === null ? '—' : `${value}%`}
        </p>
        <ProgressBar
          value={value ?? 0}
          className="h-3 w-full rounded-full bg-blue-100/80 [&>div]:h-3 [&>div]:rounded-full [&>div]:bg-gradient-to-r [&>div]:from-cyan-400 [&>div]:to-blue-700 sm:h-3.5 sm:[&>div]:h-3.5"
        />
      </div>
      <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
        {unavailable
          ? 'Data progres belum dapat dimuat.'
          : hasProgress
            ? `${summary.totalCompleted} dari ${summary.totalStudents * summary.totalComics} penyelesaian modul`
            : 'Belum ada data progres modul.'}
      </p>
    </Card>
  );
}

function ClassInsightCard({
  summary,
  rows,
  unavailable,
  onViewRecommendations,
}: {
  summary: DashboardSummary;
  rows: StudentRow[];
  unavailable: boolean;
  onViewRecommendations: () => void;
}) {
  const studentsBelowThreshold = rows.filter(
    (student) => student.averageProgress < ATTENTION_PROGRESS_THRESHOLD
  ).length;

  return (
    <Card className="relative isolate flex h-auto w-full min-w-0 self-start flex-col gap-3 overflow-hidden rounded-[20px] border-violet-100 bg-gradient-to-br from-violet-50 via-white to-purple-50 p-3 shadow-[0_8px_22px_rgba(109,40,217,0.1)] sm:rounded-[24px] sm:p-5">
      <Image
        src="/assets/dashboard/guru/cinarai-ai-mascot.webp"
        alt="Maskot AI CINARAI"
        width={144}
        height={144}
        className="absolute right-0 top-0 z-0 h-[68px] w-[68px] object-contain sm:right-2 sm:top-2 sm:h-28 sm:w-28"
      />
      <header className="relative z-10 min-h-0 pt-[72px] sm:min-h-[112px] sm:pt-0 sm:pr-28">
        <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-violet-700 sm:text-[11px] sm:tracking-[0.14em]">
          ANALISIS PEMBELAJARAN
        </p>
        <h2 className="mt-1 flex min-w-0 items-center gap-1 text-base font-black leading-tight text-slate-900 sm:gap-2 sm:text-lg">
          <span className="flex-shrink-0 text-amber-500 [&_svg]:h-4 [&_svg]:w-4 sm:[&_svg]:h-5 sm:[&_svg]:w-5">
            <SparklesIcon />
          </span>
          <span className="min-w-0">Insight AI Kelas</span>
        </h2>
      </header>
      <p className="relative z-10 text-xs leading-relaxed text-slate-700 sm:text-sm">
        {unavailable
          ? 'Data progres kelas belum tersedia untuk dirangkum.'
          : `Rata-rata progress ${summary.progressDocuments ? `${summary.averageProgress}%` : 'belum tersedia'}; ${studentsBelowThreshold} siswa berada di bawah ambang 40%.`}
      </p>
      <button
        type="button"
        onClick={onViewRecommendations}
        className="relative z-10 mt-auto inline-flex min-h-11 w-full items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-fuchsia-500 via-violet-600 to-blue-700 px-1 text-xs font-bold leading-tight text-white shadow-[0_5px_12px_rgba(109,40,217,0.22)] transition hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 [&_svg]:h-3 [&_svg]:w-3 sm:gap-2 sm:px-3 sm:text-sm sm:[&_svg]:h-4 sm:[&_svg]:w-4"
      >
        <span className="min-w-0 text-center leading-tight">Lihat Rekomendasi</span>
        <span className="flex-shrink-0"><ArrowRightIcon /></span>
      </button>
    </Card>
  );
}

function ClassProgressIcon() {
  return (
    <span className="flex h-8 w-8 flex-shrink-0 items-end justify-center gap-0.5 text-blue-600 sm:h-12 sm:w-12 sm:gap-1">
      <svg aria-hidden="true" viewBox="0 0 40 40" fill="currentColor" className="h-8 w-8 sm:h-11 sm:w-11">
        <rect x="4" y="23" width="8" height="13" rx="1.5" />
        <rect x="16" y="14" width="8" height="22" rx="1.5" />
        <rect x="28" y="4" width="8" height="32" rx="1.5" />
      </svg>
    </span>
  );
}

function KpiCard({
  label,
  value,
  detail,
  icon,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  icon: ReactNode;
  tone: 'blue' | 'green' | 'purple' | 'attention';
}) {
  const tones = {
    blue: {
      card: 'bg-blue-50',
      icon: 'bg-white/90 text-blue-700',
      detail: 'bg-blue-100/80 text-blue-800',
    },
    green: {
      card: 'bg-emerald-50',
      icon: 'bg-white/90 text-emerald-700',
      detail: 'bg-emerald-100/80 text-emerald-800',
    },
    purple: {
      card: 'bg-violet-50',
      icon: 'bg-white/90 text-violet-700',
      detail: 'bg-violet-100/80 text-violet-800',
    },
    attention: {
      card: 'bg-orange-50',
      icon: 'bg-white/90 text-orange-700',
      detail: 'bg-orange-100/80 text-orange-800',
    },
  };

  return (
    <div className={`flex min-h-[116px] min-w-0 flex-col items-center justify-center rounded-[16px] px-1 py-2 text-center sm:min-h-[136px] sm:rounded-[20px] sm:px-3 sm:py-3 ${tones[tone].card}`}>
      <span className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full shadow-sm [&_svg]:h-5 [&_svg]:w-5 sm:h-10 sm:w-10 sm:[&_svg]:h-6 sm:[&_svg]:w-6 ${tones[tone].icon}`}>
        {icon}
      </span>
      <span className="mt-1.5 block max-w-full truncate text-[26px] font-black leading-none tracking-tight text-slate-900 tabular-nums sm:mt-1.5 sm:text-3xl">
        {value}
      </span>
      <span className="mt-1 line-clamp-2 min-h-[24px] max-w-full text-[11px] font-bold leading-tight text-slate-800 sm:text-xs">
        {label}
      </span>
      <span className={`mt-1 block line-clamp-2 min-h-[20px] max-w-full rounded-full px-1 py-1 text-[9px] font-semibold leading-tight sm:mt-1.5 sm:min-h-[20px] sm:px-2 sm:text-[10px] ${tones[tone].detail}`}>
        {detail}
      </span>
    </div>
  );
}

function PeopleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-7.5a4 4 0 0 1 0 7.8m2 3.2a4 4 0 0 1 2 3.5V21" />
    </svg>
  );
}

function ProgressIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 3v18h18M7 14l4-4 4 3 6-7" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 2.5 2.5L16 9" />
    </svg>
  );
}

function AttentionIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.3 4.3 2.7 17.5A2 2 0 0 0 4.4 20.5h15.2a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4m0 3h.01" />
    </svg>
  );
}

function SparklesIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Zm7 12 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  );
}
