import test from 'node:test';
import assert from 'node:assert/strict';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AiRouter, AiRouterError } from '@/lib/ai/router';
import { ClassRecommendations } from '@/app/dashboard/guru/ai/AiAssistantPanel';
import { readClassAnalysisResponse } from '@/app/dashboard/guru/ai/classAnalysisResponse';
import { handleClassAnalysis } from './handler';
import type { AiProvider, AiRequestPayload, AiResponse } from '@/lib/ai/provider';

const requestBody = {
  students: [{ displayName: 'Ayu', averageProgress: 35 }],
  comicCount: 4,
};

function dependencies(
  role: string,
  generate: (payload: AiRequestPayload, requestId: string) => Promise<AiResponse>,
) {
  return {
    configured: true,
    verifyIdToken: async (token: string) => token === 'valid-token' ? { uid: 'user-1' } : null,
    getRole: async () => role,
    generate,
  };
}

const successfulResponse = {
  provider: 'gemini' as const,
  content: JSON.stringify({
    summary: 'Kelas berkembang.',
    laggingStudents: ['Ayu'],
    recommendations: ['Berikan latihan bertahap.'],
  }),
};

test('rejects class analysis requests without a Firebase ID token', async () => {
  const result = await handleClassAnalysis(
    null,
    async () => requestBody,
    dependencies('teacher', async () => successfulResponse),
  );

  assert.equal(result.status, 401);
  assert.equal(result.body.success, false);
  assert.equal(result.body.error?.code, 'unauthorized');
});

test('rejects an invalid Firebase ID token', async () => {
  const result = await handleClassAnalysis(
    'Bearer invalid-token',
    async () => requestBody,
    dependencies('teacher', async () => successfulResponse),
  );

  assert.equal(result.status, 401);
  assert.equal(result.body.error?.code, 'unauthorized');
});

test('rejects a valid token when the Firestore role is not a teacher', async () => {
  const result = await handleClassAnalysis(
    'Bearer valid-token',
    async () => requestBody,
    dependencies('student', async () => successfulResponse),
  );

  assert.equal(result.status, 403);
  assert.equal(result.body.error?.code, 'forbidden');
});

test('reports server configuration failure separately from missing authentication', async () => {
  const result = await handleClassAnalysis(
    'Bearer valid-token',
    async () => requestBody,
    { ...dependencies('teacher', async () => successfulResponse), configured: false },
  );

  assert.equal(result.status, 503);
  assert.equal(result.body.error?.code, 'configuration');
});

test('returns a successful JSON envelope for a valid teacher request', async () => {
  const result = await handleClassAnalysis(
    'Bearer valid-token',
    async () => requestBody,
    dependencies('teacher', async () => successfulResponse),
  );

  assert.equal(result.status, 200);
  assert.deepEqual(result.body.data, {
    summary: 'Kelas berkembang.',
    laggingStudents: ['Ayu'],
    recommendations: ['Berikan latihan bertahap.'],
    provider: 'gemini',
  });
});

test('returns the fallback provider response after the first provider fails', async () => {
  const failedProvider: AiProvider = {
    name: 'gemini',
    generate: async () => {
      throw new Error('provider unavailable');
    },
  };
  const fallbackProvider: AiProvider = {
    name: 'groq',
    generate: async () => ({
      provider: 'groq',
      content: successfulResponse.content,
    }),
  };
  const router = new AiRouter(
    [failedProvider, fallbackProvider],
    { info() {}, warn() {}, error() {} },
  );
  const result = await handleClassAnalysis(
    'Bearer valid-token',
    async () => requestBody,
    dependencies('teacher', (payload, requestId) => router.generate(payload, requestId)),
    'fallback-test-request',
  );

  assert.equal(result.status, 200);
  assert.equal(result.body.data?.provider, 'groq');
});

test('maps provider failure categories to distinct HTTP statuses and JSON codes', async () => {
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
    const result = await handleClassAnalysis(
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

test('class panel renders data from a successful server response', async () => {
  const insight = await readClassAnalysisResponse({
    ok: true,
    json: async () => ({
      success: true,
      data: {
        summary: 'Kelas berkembang.',
        laggingStudents: ['Ayu'],
        recommendations: ['Berikan latihan bertahap.'],
        provider: 'gemini',
      },
    }),
  });

  assert.equal(insight.summary, 'Kelas berkembang.');
  assert.deepEqual(insight.laggingStudents, ['Ayu']);
  assert.deepEqual(insight.recommendations, ['Berikan latihan bertahap.']);

  Object.assign(globalThis, { React });
  const markup = renderToStaticMarkup(createElement(ClassRecommendations, {
    insight,
    loading: false,
    error: null,
    canAnalyze: true,
    onAnalyze: () => {},
  }));
  assert.match(markup, /Kelas berkembang\./);
  assert.match(markup, /Berikan latihan bertahap\./);
  assert.match(markup, /Ayu/);
});

test('reports invalid server JSON without exposing a parser error in the UI', async () => {
  await assert.rejects(
    () => readClassAnalysisResponse({
      ok: true,
      json: async () => {
        throw new SyntaxError('unexpected provider response');
      },
    }),
    /Respons layanan AI tidak valid/,
  );
});

test('rejects malformed success data before it can reach the class panel', async () => {
  await assert.rejects(
    () => readClassAnalysisResponse({
      ok: true,
      json: async () => ({
        success: true,
        data: { summary: 'Kelas berkembang.', laggingStudents: null, recommendations: [] },
      }),
    }),
    /Analisis kelas gagal diproses/,
  );
});
