import { NextRequest, NextResponse } from 'next/server';
import { AiRouter, AiRouterError } from '@/lib/ai/router';
import type { AiRequestPayload } from '@/lib/ai/provider';
import { adminAuth, adminFirestore, verifyIdToken } from '@/lib/firebase/admin';

export const runtime = 'nodejs';

type ClassAnalysisRequest = {
  students?: unknown[];
  comicCount?: number;
};

type ClassStudentInput = {
  displayName: string;
  averageProgress: number;
};

type ValidatedClassAnalysisRequest = {
  students: ClassStudentInput[];
  comicCount: number;
};

type ClassInsight = {
  summary: string;
  laggingStudents: string[];
  recommendations: string[];
  provider: string;
};

const ERROR_MESSAGES: Record<string, string> = {
  unauthorized: 'Sesi Anda berakhir. Silakan masuk kembali.',
  forbidden: 'Akun ini tidak memiliki akses untuk menganalisis kelas.',
  invalid_request: 'Data kelas tidak lengkap atau tidak valid. Muat ulang halaman lalu coba kembali.',
  configuration: 'Layanan AI belum dikonfigurasi untuk environment ini. Hubungi administrator.',
  quota: 'Kuota layanan AI telah tercapai. Coba kembali beberapa saat lagi.',
  rate_limit: 'Layanan AI sedang sibuk. Coba kembali beberapa saat lagi.',
  invalid_api_key: 'Konfigurasi layanan AI bermasalah. Hubungi administrator.',
  timeout: 'Layanan AI membutuhkan waktu terlalu lama. Silakan coba kembali.',
  invalid_response: 'Layanan AI memberikan respons yang tidak dapat diproses. Silakan coba kembali.',
  provider_failure: 'Layanan AI gagal memproses permintaan. Silakan coba kembali.',
  internal_error: 'Analisis kelas gagal diproses. Silakan coba kembali.',
};

function errorResponse(code: string, status: number) {
  return NextResponse.json(
    { success: false, error: { code, message: ERROR_MESSAGES[code] ?? ERROR_MESSAGES.internal_error } },
    { status },
  );
}

function parseClassInsight(content: string, provider: string): ClassInsight | null {
  const json = content.trim().match(/\{[\s\S]*\}/)?.[0];
  if (!json) return null;

  try {
    const parsed = JSON.parse(json) as Partial<ClassInsight>;
    if (
      typeof parsed.summary !== 'string' ||
      !Array.isArray(parsed.laggingStudents) ||
      !parsed.laggingStudents.every((student) => typeof student === 'string') ||
      !Array.isArray(parsed.recommendations) ||
      !parsed.recommendations.every((recommendation) => typeof recommendation === 'string')
    ) {
      return null;
    }

    return {
      summary: parsed.summary,
      laggingStudents: parsed.laggingStudents,
      recommendations: parsed.recommendations,
      provider,
    };
  } catch {
    return null;
  }
}

function isClassStudent(input: unknown): input is ClassStudentInput {
  if (!input || typeof input !== 'object') return false;
  const student = input as Record<string, unknown>;
  return (
    typeof student.displayName === 'string' &&
    student.displayName.trim().length > 0 &&
    student.displayName.length <= 120 &&
    typeof student.averageProgress === 'number' &&
    Number.isFinite(student.averageProgress) &&
    student.averageProgress >= 0 &&
    student.averageProgress <= 100
  );
}

function buildPayload(body: ValidatedClassAnalysisRequest): AiRequestPayload {
  const lagging = body.students.filter((student) => student.averageProgress < 40);
  const averageProgress = Math.round(
    body.students.reduce((sum, student) => sum + student.averageProgress, 0) / body.students.length,
  );
  const prompt = [
    'Analisis kelas untuk guru CINARAI.',
    `Total siswa: ${body.students.length}`,
    `Rata-rata progress: ${averageProgress}%`,
    `Siswa dengan progress < 40%: ${lagging.map((student) => student.displayName).join(', ') || 'tidak ada'}`,
    `Total komik tersedia: ${body.comicCount}`,
    '',
    'Berikan:',
    '1. Ringkasan kondisi kelas (2-3 kalimat)',
    '2. Daftar nama siswa yang perlu perhatian khusus',
    '3. 3 rekomendasi tindak lanjut untuk guru',
    '',
    'Format JSON: { "summary": "...", "laggingStudents": ["..."], "recommendations": ["..."] }',
  ].join('\n');

  return {
    prompt,
    systemPrompt:
      'Kamu adalah asisten guru CINARAI. Jawab hanya tentang pembelajaran numerasi berbasis etnomatematika. Kembalikan JSON valid.',
    temperature: 0.5,
    maxTokens: 400,
  };
}

export async function POST(request: NextRequest) {
  const authorization = request.headers.get('authorization');
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token || !adminAuth || !adminFirestore) {
    return errorResponse(token ? 'internal_error' : 'unauthorized', token ? 503 : 401);
  }

  const decodedToken = await verifyIdToken(token);
  if (!decodedToken?.uid) {
    return errorResponse('unauthorized', 401);
  }

  try {
    const profile = await adminFirestore.collection('users').doc(decodedToken.uid).get();
    const role = profile.data()?.role;
    if (role !== 'teacher' && role !== 'admin') {
      return errorResponse('forbidden', 403);
    }

    let body: ClassAnalysisRequest | null;
    try {
      body = await request.json() as ClassAnalysisRequest | null;
    } catch {
      return errorResponse('invalid_request', 400);
    }
    const students = body?.students;
    if (
      !Array.isArray(students) ||
      students.length === 0 ||
      students.length > 500 ||
      !students.every(isClassStudent) ||
      typeof body?.comicCount !== 'number' ||
      !Number.isInteger(body.comicCount) ||
      body.comicCount < 0
    ) {
      return errorResponse('invalid_request', 400);
    }

    const response = await AiRouter.createDefault().generate(buildPayload({
      students: students.map((student) => ({
        displayName: student.displayName.trim(),
        averageProgress: student.averageProgress,
      })),
      comicCount: body.comicCount,
    }));
    const insight = parseClassInsight(response.content, response.provider);
    if (!insight) {
      console.error('[ai/class-analysis] Provider returned an invalid response', {
        provider: response.provider,
        code: 'invalid_response',
      });
      return errorResponse('invalid_response', 502);
    }

    return NextResponse.json({ success: true, data: insight });
  } catch (error) {
    if (error instanceof AiRouterError) {
      console.error('[ai/class-analysis] AI providers exhausted', {
        code: error.code,
        providers: error.logs.map(({ provider, code, statusCode }) => ({ provider, code, statusCode })),
      });
      const status = error.code === 'configuration' || error.code === 'invalid_api_key'
        ? 503
        : error.code === 'quota' || error.code === 'rate_limit'
          ? 429
          : error.code === 'timeout'
            ? 504
            : 502;
      return errorResponse(error.code, status);
    }

    console.error('[ai/class-analysis] Internal request failure');
    return errorResponse('internal_error', 500);
  }
}
