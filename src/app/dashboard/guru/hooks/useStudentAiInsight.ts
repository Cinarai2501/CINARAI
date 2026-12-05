'use client';

import { useState } from 'react';
import { useRef } from 'react';
import { requestStudentInsight } from '@/lib/ai/studentInsightClient';
import type { AiInsight } from '../types';
import type { ComicProgressDocument } from '@/types/firestore';

export function useStudentAiInsight() {
  const selectedUid = useRef<string | null>(null);
  const requestId = useRef(0);
  const [insight, setInsight] = useState<AiInsight | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = (uid: string | null = null) => {
    selectedUid.current = uid;
    requestId.current += 1;
    setInsight(null);
    setLoading(false);
    setError(null);
  };

  const generate = async (
    uid: string,
    studentName: string,
    progressList: ComicProgressDocument[],
    reflections: unknown[],
    activities: unknown[]
  ) => {
    if (!uid || selectedUid.current !== uid) return;
    if (progressList.length === 0 && reflections.length === 0 && activities.length === 0) {
      setInsight(null);
      setLoading(false);
      setError('Insight belum dapat dibuat karena belum ada data pembelajaran siswa.');
      return;
    }
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError(null);
    setInsight(null);
    try {
      const result = await requestStudentInsight(uid, {
        studentName,
        progressDocuments: progressList.map((progress) => ({
          comicId: progress.comicId,
          percentage: progress.percentage,
          status: progress.status,
          completedStage: progress.completedStage,
        })),
        reflections: reflections.map((value) => {
          const reflection = value as Record<string, unknown>;
          return {
            rating: typeof reflection.rating === 'number' ? reflection.rating : null,
            stage: typeof reflection.stage === 'string' ? reflection.stage : undefined,
            response: typeof reflection.response === 'string' ? reflection.response : undefined,
            reflectionText: typeof reflection.reflectionText === 'string' ? reflection.reflectionText : undefined,
          };
        }),
        activities: activities.map((value) => {
          const activity = value as Record<string, unknown>;
          return {
            title: typeof activity.title === 'string' ? activity.title : undefined,
            description: typeof activity.description === 'string' ? activity.description : undefined,
          };
        }),
      });
      if (selectedUid.current === uid && requestId.current === currentRequest) {
        setInsight(result);
      }
    } catch (err) {
      if (selectedUid.current === uid && requestId.current === currentRequest) {
        setError(err instanceof Error ? err.message : 'Gagal menghasilkan analisis AI');
      }
    } finally {
      if (selectedUid.current === uid && requestId.current === currentRequest) setLoading(false);
    }
  };

  return { insight, loading, error, generate, reset };
}
