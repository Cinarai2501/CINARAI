'use client';

import { getUserToken } from '@/lib/firebase/auth';
import type { StudentInsightContext, StudentInsightResponse } from './service';

type StudentInsightEnvelope = {
  success?: boolean;
  data?: StudentInsightResponse;
  error?: { message?: string };
};

export async function requestStudentInsight(
  studentUid: string,
  context: StudentInsightContext,
): Promise<StudentInsightResponse> {
  const token = await getUserToken();
  if (!token) throw new Error('Sesi Anda berakhir. Silakan masuk kembali.');

  const response = await fetch('/api/ai/student-analysis', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ studentUid, context }),
  });

  let result: StudentInsightEnvelope;
  try {
    result = await response.json() as StudentInsightEnvelope;
  } catch {
    throw new Error('Respons layanan AI tidak valid. Silakan coba kembali.');
  }

  if (!response.ok || !result.success || !result.data) {
    throw new Error(result.error?.message ?? 'Analisis siswa gagal diproses. Silakan coba kembali.');
  }
  return result.data;
}
