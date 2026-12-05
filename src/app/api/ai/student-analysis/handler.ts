import { AiRouterError } from '@/lib/ai/router';
import type { StudentInsightContext, StudentInsightResponse } from '@/lib/ai/service';

type StudentAnalysisRequest = {
  studentUid?: unknown;
  context?: unknown;
};

type StudentAnalysisResult = {
  status: number;
  body: {
    success: boolean;
    data?: StudentInsightResponse;
    error?: { code: string; message: string };
  };
};

type StudentAnalysisDependencies = {
  configured: boolean;
  verifyIdToken: (token: string) => Promise<{ uid: string } | null>;
  getRole: (uid: string) => Promise<unknown>;
  generate: (context: StudentInsightContext, requestId: string) => Promise<StudentInsightResponse>;
};

const ERROR_MESSAGES: Record<string, string> = {
  unauthorized: 'Sesi Anda berakhir. Silakan masuk kembali.',
  forbidden: 'Akun ini tidak memiliki akses untuk menganalisis siswa.',
  invalid_request: 'Data siswa tidak lengkap atau tidak valid. Muat ulang halaman lalu coba kembali.',
  configuration: 'Layanan AI belum dikonfigurasi untuk environment ini. Hubungi administrator.',
  quota: 'Kuota layanan AI telah tercapai. Coba kembali beberapa saat lagi.',
  rate_limit: 'Layanan AI sedang sibuk. Coba kembali beberapa saat lagi.',
  invalid_api_key: 'Konfigurasi layanan AI bermasalah. Hubungi administrator.',
  timeout: 'Layanan AI membutuhkan waktu terlalu lama. Silakan coba kembali.',
  invalid_response: 'Layanan AI memberikan respons yang tidak dapat diproses. Silakan coba kembali.',
  provider_failure: 'Layanan AI gagal memproses permintaan. Silakan coba kembali.',
  internal_error: 'Analisis siswa gagal diproses. Silakan coba kembali.',
};

function errorResponse(code: string, status: number): StudentAnalysisResult {
  return {
    status,
    body: {
      success: false,
      error: { code, message: ERROR_MESSAGES[code] ?? ERROR_MESSAGES.internal_error },
    },
  };
}

function boundedString(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && value.length <= maxLength;
}

function isStudentInsightContext(value: unknown): value is StudentInsightContext {
  if (!value || typeof value !== 'object') return false;
  const context = value as Record<string, unknown>;
  if (
    !boundedString(context.studentName, 120) ||
    !context.studentName.trim() ||
    !Array.isArray(context.progressDocuments) ||
    context.progressDocuments.length > 100 ||
    !Array.isArray(context.reflections) ||
    context.reflections.length > 50 ||
    !Array.isArray(context.activities) ||
    context.activities.length > 50
  ) {
    return false;
  }

  const validProgress = context.progressDocuments.every((value) => {
    if (!value || typeof value !== 'object') return false;
    const progress = value as Record<string, unknown>;
    return (
      Number.isInteger(progress.comicId) &&
      Number(progress.comicId) > 0 &&
      (progress.percentage === undefined ||
        (typeof progress.percentage === 'number' &&
          Number.isFinite(progress.percentage) &&
          progress.percentage >= 0 &&
          progress.percentage <= 100)) &&
      (progress.status === undefined || boundedString(progress.status, 40)) &&
      (progress.completedStage === undefined || boundedString(progress.completedStage, 100))
    );
  });
  const validReflections = context.reflections.every((value) => {
    if (!value || typeof value !== 'object') return false;
    const reflection = value as Record<string, unknown>;
    return (
      (reflection.rating === undefined ||
        reflection.rating === null ||
        (typeof reflection.rating === 'number' && Number.isFinite(reflection.rating))) &&
      (reflection.stage === undefined || boundedString(reflection.stage, 100)) &&
      (reflection.response === undefined || boundedString(reflection.response, 1500)) &&
      (reflection.reflectionText === undefined || boundedString(reflection.reflectionText, 1500))
    );
  });
  const validActivities = context.activities.every((value) => {
    if (!value || typeof value !== 'object') return false;
    const activity = value as Record<string, unknown>;
    return (
      (activity.title === undefined || boundedString(activity.title, 200)) &&
      (activity.description === undefined || boundedString(activity.description, 1000))
    );
  });

  return validProgress && validReflections && validActivities;
}

function statusForFailure(code: string): number {
  if (code === 'configuration' || code === 'invalid_api_key') return 503;
  if (code === 'quota' || code === 'rate_limit') return 429;
  if (code === 'timeout') return 504;
  return 502;
}

export async function handleStudentAnalysis(
  authorization: string | null,
  readBody: () => Promise<unknown>,
  dependencies: StudentAnalysisDependencies,
  requestId = globalThis.crypto.randomUUID(),
): Promise<StudentAnalysisResult> {
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return errorResponse('unauthorized', 401);
  if (!dependencies.configured) return errorResponse('configuration', 503);

  let decodedToken: { uid: string } | null;
  try {
    decodedToken = await dependencies.verifyIdToken(token);
  } catch {
    decodedToken = null;
  }
  if (!decodedToken?.uid) return errorResponse('unauthorized', 401);

  try {
    const role = await dependencies.getRole(decodedToken.uid);
    if (role !== 'teacher' && role !== 'admin') return errorResponse('forbidden', 403);

    let body: StudentAnalysisRequest | null;
    try {
      body = await readBody() as StudentAnalysisRequest | null;
    } catch {
      return errorResponse('invalid_request', 400);
    }
    if (
      !body ||
      typeof body.studentUid !== 'string' ||
      body.studentUid.trim().length === 0 ||
      body.studentUid.length > 128 ||
      !isStudentInsightContext(body.context)
    ) {
      return errorResponse('invalid_request', 400);
    }

    const insight = await dependencies.generate(body.context, requestId);
    const requiredFields = [
      insight.capabilitySummary,
      insight.weakestStage,
      insight.bestStage,
      insight.errorPattern,
      insight.teacherRecommendation,
      insight.remedial,
      insight.enrichment,
    ];
    if (
      insight.fallbackUsed ||
      !requiredFields.every((field) => typeof field === 'string' && field.trim().length > 0)
    ) {
      return errorResponse('invalid_response', 502);
    }
    return { status: 200, body: { success: true, data: insight } };
  } catch (error) {
    if (error instanceof AiRouterError) {
      console.error('[ai/student-analysis] AI providers exhausted', {
        requestId,
        code: error.code,
        providers: error.logs.map(({ provider, code, statusCode, durationMs }) => ({
          provider,
          code,
          statusCode,
          durationMs,
        })),
      });
      return errorResponse(error.code, statusForFailure(error.code));
    }
    console.error('[ai/student-analysis] Internal request failure', { requestId });
    return errorResponse('internal_error', 500);
  }
}
