'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useAuth } from '@/hooks/useAuth';
import { useGuruDashboard } from './hooks/useGuruDashboard';
import { useStudentFilter } from './hooks/useStudentFilter';
import { useStudentDetail } from './hooks/useStudentDetail';
import { useStudentAiInsight } from './hooks/useStudentAiInsight';
import { AiAssistantPanel } from './ai/AiAssistantPanel';
import { GuruHeader } from './components/GuruHeader';
import { DashboardOverview } from './components/DashboardOverview';
import { StudentDirectory } from './components/StudentDirectory';
import { ModuleDirectory } from './components/ModuleDirectory';
import { TeacherAccountScreen } from './components/TeacherAccountScreen';
import { DashboardScreenErrorBoundary } from './components/DashboardScreenErrorBoundary';
import {
  TeacherDashboardBottomNav,
  type TeacherDashboardDestination,
} from './components/TeacherDashboardBottomNav';
import { printStudentReport } from './reports/studentReport';

const StudentDetail = dynamic(() => import('./components/StudentDetail').then((module) => module.StudentDetail), { ssr: false });

export default function GuruDashboardPage() {
  const { logout, user } = useAuth();
  const { comics, rows, summary, loading, errors, retry } = useGuruDashboard();
  const { filtered, search, setSearch, sortKey, sortDir, toggleSort } = useStudentFilter(rows);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [activeScreen, setActiveScreen] = useState<TeacherDashboardDestination>('home');
  const [aiAnalyticsTab, setAiAnalyticsTab] = useState<'class' | 'individual'>('class');
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const detail = useStudentDetail(selectedUid ?? '', comics);
  const aiInsight = useStudentAiInsight();

  const handleLogout = async () => {
    try { await logout(); } catch { /* ignore */ }
  };

  const handleSelectStudent = (uid: string) => {
    aiInsight.reset(uid);
    setSelectedUid(uid);
  };

  const handleBack = () => {
    aiInsight.reset();
    setSelectedUid(null);
  };

  const handleNavigate = (destination: TeacherDashboardDestination) => {
    setAccountMenuOpen(false);
    setActiveScreen(destination);
  };

  const handleGenerateInsight = () => {
    if (!detail.student || detail.student.uid !== selectedUid) return;
    const evidence = [
      ...detail.activities,
      ...detail.applicationActivities,
      ...detail.identificationAnswers,
    ];
    void aiInsight.generate(
      detail.student.uid,
      detail.student.displayName?.trim() || detail.student.email?.split('@')[0] || 'Siswa',
      detail.progressList,
      detail.reflections,
      evidence
    );
  };

  const handleGeneratePdf = () => {
    const row = rows.find((r) => r.uid === selectedUid);
    if (!row) return;
    printStudentReport(row, comics, aiInsight.insight);
  };

  const dashboardDataUnavailable = errors.some((failure) =>
    failure.operation === 'subscribeStudents'
    || failure.operation === 'subscribeComics'
    || failure.operation === 'subscribeStudentProgress'
  );
  const studentProgressUnavailable = errors.some((failure) =>
    failure.operation === 'subscribeStudents'
    || failure.operation === 'subscribeStudentProgress'
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f0f7ff]">
      {activeScreen === 'home' && (
        <GuruHeader
          accountMenuOpen={accountMenuOpen}
          onToggleAccount={() => setAccountMenuOpen((isOpen) => !isOpen)}
          onLogout={handleLogout}
        />
      )}

      <div className="mx-auto max-w-5xl px-4 pb-[calc(8.5rem_+_env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pt-6">
        <DashboardScreenErrorBoundary
          key={selectedUid ? `student-detail:${selectedUid}` : activeScreen}
          screenName={selectedUid ? 'Detail siswa' : getScreenName(activeScreen)}
        >
          {selectedUid ? (
            <StudentDetail
              key={selectedUid}
              uid={selectedUid}
              displayName={detail.student?.displayName ?? '—'}
              email={detail.student?.email ?? '—'}
              schoolName={detail.student?.schoolName ?? '—'}
              gradeLevel={detail.student?.gradeLevel ?? null}
              isActive={detail.student?.isActive ?? null}
              comicProgress={detail.comicProgress}
              evaluation={detail.evaluation}
              reflections={detail.reflections}
              activities={detail.activities}
              applicationActivities={detail.applicationActivities}
              identificationAnswers={detail.identificationAnswers}
              insight={aiInsight.insight}
              insightLoading={aiInsight.loading}
              insightError={aiInsight.error}
              loading={detail.loading}
              errors={detail.errors}
              onBack={handleBack}
              onRetry={detail.retry}
              onGenerateInsight={handleGenerateInsight}
              onGeneratePdf={handleGeneratePdf}
            />
          ) : activeScreen === 'home' ? (
            <DashboardOverview
              summary={summary}
              rows={rows}
              loading={loading}
              dataUnavailable={dashboardDataUnavailable}
              progressUnavailable={studentProgressUnavailable}
              errors={errors}
              onRetry={retry}
              onViewAiRecommendations={() => handleNavigate('analytics')}
            />
          ) : activeScreen === 'students' ? (
            <StudentDirectory
              rows={filtered}
              allRows={rows}
              loading={loading}
              errors={errors}
              progressUnavailable={errors.some((failure) => failure.operation === 'subscribeStudentProgress')}
              onRetry={retry}
              search={search}
              onSearch={setSearch}
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={toggleSort}
              onSelect={handleSelectStudent}
              onBack={() => handleNavigate('home')}
            />
          ) : activeScreen === 'modules' ? (
            <ModuleDirectory
              comics={comics}
              rows={rows}
              summary={summary}
              loading={loading}
              progressUnavailable={studentProgressUnavailable}
              errors={errors.filter((failure) =>
                failure.operation === 'subscribeComics'
                || failure.operation === 'subscribeStudents'
                || failure.operation === 'subscribeStudentProgress'
              )}
              onRetry={retry}
              onBack={() => handleNavigate('home')}
            />
          ) : activeScreen === 'analytics' ? (
            <AiAssistantPanel
              rows={rows}
              comics={comics}
              summary={summary}
              activeTab={aiAnalyticsTab}
              onTabChange={setAiAnalyticsTab}
              onBack={() => handleNavigate('home')}
              onSelectStudent={handleSelectStudent}
            />
          ) : (
            <TeacherAccountScreen
              user={user}
              onBack={() => handleNavigate('home')}
              onLogout={handleLogout}
            />
          )}
        </DashboardScreenErrorBoundary>
      </div>
      {!selectedUid && (
        <TeacherDashboardBottomNav active={activeScreen} onNavigate={handleNavigate} />
      )}
    </div>
  );
}

function getScreenName(screen: TeacherDashboardDestination) {
  switch (screen) {
    case 'home':
      return 'Beranda';
    case 'students':
      return 'Siswa';
    case 'modules':
      return 'Modul';
    case 'analytics':
      return 'Analitik AI';
    case 'account':
      return 'Akun Guru';
  }
}
