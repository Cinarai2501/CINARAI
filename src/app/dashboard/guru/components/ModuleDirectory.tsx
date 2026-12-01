'use client';

import { useState } from 'react';
import { Card, ProgressBar, Skeleton } from './ui';
import { TeacherScreenHeader } from './GuruHeader';
import { ComicCover } from './ComicCover';
import type { ComicDocument } from '@/types/firestore';
import type { DashboardSummary, StudentRow } from '../types';
import type { FirestoreOperationFailure } from '../services/firestoreDiagnostics';
import { FirestoreOperationErrors } from './FirestoreOperationErrors';

type ModuleFilter = 'all' | 'inProgress' | 'completed' | 'notStarted';
type ModuleStatus = Exclude<ModuleFilter, 'all'>;

interface ModuleMetrics {
  comic: ComicDocument;
  started: number;
  completed: number;
  notStarted: number;
  averageProgress: number | null;
  status: ModuleStatus | null;
}

interface Props {
  comics: ComicDocument[];
  rows: StudentRow[];
  summary: DashboardSummary;
  loading: boolean;
  progressUnavailable: boolean;
  errors: FirestoreOperationFailure[];
  onRetry: () => void;
  onBack: () => void;
}

export function ModuleDirectory({
  comics,
  rows,
  summary,
  loading,
  progressUnavailable,
  errors,
  onRetry,
  onBack,
}: Props) {
  const [filter, setFilter] = useState<ModuleFilter>('all');
  const moduleDataUnavailable = errors.some((failure) => failure.operation === 'subscribeComics');
  const progressDataUnavailable = progressUnavailable || rows.length === 0;
  const metrics: ModuleMetrics[] = comics.map((comic) => {
    const progressByStudent = rows.map((student) =>
      student.progressList.find((progress) => progress.comicId === comic.comicId)
    );
    const started = progressByStudent.filter((progress) =>
      Boolean(progress && (
        progress.status !== 'not_started'
        || progress.percentage > 0
      ))
    ).length;
    const completed = progressByStudent.filter((progress) =>
      Boolean(progress && (
        progress.status === 'completed'
        || progress.percentage >= 100
      ))
    ).length;
    const averageProgress = rows.length > 0
      ? Math.round(progressByStudent.reduce((sum, progress) => sum + (progress?.percentage ?? 0), 0) / rows.length)
      : null;
    const status = progressDataUnavailable
      ? null
      : completed === rows.length
        ? 'completed'
        : started > 0
          ? 'inProgress'
          : 'notStarted';

    return {
      comic,
      started,
      completed,
      notStarted: rows.length - started,
      averageProgress,
      status,
    };
  });
  const filteredMetrics = metrics.filter(({ status }) =>
    filter === 'all' || progressDataUnavailable || status === filter
  );
  const progressMetrics = {
    inProgress: metrics.filter(({ status }) => status === 'inProgress').length,
    completed: metrics.filter(({ status }) => status === 'completed').length,
    notStarted: metrics.filter(({ status }) => status === 'notStarted').length,
  };
  const summaryUnavailable = loading || moduleDataUnavailable;
  const progressSummaryUnavailable = progressDataUnavailable || loading || moduleDataUnavailable;
  const mostActiveModule = metrics
    .filter(({ started }) => started > 0)
    .sort((left, right) => right.started - left.started)[0];
  const lowestProgressModule = metrics
    .filter(({ averageProgress }) => averageProgress !== null)
    .sort((left, right) => (left.averageProgress ?? 0) - (right.averageProgress ?? 0))[0];

  return (
    <section aria-labelledby="module-directory-title" className="mx-auto w-full max-w-4xl">
      <Card className="overflow-hidden rounded-[26px] border-blue-100/80 shadow-[0_12px_30px_rgba(30,64,175,0.12)] sm:rounded-[30px]">
        <TeacherScreenHeader onBack={onBack} />

        <div className="px-4 pb-5 pt-4 sm:px-6 sm:pb-6 sm:pt-5">
          <div className="flex items-center gap-3">
            <span className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-blue-700 text-white shadow-[0_5px_12px_rgba(79,70,229,0.22)]">
              <BookIcon />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blue-700">Pembelajaran</p>
              <h1 id="module-directory-title" className="text-xl font-black leading-tight tracking-tight text-slate-900 sm:text-2xl">
                Modul Pembelajaran
              </h1>
              <p className="mt-1 text-[13px] leading-snug text-slate-600 sm:text-sm">
                Pantau progres kelas di setiap modul
              </p>
            </div>
          </div>

          <div className="mt-4">
            <FirestoreOperationErrors failures={errors} onRetry={onRetry} />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3" aria-label="Ringkasan modul">
            <ModuleSummary label="Total Modul" value={summaryUnavailable ? '—' : comics.length} tone="blue" />
            <ModuleSummary label="Sedang Berjalan" value={progressSummaryUnavailable ? '—' : progressMetrics.inProgress} tone="green" />
            <ModuleSummary label="Selesai" value={progressSummaryUnavailable ? '—' : progressMetrics.completed} tone="violet" />
            <ModuleSummary label="Belum Dimulai" value={progressSummaryUnavailable ? '—' : progressMetrics.notStarted} tone="orange" />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Filter modul">
            <ModuleFilterButton
              value="all"
              selected={filter === 'all'}
              label="Semua"
              count={summaryUnavailable ? '—' : String(comics.length)}
              onSelect={setFilter}
            />
            <ModuleFilterButton
              value="inProgress"
              selected={filter === 'inProgress'}
              label="Sedang Berjalan"
              count={progressSummaryUnavailable ? '—' : String(progressMetrics.inProgress)}
              disabled={progressSummaryUnavailable}
              onSelect={setFilter}
            />
            <ModuleFilterButton
              value="completed"
              selected={filter === 'completed'}
              label="Selesai"
              count={progressSummaryUnavailable ? '—' : String(progressMetrics.completed)}
              disabled={progressSummaryUnavailable}
              onSelect={setFilter}
            />
            <ModuleFilterButton
              value="notStarted"
              selected={filter === 'notStarted'}
              label="Belum Dimulai"
              count={progressSummaryUnavailable ? '—' : String(progressMetrics.notStarted)}
              disabled={progressSummaryUnavailable}
              onSelect={setFilter}
            />
          </div>
        </div>

        {loading ? (
          <ul className="grid grid-cols-1 gap-3 px-3 pb-4 md:grid-cols-2 sm:px-5 sm:pb-5">
            {Array.from({ length: 4 }).map((_, index) => (
              <li key={index} className="rounded-2xl border border-blue-100 bg-white p-3 shadow-sm sm:p-4">
                <Skeleton className="h-24 rounded-xl" />
                <Skeleton className="mt-3 h-4 w-3/4 rounded" />
                <Skeleton className="mt-3 h-2 w-full rounded" />
                <Skeleton className="mt-3 h-3 w-2/3 rounded" />
              </li>
            ))}
          </ul>
        ) : moduleDataUnavailable ? (
          <p className="px-5 pb-8 text-center text-sm text-slate-500">
            Data modul belum dapat dimuat.
          </p>
        ) : comics.length === 0 ? (
          <p className="px-5 pb-8 text-center text-sm text-slate-500">
            Belum ada data modul.
          </p>
        ) : filteredMetrics.length === 0 ? (
          <p className="px-5 pb-8 text-center text-sm text-slate-500">
            {comics.length === 0 ? 'Belum ada data modul.' : 'Tidak ada modul dalam kategori ini.'}
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 px-3 pb-4 md:grid-cols-2 sm:px-5 sm:pb-5">
            {filteredMetrics.map(({ comic, started, completed, notStarted, averageProgress }) => {
              const cover = comic.coverUrl || comic.thumbnailUrl;

              return (
                <li key={comic.comicId}>
                  <article className="flex h-full min-w-0 flex-col rounded-2xl border border-blue-100 bg-white p-3 shadow-[0_4px_12px_rgba(30,64,175,0.08)] sm:p-3.5">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="flex h-[82px] w-[64px] flex-shrink-0 items-center justify-center overflow-hidden rounded-xl border border-blue-100 bg-blue-50">
                        <ComicCover comicId={comic.comicId} src={cover ?? ''} alt={`Sampul ${comic.title}`} className="h-full w-full object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-blue-700">
                          MODUL {String(comic.order).padStart(2, '0')}
                        </p>
                        <h2 className="line-clamp-2 text-[15px] font-extrabold leading-snug text-slate-900 sm:text-base">
                          {comic.title}
                        </h2>
                        <span className={`mt-1.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          comic.availability === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-amber-50 text-amber-800'
                        }`}>
                          {comic.availability === 'ACTIVE' ? 'Tersedia' : 'Segera hadir'}
                        </span>
                        <p className="mt-1.5 text-lg font-black leading-none tabular-nums text-blue-700">
                          {progressDataUnavailable || averageProgress === null ? '—' : `${averageProgress}%`}
                        </p>
                      </div>
                    </div>

                    <ProgressBar
                      value={progressDataUnavailable || averageProgress === null ? 0 : averageProgress}
                      className="mt-3 h-2 rounded-full bg-blue-100 [&>div]:h-2 [&>div]:rounded-full [&>div]:bg-gradient-to-r [&>div]:from-sky-400 [&>div]:to-blue-700"
                    />

                    <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center text-[10px] font-medium leading-tight text-slate-600 sm:text-[11px]">
                      <span className="rounded-lg bg-blue-50 px-1 py-1.5">
                        <span className="block font-bold text-blue-800">{progressDataUnavailable ? '—' : started}</span>
                        Mulai
                      </span>
                      <span className="rounded-lg bg-emerald-50 px-1 py-1.5">
                        <span className="block font-bold text-emerald-800">{progressDataUnavailable ? '—' : completed}</span>
                        Tuntas
                      </span>
                      <span className="rounded-lg bg-amber-50 px-1 py-1.5">
                        <span className="block font-bold text-amber-800">{progressDataUnavailable ? '—' : notStarted}</span>
                        Belum
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-blue-50 pt-2.5 text-xs font-bold text-blue-800">
                      <span>Ringkasan Kelas</span>
                      <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-50">
                        <ChevronRightIcon />
                      </span>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        )}

        <section aria-labelledby="module-learning-summary-title" className="border-t border-blue-50 px-4 py-4 sm:px-5 sm:py-5">
          <div className="mb-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-blue-700">Ringkasan</p>
            <h2 id="module-learning-summary-title" className="mt-0.5 text-base font-black text-slate-900">
              Progress Pembelajaran Kelas
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <LearningProgressMetric
              label="Rata-rata progress"
              value={progressSummaryUnavailable || summary.progressDocuments === 0 ? '—' : `${summary.averageProgress}%`}
              tone="blue"
            />
            <LearningProgressMetric
              label="Total modul"
              value={summaryUnavailable ? '—' : String(comics.length)}
              tone="violet"
            />
            <LearningProgressMetric
              label="Modul paling aktif"
              value={progressSummaryUnavailable || summary.progressDocuments === 0 || !mostActiveModule
                ? '—'
                : `Modul ${String(mostActiveModule.comic.order).padStart(2, '0')}`}
              detail={progressSummaryUnavailable || summary.progressDocuments === 0 || !mostActiveModule
                ? undefined
                : mostActiveModule.comic.title}
              tone="green"
            />
            <LearningProgressMetric
              label="Progress terendah"
              value={progressSummaryUnavailable || summary.progressDocuments === 0 || !lowestProgressModule
                ? '—'
                : `${lowestProgressModule.averageProgress}%`}
              detail={progressSummaryUnavailable || summary.progressDocuments === 0 || !lowestProgressModule
                ? undefined
                : lowestProgressModule.comic.title}
              tone="orange"
            />
          </div>
        </section>
      </Card>
    </section>
  );
}

function ChevronRightIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-6 w-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 7v14m0-14C10.5 5.7 8.5 5 5 5H3v13h3c2.5 0 4.5.7 6 2m0-13c1.5-1.3 3.5-2 7-2h2v13h-3c-2.5 0-4.5.7-6 2" />
    </svg>
  );
}

function ModuleSummary({
  label,
  value,
  tone,
}: {
  label: string;
  value: number | string;
  tone: 'blue' | 'green' | 'violet' | 'orange';
}) {
  const tones = {
    blue: 'border-blue-100 bg-blue-50',
    green: 'border-emerald-100 bg-emerald-50',
    violet: 'border-violet-100 bg-violet-50',
    orange: 'border-orange-100 bg-orange-50',
  };

  return (
    <div className={`min-w-0 rounded-2xl border px-3 py-2.5 ${tones[tone]}`}>
      <p className="text-[22px] font-black leading-none tabular-nums text-slate-900">{value}</p>
      <p className="mt-1 text-[11px] font-semibold leading-tight text-slate-600 sm:text-xs">{label}</p>
    </div>
  );
}

function LearningProgressMetric({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: string;
  detail?: string;
  tone: 'blue' | 'green' | 'violet' | 'orange';
}) {
  const tones = {
    blue: 'bg-blue-50 text-blue-800',
    green: 'bg-emerald-50 text-emerald-800',
    violet: 'bg-violet-50 text-violet-800',
    orange: 'bg-orange-50 text-orange-800',
  };

  return (
    <div className={`min-w-0 rounded-xl px-2.5 py-2.5 ${tones[tone]}`}>
      <p className="text-[10px] font-semibold leading-tight text-slate-600">{label}</p>
      <p className="mt-1 text-[15px] font-black leading-tight tabular-nums">{value}</p>
      {detail && <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-slate-600">{detail}</p>}
    </div>
  );
}

function ModuleFilterButton({
  value,
  selected,
  label,
  count,
  disabled = false,
  onSelect,
}: {
  value: ModuleFilter;
  selected: boolean;
  label: string;
  count: string;
  disabled?: boolean;
  onSelect: (value: ModuleFilter) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(value)}
      disabled={disabled}
      aria-pressed={selected}
      className={`inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50 sm:px-3 sm:text-[13px] ${
        selected
          ? 'bg-gradient-to-r from-blue-700 to-blue-500 text-white shadow-[0_3px_8px_rgba(37,99,235,0.2)]'
          : 'border border-slate-200 bg-slate-100 text-slate-700 hover:bg-blue-50'
      }`}
    >
      <span className="truncate">{label}</span>
      <span className={selected ? 'flex-shrink-0 text-blue-100' : 'flex-shrink-0 text-slate-500'}>{count}</span>
    </button>
  );
}
