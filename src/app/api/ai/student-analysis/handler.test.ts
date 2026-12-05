import test from 'node:test';
import assert from 'node:assert/strict';
import { AiRouter, AiRouterError } from '@/lib/ai/router';
import type { AiProvider, AiResponse } from '@/lib/ai/provider';
import { generateStudentInsight } from '@/lib/ai/service';
import type { StudentInsightContext, StudentInsightResponse } from '@/lib/ai/service';
import { handleStudentAnalysis } from './handler';

const requestBody = {
  studentUid: 'student-1',
  context: {
    studentName: 'Ayu',
    progressDocuments: [{
      comicId: 2,
      percentage: 35,
      status: 'in_progress',
      completedStage: 'Identifikasi',
    }],
    reflections: [{ rating: 2, stage: 'Identifikasi', reflectionText: 'Masih bingung.' }],
    activities: [{ title: 'Latihan komik 2', description: 'Menyelesaikan latihan awal.' }],
  } satisfies StudentInsightContext,
};

const validInsight: StudentInsightResponse = {
  capabilitySummary: 'Progres numerasi masih berkembang.',
  weakestStage: 'Identifikasi',
  bestStage: 'Observasi',
  errorPattern: 'Membutuhkan bantuan saat menjelaskan alasan.',
  teacherRecommendation: 'Gunakan contoh konkret dan pertanyaan bertahap.',
  remedial: 'Ulangi latihan identifikasi dengan pendampingan.',
  enrichment: 'Lanjutkan ke tantangan setelah konsep dasar dikuasai.',
  provider: 'gemini',
  fallbackUsed: false,
};

function dependencies(
  role: string,
  generate: (context: StudentInsightContext, requestId: string) => Promise<StudentInsightResponse>,
) {
  return {
    configured: true,
    verifyIdToken: async (token: string) => token === 'valid-token' ? { uid: 'teacher-1' } : null,
    getRole: async () => role,
    generate,
  };
}

test('requires a Firebase ID token before analyzing student data', async () => {
  const result = await handleStudentAnalysis(
    null,
    async () => requestBody,
    dependencies('teacher', async () => validInsight),
  );

  assert.equal(result.status, 401);
  assert.equal(result.body.error?.code, 'unauthorized');
});

test('rejects an invalid Firebase ID token', async () => {
  const result = await handleStudentAnalysis(
    'Bearer invalid-token',
    async () => requestBody,
    dependencies('teacher', async () => validInsight),
  );

  assert.equal(result.status, 401);
  assert.equal(result.body.error?.code, 'unauthorized');
});

test('rejects authenticated users without teacher or admin role', async () => {
  const result = await handleStudentAnalysis(
    'Bearer valid-token',
    async () => requestBody,
    dependencies('student', async () => validInsight),
  );

  assert.equal(result.status, 403);
  assert.equal(result.body.error?.code, 'forbidden');
});

test('validates the student identity and learning evidence in the request payload', async () => {
  let receivedContext: StudentInsightContext | undefined;
  const result = await handleStudentAnalysis(
    'Bearer valid-token',
    async () => requestBody,
    dependencies('teacher', async (context) => {
      receivedContext = context;
      return validInsight;
    }),
  );

  assert.equal(result.status, 200);
  assert.equal(receivedContext?.studentName, 'Ayu');
  assert.deepEqual(receivedContext?.progressDocuments, requestBody.context.progressDocuments);
  assert.deepEqual(receivedContext?.reflections, requestBody.context.reflections);
  assert.deepEqual(receivedContext?.activities, requestBody.context.activities);
});

test('returns valid structured insight as a successful JSON response', async () => {
  const result = await handleStudentAnalysis(
    'Bearer valid-token',
    async () => requestBody,
    dependencies('admin', async () => validInsight),
  );

  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { success: true, data: validInsight });
});

test('uses the next configured provider when the first provider fails', async () => {
  const content = JSON.stringify({
    capabilitySummary: 'Progres numerasi mulai berkembang.',
    weakestStage: 'Identifikasi',
    bestStage: 'Observasi',
    errorPattern: 'Kesulitan menjelaskan alasan.',
    teacherRecommendation: 'Berikan latihan bertahap.',
    remedial: 'Latihan identifikasi dengan contoh.',
    enrichment: 'Tantangan kontekstual lanjutan.',
  });
  const attempted: string[] = [];
  let providerPrompt = '';
  const primary: AiProvider = {
    name: 'gemini',
    generate: async (payload) => {
      attempted.push('gemini');
      providerPrompt = payload.prompt;
      throw new Error('provider unavailable');
    },
  };
  const fallback: AiProvider = {
    name: 'groq',
    generate: async (payload): Promise<AiResponse> => {
      attempted.push('groq');
      providerPrompt = payload.prompt;
      return { provider: 'groq', content };
    },
  };
  const router = new AiRouter([primary, fallback], { info() {}, warn() {}, error() {} });
  const result = await handleStudentAnalysis(
    'Bearer valid-token',
    async () => requestBody,
    dependencies('teacher', (context, requestId) =>
      generateStudentInsight(context, {
        retryCount: 0,
        throwOnFailure: true,
        requestId,
        router,
      }),
    ),
    'student-fallback-test',
  );

  assert.deepEqual(attempted, ['gemini', 'groq']);
  assert.match(providerPrompt, /Komik 2: 35%/);
  assert.match(providerPrompt, /Masih bingung\./);
  assert.equal(result.status, 200);
  assert.equal(result.body.data?.provider, 'groq');
  assert.equal(result.body.data?.fallbackUsed, false);
});

test('maps provider failures to distinct HTTP and JSON errors', async () => {
  const cases = [
    { code: 'configuration', status: 503 },
    { code: 'invalid_api_key', status: 503 },
    { code: 'quota', status: 429 },
    { code: 'rate_limit', status: 429 },
    { code: 'timeout', status: 504 },
    { code: 'invalid_response', status: 502 },
    { code: 'provider_failure', status: 502 },
  ] as const;

  for (const { code, status } of cases) {
    const result = await handleStudentAnalysis(
      'Bearer valid-token',
      async () => requestBody,
      dependencies('teacher', async () => {
        throw new AiRouterError('redacted provider failure', [], code);
      }),
    );
    assert.equal(result.status, status);
    assert.equal(result.body.error?.code, code);
  }
});

test('rejects malformed student progress rather than analyzing invented defaults', async () => {
  const result = await handleStudentAnalysis(
    'Bearer valid-token',
    async () => ({
      ...requestBody,
      context: {
        ...requestBody.context,
        progressDocuments: [{ comicId: 2, percentage: 101 }],
      },
    }),
    dependencies('teacher', async () => validInsight),
  );

  assert.equal(result.status, 400);
  assert.equal(result.body.error?.code, 'invalid_request');
});
