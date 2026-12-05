export interface ClassInsight {
  summary: string;
  laggingStudents: string[];
  recommendations: string[];
  provider?: string;
}

function isClassInsight(value: unknown): value is ClassInsight {
  if (!value || typeof value !== 'object') return false;
  const insight = value as Record<string, unknown>;
  return (
    typeof insight.summary === 'string' &&
    Array.isArray(insight.laggingStudents) &&
    insight.laggingStudents.every((student) => typeof student === 'string') &&
    Array.isArray(insight.recommendations) &&
    insight.recommendations.every((recommendation) => typeof recommendation === 'string') &&
    (insight.provider === undefined || typeof insight.provider === 'string')
  );
}

export async function readClassAnalysisResponse(
  response: Pick<Response, 'ok' | 'json'>,
): Promise<ClassInsight> {
  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new Error('Respons layanan AI tidak valid. Silakan coba kembali.');
  }

  if (!result || typeof result !== 'object') {
    throw new Error('Respons layanan AI tidak valid. Silakan coba kembali.');
  }

  const payload = result as {
    success?: boolean;
    data?: unknown;
    error?: { message?: string };
  };
  if (!response.ok || payload.success !== true || !isClassInsight(payload.data)) {
    throw new Error(
      typeof payload.error?.message === 'string'
        ? payload.error.message
        : 'Analisis kelas gagal diproses. Silakan coba kembali.',
    );
  }
  return payload.data;
}
