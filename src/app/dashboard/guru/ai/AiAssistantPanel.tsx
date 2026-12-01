'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';
import { AiRouter } from '@/lib/ai/router';
import { Card, ProgressRing, Skeleton } from '../components/ui';
import { TeacherScreenHeader } from '../components/GuruHeader';
import type { StudentRow, DashboardSummary } from '../types';
import type { ComicDocument } from '@/types/firestore';

interface ClassInsight {
  summary: string;
  laggingStudents: string[];
  recommendations: string[];
  provider?: string;
}

type AnalyticsTab = 'class' | 'individual';

interface Props {
  rows: StudentRow[];
  comics: ComicDocument[];
  summary: DashboardSummary;
  activeTab: AnalyticsTab;
  onTabChange: (tab: AnalyticsTab) => void;
  onBack: () => void;
  onSelectStudent: (uid: string) => void;
}

export function AiAssistantPanel({
  rows,
  comics,
  summary,
  activeTab,
  onTabChange,
  onBack,
  onSelectStudent,
}: Props) {
  const [insight, setInsight] = useState<ClassInsight | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const studentsNeedingAttention = rows.filter((row) => row.averageProgress < 40);

  const analyze = async () => {
    setLoading(true);
    setError(null);
    try {
      const lagging = rows.filter((r) => r.averageProgress < 40);
      const avgProgress =
        rows.length > 0
          ? Math.round(rows.reduce((s, r) => s + r.averageProgress, 0) / rows.length)
          : 0;

      const prompt = [
        'Analisis kelas untuk guru CINARAI.',
        `Total siswa: ${rows.length}`,
        `Rata-rata progress: ${avgProgress}%`,
        `Siswa dengan progress < 40%: ${lagging.map((r) => r.displayName).join(', ') || 'tidak ada'}`,
        `Total komik tersedia: ${comics.length}`,
        '',
        'Berikan:',
        '1. Ringkasan kondisi kelas (2-3 kalimat)',
        '2. Daftar nama siswa yang perlu perhatian khusus',
        '3. 3 rekomendasi tindak lanjut untuk guru',
        '',
        'Format JSON: { "summary": "...", "laggingStudents": ["..."], "recommendations": ["..."] }',
      ].join('\n');

      const router = AiRouter.createDefault();
      const response = await router.generate({
        prompt,
        systemPrompt:
          'Kamu adalah asisten guru CINARAI. Jawab hanya tentang pembelajaran numerasi berbasis etnomatematika. Kembalikan JSON valid.',
        temperature: 0.5,
        maxTokens: 400,
      });

      const raw = response.content ?? '';
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('Format respons AI tidak valid');
      const parsed = JSON.parse(jsonMatch[0]) as Partial<ClassInsight>;
      setInsight({
        summary: parsed.summary ?? '—',
        laggingStudents: Array.isArray(parsed.laggingStudents) ? parsed.laggingStudents : [],
        recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
        provider: response.provider,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menganalisis kelas');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section aria-labelledby="ai-analytics-title" className="mx-auto w-full max-w-4xl">
      <Card className="overflow-hidden rounded-[26px] border-blue-100/80 shadow-[0_12px_30px_rgba(30,64,175,0.12)] sm:rounded-[30px]">
        <TeacherScreenHeader onBack={onBack}>
          <span className="mr-3 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-white/15 text-sky-100 ring-1 ring-white/20">
            <AnalyticsIcon />
          </span>
          <div className="min-w-0">
            <h1 id="ai-analytics-title" className="truncate text-xl font-black text-white sm:text-2xl">
              Analitik Pembelajaran
            </h1>
            <p className="truncate text-xs text-blue-100 sm:text-sm">
              Wawasan belajar kelas dan siswa
            </p>
          </div>
        </TeacherScreenHeader>

        <div className="px-4 pb-5 pt-4 sm:px-6 sm:pb-6 sm:pt-5">
          <div
            role="tablist"
            aria-label="Jenis analisis"
            className="grid grid-cols-2 rounded-full border border-blue-100 bg-white p-1.5 shadow-[0_3px_10px_rgba(30,64,175,0.08)]"
          >
            <button
              type="button"
              role="tab"
              id="class-analysis-tab"
              aria-selected={activeTab === 'class'}
              aria-controls="class-analysis-panel"
              onClick={() => onTabChange('class')}
              className={`min-h-11 rounded-full px-3 text-[13px] font-bold transition sm:min-h-12 sm:text-sm ${
                activeTab === 'class'
                  ? 'bg-gradient-to-r from-blue-700 to-blue-500 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-blue-50'
              }`}
            >
              Analisis Kelas
            </button>
            <button
              type="button"
              role="tab"
              id="individual-analysis-tab"
              aria-selected={activeTab === 'individual'}
              aria-controls="individual-analysis-panel"
              onClick={() => onTabChange('individual')}
              className={`min-h-11 rounded-full px-3 text-[13px] font-bold transition sm:min-h-12 sm:text-sm ${
                activeTab === 'individual'
                  ? 'bg-gradient-to-r from-blue-700 to-blue-500 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-blue-50'
              }`}
            >
              Analisis Individu
            </button>
          </div>

          {activeTab === 'class' ? (
            <div
              role="tabpanel"
              id="class-analysis-panel"
              aria-labelledby="class-analysis-tab"
              className="mt-4 space-y-3"
            >
              <ClassSummary summary={summary} attentionCount={studentsNeedingAttention.length} />
              <ClassRecommendations
                insight={insight}
                loading={loading}
                error={error}
                canAnalyze={rows.length > 0}
                onAnalyze={analyze}
              />
            </div>
          ) : (
            <div
              role="tabpanel"
              id="individual-analysis-panel"
              aria-labelledby="individual-analysis-tab"
              className="mt-4"
            >
              <div className="mb-3">
                <h2 className="text-sm font-black text-slate-900 sm:text-base">Pilih siswa</h2>
                <p className="mt-1 text-[13px] leading-relaxed text-slate-500">
                  Buka profil siswa untuk melihat progress dan menjalankan analisis individual yang tersedia.
                </p>
              </div>
              {rows.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-blue-200 bg-blue-50/60 px-4 py-8 text-center text-sm text-slate-500">
                  Belum ada data siswa untuk dianalisis.
                </p>
              ) : (
                <ul className="divide-y divide-blue-50 overflow-hidden rounded-2xl border border-blue-100 bg-white">
                  {rows.map((student) => (
                    <li key={student.uid}>
                      <button
                        type="button"
                        onClick={() => onSelectStudent(student.uid)}
                        className="group flex min-h-[84px] w-full items-center gap-3 px-3 py-3.5 text-left transition hover:bg-blue-50/60 focus-visible:bg-blue-50/60 focus-visible:outline-none sm:px-4"
                        aria-label={`Buka analisis ${student.displayName}`}
                      >
                        <StudentAvatar student={student} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-bold text-slate-900">
                            {student.displayName}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-slate-500">
                            {student.completedComics} modul tuntas · Terakhir aktif {student.lastActivity}
                          </span>
                        </span>
                        <span className="flex-shrink-0 text-right">
                          <span className="block text-sm font-black tabular-nums text-blue-800">
                            {summary.progressDocuments > 0 ? `${student.averageProgress}%` : '—'}
                          </span>
                          <span className="text-[11px] font-semibold text-blue-700">Lihat analisis</span>
                        </span>
                        <ChevronRightIcon />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </Card>
    </section>
  );
}

function ClassSummary({
  summary,
  attentionCount,
}: {
  summary: DashboardSummary;
  attentionCount: number;
}) {
  const hasProgress = summary.progressDocuments > 0;

  return (
    <Card className="rounded-2xl border-blue-100 bg-gradient-to-br from-white to-blue-50/70 p-4 shadow-[0_5px_16px_rgba(30,64,175,0.08)] sm:p-5">
      <h2 className="text-base font-black text-slate-900 sm:text-lg">Ringkasan Kelas</h2>
      <div className="mt-4 grid grid-cols-[104px_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[124px_minmax(0,1fr)] sm:gap-4">
        <div className="flex flex-col items-center">
          {hasProgress ? (
            <ProgressRing value={summary.averageProgress} size={104} stroke={8} />
          ) : (
            <div className="flex h-[104px] w-[104px] items-center justify-center rounded-full border-[8px] border-blue-100 text-2xl font-black text-slate-400 sm:h-[124px] sm:w-[124px]">
              —
            </div>
          )}
          <span className="mt-1.5 text-xs font-semibold text-slate-600 sm:text-sm">Progress Kelas</span>
        </div>
        <div className="grid grid-cols-1 gap-y-3">
          <SummaryMetric icon={<StudentGroupIcon />} value={String(summary.totalStudents)} label="Siswa" tone="blue" />
          <SummaryMetric icon={<ActiveIcon />} value={String(summary.activeStudents)} label="Aktif" tone="green" />
          <SummaryMetric
            icon={<AttentionIcon />}
            value={hasProgress ? String(attentionCount) : '—'}
            label="Perlu Perhatian"
            tone="orange"
          />
          <SummaryMetric icon={<CompletedIcon />} value={String(summary.studentsCompleted)} label="Tuntas" tone="purple" />
        </div>
      </div>
    </Card>
  );
}

function SummaryMetric({
  icon,
  value,
  label,
  tone,
}: {
  icon: ReactNode;
  value: string;
  label: string;
  tone: 'blue' | 'green' | 'orange' | 'purple';
}) {
  const tones = {
    blue: 'bg-blue-100 text-blue-700',
    green: 'bg-emerald-100 text-emerald-700',
    orange: 'bg-orange-100 text-orange-700',
    purple: 'bg-violet-100 text-violet-700',
  };

  return (
    <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
      <span className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full ${tones[tone]}`}>
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-black leading-tight text-slate-900 sm:text-base">{value}</span>
        <span className="block truncate text-[11px] leading-tight text-slate-600 sm:text-xs">{label}</span>
      </span>
    </div>
  );
}

function ClassRecommendations({
  insight,
  loading,
  error,
  canAnalyze,
  onAnalyze,
}: {
  insight: ClassInsight | null;
  loading: boolean;
  error: string | null;
  canAnalyze: boolean;
  onAnalyze: () => void;
}) {
  return (
    <Card className="relative isolate overflow-hidden rounded-2xl border-violet-100 bg-gradient-to-br from-violet-50 via-white to-purple-50 p-4 shadow-[0_5px_16px_rgba(109,40,217,0.09)] sm:p-5">
      <ImageMascot />
      <div className="relative z-10 flex min-h-[78px] items-start justify-between gap-2 pr-20 sm:min-h-[100px] sm:pr-28">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-violet-700">Analisis Pembelajaran</p>
          <h2 className="mt-1 text-lg font-black text-slate-900 sm:text-xl">Rekomendasi AI</h2>
        </div>
      </div>

      {error && (
        <p role="alert" className="relative z-10 mt-2 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2.5 pr-20 text-xs leading-relaxed text-rose-800 sm:pr-28">
          {error}
        </p>
      )}

      {loading ? (
        <div className="relative z-10 mt-3 space-y-2 pr-20 sm:pr-28" aria-label="Analisis sedang dimuat">
          <Skeleton className="h-4 w-full rounded" />
          <Skeleton className="h-4 w-4/5 rounded" />
          <Skeleton className="h-4 w-3/4 rounded" />
        </div>
      ) : insight ? (
        <div className="relative z-10 mt-2 space-y-3 pr-20 text-xs leading-relaxed text-slate-700 sm:pr-28 sm:text-sm">
          <div className="rounded-xl bg-white/80 px-3 py-2.5 ring-1 ring-violet-100">
            <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-violet-700">Ringkasan Kelas</p>
            <p>{insight.summary}</p>
          </div>
          {insight.laggingStudents.length > 0 && (
            <div className="rounded-xl bg-orange-50/90 px-3 py-2.5 ring-1 ring-orange-100">
              <p className="mb-1.5 font-bold text-orange-800">Siswa Perlu Perhatian</p>
              <ul className="space-y-1">
                {insight.laggingStudents.map((name, index) => (
                  <li key={`${name}-${index}`} className="flex gap-2">
                    <span className="font-bold text-orange-700">{index + 1}.</span>
                    <span>{name}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {insight.recommendations.length > 0 && (
            <ol className="space-y-1.5">
              {insight.recommendations.map((recommendation, index) => (
                <li key={`${recommendation}-${index}`} className="flex gap-2">
                  <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-amber-400 text-[10px] font-black text-amber-950">
                    {index + 1}
                  </span>
                  <span>{recommendation}</span>
                </li>
              ))}
            </ol>
          )}
          {insight.provider && <p className="text-[10px] text-slate-400">Provider: {insight.provider}</p>}
        </div>
      ) : (
        <p className="relative z-10 mt-1 max-w-[70%] text-xs leading-relaxed text-slate-600 sm:max-w-[75%] sm:text-sm">
          Jalankan analisis untuk mendapatkan ringkasan kondisi kelas dan rekomendasi dari AI.
        </p>
      )}

      <button
        type="button"
        onClick={onAnalyze}
        disabled={loading || !canAnalyze}
        className="relative z-10 mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-500 via-violet-600 to-blue-700 px-4 text-sm font-bold text-white shadow-[0_5px_14px_rgba(109,40,217,0.22)] transition hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:cursor-not-allowed disabled:opacity-55"
      >
        {loading ? 'Menganalisis…' : insight ? 'Analisis Ulang' : 'Analisis Kelas'}
        {!loading && <ArrowRightIcon />}
      </button>
    </Card>
  );
}

function ImageMascot() {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/assets/dashboard/guru/cinarai-ai-mascot.webp"
      alt="Maskot AI CINARAI"
      width={104}
      height={104}
      className="absolute right-2 top-2 h-[84px] w-[84px] object-contain opacity-90 sm:h-[104px] sm:w-[104px]"
    />
  );
}

function StudentAvatar({ student }: { student: StudentRow }) {
  return (
    <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-100 text-sm font-bold text-blue-800 ring-1 ring-blue-200">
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
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4 flex-shrink-0 text-blue-700" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function AnalyticsIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-6 w-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 3v18h18M7 14l4-4 4 3 6-7" />
    </svg>
  );
}

function StudentGroupIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-7.5a4 4 0 0 1 0 7.8m2 3.2a4 4 0 0 1 2 3.5V21" />
    </svg>
  );
}

function ActiveIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12h4l3-8 4 16 3-8h4" />
    </svg>
  );
}

function AttentionIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m10.3 4.3-7.6 13.2A2 2 0 0 0 4.4 20.5h15.2a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4m0 3h.01" />
    </svg>
  );
}

function CompletedIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 2.5 2.5L16 9" />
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
