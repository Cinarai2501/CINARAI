'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';
import { Card, ProgressBar, Badge, Skeleton } from './ui';
import { TeacherScreenHeader } from './GuruHeader';
import type { StudentRow } from '../types';
import { FirestoreOperationErrors } from './FirestoreOperationErrors';
import type { FirestoreOperationFailure } from '../services/firestoreDiagnostics';

const ATTENTION_PROGRESS_THRESHOLD = 40;
type StudentCategory = 'all' | 'active' | 'attention' | 'notStarted';
type StudentView = 'hub' | StudentCategory;

interface Props {
  rows: StudentRow[];
  allRows: StudentRow[];
  loading: boolean;
  errors: FirestoreOperationFailure[];
  progressUnavailable: boolean;
  onRetry: () => void;
  search: string;
  onSearch: (value: string) => void;
  sortKey: 'name' | 'progress' | 'completed';
  sortDir: 'asc' | 'desc';
  onSort: (key: 'name' | 'progress' | 'completed') => void;
  onSelect: (uid: string) => void;
  onBack: () => void;
}

export function StudentDirectory({
  rows,
  allRows,
  loading,
  errors,
  progressUnavailable,
  onRetry,
  search,
  onSearch,
  sortKey,
  sortDir,
  onSort,
  onSelect,
  onBack,
}: Props) {
  const [view, setView] = useState<StudentView>('hub');
  const studentDataUnavailable = errors.some((failure) => failure.operation === 'subscribeStudents');
  const summaryUnavailable = loading || studentDataUnavailable;
  const progressSummaryUnavailable = summaryUnavailable || progressUnavailable;
  const activeCount = allRows.filter((student) =>
    student.progressList.some((progress) => progress.status === 'in_progress')
  ).length;
  const attentionCount = allRows.filter(
    (student) => student.averageProgress < ATTENTION_PROGRESS_THRESHOLD
  ).length;
  const notStartedCount = allRows.filter((student) => !hasStudentStarted(student)).length;
  const visibleRows = rows.filter((student) => {
    if (view === 'active') {
      return !progressUnavailable
        && student.progressList.some((progress) => progress.status === 'in_progress');
    }
    if (view === 'attention') {
      return !progressUnavailable && student.averageProgress < ATTENTION_PROGRESS_THRESHOLD;
    }
    if (view === 'notStarted') {
      return !progressUnavailable && !hasStudentStarted(student);
    }
    return true;
  });
  const attentionPreviewRows = [...allRows]
    .filter((student) => student.averageProgress < ATTENTION_PROGRESS_THRESHOLD)
    .sort((left, right) => left.averageProgress - right.averageProgress)
    .slice(0, 3);
  const previewRows = progressUnavailable || attentionPreviewRows.length === 0
    ? allRows.slice(0, 3)
    : attentionPreviewRows;
  const activeCategory = view === 'hub' ? null : getCategoryLabel(view);

  const openCategory = (category: StudentCategory) => {
    onSearch('');
    setView(category);
  };
  const returnToHub = () => {
    onSearch('');
    setView('hub');
  };

  return (
    <section aria-labelledby="student-directory-title" className="mx-auto w-full max-w-4xl">
      <Card className="overflow-hidden rounded-[26px] border-blue-100/80 shadow-[0_12px_30px_rgba(30,64,175,0.12)] sm:rounded-[30px]">
        <TeacherScreenHeader onBack={onBack} />

        <div className="px-4 pb-5 pt-4 sm:px-6 sm:pb-6 sm:pt-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blue-700">Manajemen</p>
              <h1 id="student-directory-title" className="mt-0.5 text-[22px] font-black tracking-tight text-slate-900 sm:text-2xl">
                Daftar Siswa
              </h1>
            </div>
            <span className="flex-shrink-0 rounded-full bg-blue-50 px-3 py-2 text-[13px] font-bold text-blue-800 ring-1 ring-blue-100">
              {summaryUnavailable ? '— siswa' : `${allRows.length} siswa`}
            </span>
          </div>

          <FirestoreOperationErrors failures={errors} onRetry={onRetry} />

          <div className="mb-5">
            <h2 className="mb-2.5 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Ringkasan Siswa</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3" aria-label="Ringkasan siswa">
              <StudentSummary label="Total Siswa" value={summaryUnavailable ? '—' : allRows.length} tone="blue" />
              <StudentSummary label="Aktif Belajar" value={progressSummaryUnavailable ? '—' : activeCount} tone="green" />
              <StudentSummary label="Perlu Perhatian" value={progressSummaryUnavailable ? '—' : attentionCount} tone="orange" />
              <StudentSummary label="Belum Mulai" value={progressSummaryUnavailable ? '—' : notStartedCount} tone="violet" />
            </div>
          </div>

          {view === 'hub' ? (
            <div className="space-y-5">
              <section aria-labelledby="student-category-title">
                <h2 id="student-category-title" className="mb-2.5 text-sm font-black text-slate-900">
                  Kategori Siswa
                </h2>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4">
                  <StudentCategoryCard
                    title="Semua Siswa"
                    description="Seluruh siswa yang terdaftar"
                    count={summaryUnavailable ? '—' : String(allRows.length)}
                    tone="blue"
                    icon={<GroupIcon />}
                    disabled={summaryUnavailable}
                    onClick={() => openCategory('all')}
                  />
                  <StudentCategoryCard
                    title="Aktif Belajar"
                    description="Sedang aktif mengikuti pembelajaran"
                    count={progressSummaryUnavailable ? '—' : String(activeCount)}
                    tone="green"
                    icon={<ActivityIcon />}
                    disabled={progressSummaryUnavailable}
                    onClick={() => openCategory('active')}
                  />
                  <StudentCategoryCard
                    title="Perlu Perhatian"
                    description="Progress di bawah ambang"
                    count={progressSummaryUnavailable ? '—' : String(attentionCount)}
                    tone="orange"
                    icon={<WarningIcon />}
                    disabled={progressSummaryUnavailable}
                    onClick={() => openCategory('attention')}
                  />
                  <StudentCategoryCard
                    title="Belum Mulai"
                    description="Belum memulai pembelajaran"
                    count={progressSummaryUnavailable ? '—' : String(notStartedCount)}
                    tone="violet"
                    icon={<ClockIcon />}
                    disabled={progressSummaryUnavailable}
                    onClick={() => openCategory('notStarted')}
                  />
                </div>
              </section>

              <section aria-labelledby="student-preview-title">
                <div className="mb-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 id="student-preview-title" className="text-sm font-black text-slate-900">
                      {attentionPreviewRows.length > 0 && !progressUnavailable
                        ? 'Siswa yang Perlu Dipantau'
                        : 'Siswa Terdaftar'}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">Pratinjau hingga 3 siswa</p>
                  </div>
                </div>

                {loading ? (
                  <ul className="divide-y divide-blue-50 overflow-hidden rounded-2xl border border-blue-100 bg-white">
                    {Array.from({ length: 3 }).map((_, index) => (
                      <li key={index} className="flex items-center gap-3 px-3 py-3.5">
                        <Skeleton className="h-10 w-10 rounded-full" />
                        <div className="min-w-0 flex-1 space-y-2">
                          <Skeleton className="h-4 w-32 rounded" />
                          <Skeleton className="h-3 w-24 rounded" />
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : studentDataUnavailable ? (
                  <p className="rounded-2xl border border-blue-100 bg-white px-4 py-8 text-center text-sm text-slate-500">
                    Daftar siswa gagal dimuat.
                  </p>
                ) : previewRows.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-blue-200 bg-blue-50/60 px-4 py-8 text-center text-sm text-slate-500">
                    Belum ada data siswa.
                  </p>
                ) : (
                  <ul className="divide-y divide-blue-50 overflow-hidden rounded-2xl border border-blue-100 bg-white">
                    {previewRows.map((student) => (
                      <StudentRecordRow
                        key={student.uid}
                        student={student}
                        progressUnavailable={progressUnavailable}
                        onSelect={onSelect}
                      />
                    ))}
                  </ul>
                )}

                <button
                  type="button"
                  onClick={() => openCategory('all')}
                  disabled={summaryUnavailable}
                  className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-blue-200 bg-white px-4 text-sm font-bold text-blue-800 shadow-sm transition hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Lihat Semua Siswa
                  <ArrowRightIcon />
                </button>
              </section>
            </div>
          ) : (
            <div>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-blue-700">Daftar Siswa</p>
                  <h2 className="mt-0.5 text-lg font-black leading-tight text-slate-900">{activeCategory}</h2>
                </div>
                <button
                  type="button"
                  onClick={returnToHub}
                  className="inline-flex min-h-10 flex-shrink-0 items-center gap-1.5 rounded-full bg-blue-50 px-3 text-xs font-bold text-blue-800 transition hover:bg-blue-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                >
                  <ChevronLeftIcon />
                  Kategori
                </button>
              </div>

              <label className="relative block">
                <span className="sr-only">Cari nama siswa</span>
                <SearchIcon />
                <input
                  type="search"
                  placeholder="Cari nama siswa..."
                  value={search}
                  onChange={(event) => onSearch(event.target.value)}
                  className="h-11 w-full rounded-full border border-blue-100 bg-white pl-11 pr-4 text-[15px] text-slate-800 shadow-[0_3px_10px_rgba(30,64,175,0.08)] placeholder:text-slate-400 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </label>

              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-500">
                  {summaryUnavailable ? '—' : `${visibleRows.length} siswa`}
                </p>
                <details className="group relative">
                  <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1.5 rounded-lg px-2 text-[13px] font-semibold text-slate-500 transition hover:bg-blue-50 hover:text-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 [&::-webkit-details-marker]:hidden">
                    <SortIcon />
                    Urutkan
                    <span className="text-blue-700">
                      {sortKey === 'name' ? 'Nama' : sortKey === 'progress' ? 'Progress' : 'Selesai'}
                      {sortDir === 'asc' ? ' ↑' : ' ↓'}
                    </span>
                  </summary>
                  <div className="absolute right-0 top-full z-20 mt-1 flex min-w-36 flex-col rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                    <SortButton sortKey="name" selectedKey={sortKey} sortDir={sortDir} onSort={onSort} label="Nama" />
                    <SortButton sortKey="progress" selectedKey={sortKey} sortDir={sortDir} onSort={onSort} label="Progress" />
                    <SortButton sortKey="completed" selectedKey={sortKey} sortDir={sortDir} onSort={onSort} label="Selesai" />
                  </div>
                </details>
              </div>
            </div>
          )}
        </div>

        {view !== 'hub' && loading ? (
          <ul className="divide-y divide-blue-50 border-t border-blue-50">
            {Array.from({ length: 5 }).map((_, index) => (
              <li key={index} className="flex items-center gap-3 px-4 py-4 sm:px-6">
                <Skeleton className="h-11 w-11 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-36 rounded" />
                  <Skeleton className="h-2 w-full rounded" />
                  <Skeleton className="h-3 w-24 rounded" />
                </div>
              </li>
            ))}
          </ul>
        ) : view !== 'hub' && view !== 'all' && progressUnavailable ? (
          <div className="border-t border-blue-50 px-5 py-10 text-center text-sm text-slate-500">
            Filter ini tidak tersedia karena data progress belum dapat dimuat.
          </div>
        ) : view !== 'hub' && visibleRows.length === 0 ? (
          <div className="border-t border-blue-50 px-5 py-10 text-center text-sm text-slate-500">
            {studentDataUnavailable
              ? 'Daftar siswa gagal dimuat.'
              : search
                ? 'Tidak ada siswa yang cocok.'
                : view === 'active'
                  ? 'Belum ada siswa yang sedang belajar.'
                  : view === 'attention'
                    ? 'Tidak ada siswa yang perlu perhatian.'
                    : view === 'notStarted'
                      ? 'Semua siswa sudah memulai progres.'
                    : 'Belum ada data siswa.'}
          </div>
        ) : view !== 'hub' ? (
          <ul className="divide-y divide-blue-50 border-t border-blue-50">
            {visibleRows.map((student) => {
              return (
                <StudentRecordRow
                  key={student.uid}
                  student={student}
                  progressUnavailable={progressUnavailable}
                  onSelect={onSelect}
                  showEmail
                />
              );
            })}
          </ul>
        ) : null}
      </Card>
    </section>
  );
}

function SortButton({
  sortKey,
  selectedKey,
  sortDir,
  onSort,
  label,
}: {
  sortKey: 'name' | 'progress' | 'completed';
  selectedKey: 'name' | 'progress' | 'completed';
  sortDir: 'asc' | 'desc';
  onSort: (key: 'name' | 'progress' | 'completed') => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className={`flex min-h-9 items-center justify-between gap-3 rounded-lg px-2.5 text-left text-xs font-semibold ${
        selectedKey === sortKey ? 'bg-blue-50 text-blue-800' : 'text-slate-600 hover:bg-slate-50'
      }`}
    >
      {label}
      {selectedKey === sortKey && <span>{sortDir === 'asc' ? '↑' : '↓'}</span>}
    </button>
  );
}

function StudentSummary({
  label,
  value,
  tone,
}: {
  label: string;
  value: number | string;
  tone: 'blue' | 'green' | 'orange' | 'violet';
}) {
  const tones = {
    blue: 'border-blue-100 bg-blue-50 text-blue-800',
    green: 'border-emerald-100 bg-emerald-50 text-emerald-800',
    orange: 'border-orange-100 bg-orange-50 text-orange-800',
    violet: 'border-violet-100 bg-violet-50 text-violet-800',
  };

  return (
    <div className={`min-w-0 rounded-2xl border px-3 py-2.5 ${tones[tone]}`}>
      <p className="text-[22px] font-black leading-none tabular-nums">{value}</p>
      <p className="mt-1 text-[11px] font-semibold leading-tight text-slate-600 sm:text-xs">{label}</p>
    </div>
  );
}

function StudentCategoryCard({
  title,
  description,
  count,
  tone,
  icon,
  disabled,
  onClick,
}: {
  title: string;
  description: string;
  count: string;
  tone: 'blue' | 'green' | 'orange' | 'violet';
  icon: ReactNode;
  disabled: boolean;
  onClick: () => void;
}) {
  const tones = {
    blue: 'border-blue-100 bg-blue-50/80 text-blue-800 hover:border-blue-200 hover:bg-blue-100/70',
    green: 'border-emerald-100 bg-emerald-50/80 text-emerald-800 hover:border-emerald-200 hover:bg-emerald-100/70',
    orange: 'border-orange-100 bg-orange-50/80 text-orange-800 hover:border-orange-200 hover:bg-orange-100/70',
    violet: 'border-violet-100 bg-violet-50/80 text-violet-800 hover:border-violet-200 hover:bg-violet-100/70',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`group flex min-h-[122px] min-w-0 flex-col items-start rounded-2xl border p-3 text-left shadow-[0_3px_10px_rgba(30,64,175,0.05)] transition hover:-translate-y-0.5 hover:shadow-[0_6px_14px_rgba(30,64,175,0.1)] active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0 sm:min-h-[132px] sm:p-4 ${tones[tone]}`}
    >
      <span className="flex w-full items-center justify-between gap-2">
        <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-white/80 shadow-sm">
          {icon}
        </span>
        <span className="text-[22px] font-black leading-none tabular-nums">{count}</span>
      </span>
      <span className="mt-2 text-[13px] font-extrabold leading-tight text-slate-900">{title}</span>
      <span className="mt-1 text-[11px] leading-snug text-slate-600">{description}</span>
    </button>
  );
}

function StudentRecordRow({
  student,
  progressUnavailable,
  onSelect,
  showEmail = false,
}: {
  student: StudentRow;
  progressUnavailable: boolean;
  onSelect: (uid: string) => void;
  showEmail?: boolean;
}) {
  const status = getProgressStatus(student, progressUnavailable);

  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(student.uid)}
        aria-label={`Buka detail ${student.displayName}`}
        className="group flex min-h-[82px] w-full items-center gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-blue-50/60 focus-visible:bg-blue-50/60 focus-visible:outline-none sm:gap-3 sm:px-4"
      >
        <StudentAvatar student={student} />
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-2">
            <span className="line-clamp-2 text-[14px] font-bold leading-tight text-slate-900 sm:text-[15px]">
              {student.displayName}
            </span>
            <span className="flex-shrink-0 pt-0.5 text-[13px] font-extrabold tabular-nums text-blue-800">
              {progressUnavailable ? '—' : `${student.averageProgress}%`}
            </span>
          </span>
          {showEmail && (
            <span className="mt-0.5 block break-all text-[11px] leading-snug text-slate-500 sm:text-xs">
              {student.email}
            </span>
          )}
          {!progressUnavailable && (
            <ProgressBar
              value={student.averageProgress}
              className="mt-1.5 h-1.5 rounded-full bg-blue-100 [&>div]:h-1.5 [&>div]:rounded-full"
            />
          )}
          <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <Badge color={status.color}>{status.label}</Badge>
            <span className="text-[10px] leading-snug text-slate-500 sm:text-[11px]">
              Terakhir aktif: {student.lastActivity}
            </span>
          </span>
        </span>
        <ChevronRightIcon />
      </button>
    </li>
  );
}

function hasStudentStarted(student: StudentRow) {
  return student.progressList.some(
    (progress) => progress.status !== 'not_started' || progress.percentage > 0
  );
}

function getProgressStatus(student: StudentRow, progressUnavailable: boolean) {
  if (progressUnavailable) return { label: 'Progress tidak tersedia', color: 'secondary' as const };

  if (!hasStudentStarted(student)) return { label: 'Belum mulai', color: 'secondary' as const };
  if (student.averageProgress < ATTENTION_PROGRESS_THRESHOLD) {
    return { label: 'Perlu perhatian', color: 'warning' as const };
  }
  if (student.progressList.some((progress) => progress.status === 'in_progress')) {
    return { label: 'Sedang belajar', color: 'accent' as const };
  }
  return { label: 'Progress tercatat', color: 'primary' as const };
}

function StudentAvatar({ student }: { student: StudentRow }) {
  return (
    <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-100 text-sm font-bold text-blue-800 ring-1 ring-blue-200 sm:h-12 sm:w-12">
      {student.photoURL ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={student.photoURL} alt="" className="h-full w-full object-cover" />
      ) : (
        student.displayName.charAt(0).toUpperCase()
      )}
    </span>
  );
}

function ChevronRightIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5 flex-shrink-0 text-blue-800 transition-transform group-hover:translate-x-0.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-800" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <circle cx="10.8" cy="10.8" r="6.8" />
      <path d="m16 16 4 4" />
    </svg>
  );
}

function SortIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 6h16M7 12h10m-7 6h4" />
    </svg>
  );
}

function GroupIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-7.5a4 4 0 0 1 0 7.8m2 3.2a4 4 0 0 1 2 3.5V21" />
    </svg>
  );
}

function ActivityIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12h4l3-8 4 16 3-8h4" />
    </svg>
  );
}

function WarningIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m10.3 4.3-7.6 13.2A2 2 0 0 0 4.4 20.5h15.2a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4m0 3h.01" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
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

function ChevronLeftIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

function getCategoryLabel(category: StudentCategory) {
  switch (category) {
    case 'all':
      return 'Semua Siswa';
    case 'active':
      return 'Aktif Belajar';
    case 'attention':
      return 'Perlu Perhatian';
    case 'notStarted':
      return 'Belum Mulai';
  }
}
