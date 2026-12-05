import test from 'node:test';
import assert from 'node:assert/strict';
import { AiRouter, AiRouterError } from './router';
import { createAiProviderError } from './provider';
import type { AiProvider, AiRequestPayload, AiResponse } from './provider';

class StubProvider implements AiProvider {
  public readonly name: 'gemini' | 'groq' | 'openrouter' | 'openai';
  private readonly behavior: 'success' | 'quota' | 'timeout' | 'network' | 'rate-limit' | 'generic' | 'hang';
  private readonly content: string;
  private readonly delayMs: number;

  constructor(
    name: 'gemini' | 'groq' | 'openrouter' | 'openai',
    behavior: 'success' | 'quota' | 'timeout' | 'network' | 'rate-limit' | 'generic' | 'hang',
    content = 'ok',
    delayMs = 0,
  ) {
    this.name = name;
    this.behavior = behavior;
    this.content = content;
    this.delayMs = delayMs;
  }

  async generate(_payload: AiRequestPayload): Promise<AiResponse> {
    if (this.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.delayMs));
    }

    if (this.behavior === 'success') {
      return { provider: this.name, content: this.content };
    }

    if (this.behavior === 'hang') {
      // Never resolves — simulates a provider that hangs indefinitely
      await new Promise<never>(() => {});
    }

    throw new Error(this.behavior);
  }
}

test('fallback unit simulation tries the next provider after a quota failure', async () => {
  const attempted: string[] = [];
  const router = new AiRouter([
    {
      name: 'gemini',
      generate: async () => {
        attempted.push('gemini');
        throw createAiProviderError(429, '{"error":"quota exceeded"}');
      },
    },
    {
      name: 'groq',
      generate: async () => {
        attempted.push('groq');
        return { provider: 'groq', content: 'fallback ok', statusCode: 200 };
      },
    },
  ]);

  const response = await router.generate({ prompt: 'Halo' });

  assert.deepEqual(attempted, ['gemini', 'groq']);
  assert.equal(response.provider, 'groq');
  assert.equal(response.content, 'fallback ok');
  assert.equal(response.statusCode, 200);
});

test('emits safe provider diagnostics with status, category, and duration for each attempt', async () => {
  const diagnostics: Array<Record<string, unknown>> = [];
  const logger = {
    info: (...args: unknown[]) => {
      if (args[0] === '[AI Router] Provider attempt') diagnostics.push(args[1] as Record<string, unknown>);
    },
    warn() {},
    error: (...args: unknown[]) => {
      if (args[0] === '[AI Router] Provider attempt') diagnostics.push(args[1] as Record<string, unknown>);
    },
  };
  const router = new AiRouter(
    [
      {
        name: 'gemini',
        generate: async () => {
          throw createAiProviderError(429, '{"error":"quota exceeded"}');
        },
      },
      {
        name: 'groq',
        generate: async () => ({ provider: 'groq', content: 'ok', statusCode: 200 }),
      },
    ],
    logger,
  );

  const requestId = 'diagnostic-request-1';
  await router.generate({ prompt: 'Synthetic diagnostic request' }, requestId);

  assert.deepEqual(diagnostics.map(({ provider, status, httpStatus, failureCategory }) => ({
    provider,
    status,
    httpStatus,
    failureCategory,
  })), [
    { provider: 'gemini', status: 'failed', httpStatus: 429, failureCategory: 'quota' },
    { provider: 'groq', status: 'success', httpStatus: 200, failureCategory: null },
  ]);
  assert.ok(diagnostics.every((entry) => entry.requestId === requestId));
  assert.ok(diagnostics.every(({ durationMs }) => typeof durationMs === 'number' && durationMs >= 0));
  assert.ok(diagnostics.every((entry) => !JSON.stringify(entry).includes('quota exceeded')));
});

test('skips providers that do not have an API key configured', () => {
  const previousEnv = {
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GROQ_API_KEY: process.env.GROQ_API_KEY,
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
  };

  process.env.GEMINI_API_KEY = 'gemini-key';
  delete process.env.GROQ_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  delete process.env.OPENAI_API_KEY;

  try {
    const router = AiRouter.createDefault();
    const providers = (router as unknown as { providers: AiProvider[] }).providers;

    assert.deepEqual(providers.map((provider) => provider.name), ['gemini']);
  } finally {
    Object.entries(previousEnv).forEach(([key, value]) => {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    });
  }
});

test('createDefault uses the requested provider priority order', () => {
  const previousEnv = {
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GROQ_API_KEY: process.env.GROQ_API_KEY,
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
  };

  process.env.GEMINI_API_KEY = 'gemini-key';
  process.env.OPENAI_API_KEY = 'openai-key';
  process.env.GROQ_API_KEY = 'groq-key';
  process.env.OPENROUTER_API_KEY = 'openrouter-key';

  try {
    const router = AiRouter.createDefault();
    const providers = (router as unknown as { providers: AiProvider[] }).providers;

    assert.deepEqual(providers.map((provider) => provider.name), ['gemini', 'groq', 'openrouter', 'openai']);
  } finally {
    Object.entries(previousEnv).forEach(([key, value]) => {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    });
  }
});

test('classifies provider quota, rate limit, and invalid-key failures without retaining response details', () => {
  const quotaError = createAiProviderError(429, '{"error":"quota exceeded"}');
  const rateLimitError = createAiProviderError(429, '{"error":"too many requests"}');
  const invalidKeyError = createAiProviderError(401, '{"error":"invalid API key"}');

  assert.equal(quotaError.code, 'quota');
  assert.equal(rateLimitError.code, 'rate_limit');
  assert.equal(invalidKeyError.code, 'invalid_api_key');
  assert.equal(quotaError.message.includes('quota exceeded'), false);
  assert.equal(invalidKeyError.message.includes('invalid API key'), false);
});

test('marks empty provider content as an invalid response', async () => {
  const router = new AiRouter(
    [{ name: 'gemini', generate: async () => ({ provider: 'gemini', content: '  ' }) }],
    { info() {}, warn() {}, error() {} },
  );

  await assert.rejects(
    () => router.generate({ prompt: 'Halo' }),
    (error: unknown) => error instanceof AiRouterError && error.code === 'invalid_response',
  );
});

test('returns a friendly error when every provider fails', async () => {
  const router = new AiRouter([
    new StubProvider('gemini', 'timeout'),
    new StubProvider('groq', 'network'),
    new StubProvider('openrouter', 'rate-limit'),
    new StubProvider('openai', 'generic'),
  ]);

  await assert.rejects(
    () => router.generate({ prompt: 'Halo' }),
    (error: unknown) => {
      assert.ok(error instanceof AiRouterError);
      assert.match(error.message, /seluruh layanan ai sedang tidak tersedia/i);
      assert.equal(error.logs.length, 4);
      return true;
    },
  );
});

test('falls back to next provider when first provider times out', async () => {
  // Use a very short timeout so the test runs fast
  const SHORT_TIMEOUT = 80;
  const router = new AiRouter(
    [
      // hangs indefinitely — will be killed by timeout
      new StubProvider('gemini', 'hang'),
      new StubProvider('openai', 'success', 'fallback after timeout'),
    ],
    console,
    SHORT_TIMEOUT,
  );

  const response = await router.generate({ prompt: 'Halo' });

  assert.equal(response.provider, 'openai');
  assert.equal(response.content, 'fallback after timeout');
});

test('logs timeout with provider name, elapsed time, and reason', async () => {
  const SHORT_TIMEOUT = 80;
  const logs: Array<{ level: string; args: unknown[] }> = [];
  const mockLogger = {
    info:  (...args: unknown[]) => logs.push({ level: 'info',  args }),
    warn:  (...args: unknown[]) => logs.push({ level: 'warn',  args }),
    error: (...args: unknown[]) => logs.push({ level: 'error', args }),
  };

  const router = new AiRouter(
    [
      new StubProvider('gemini', 'hang'),
      new StubProvider('groq', 'success', 'ok'),
    ],
    mockLogger,
    SHORT_TIMEOUT,
  );

  await router.generate({ prompt: 'Halo' });

  const warnMessages = logs.filter((l) => l.level === 'warn').map((l) => String(l.args[0]));
  assert.ok(warnMessages.some((m) => m.includes('Timeout')), 'Expected a Timeout warn log');
  assert.ok(warnMessages.some((m) => m.includes('Gemini')), 'Expected provider name in warn log');
  assert.ok(warnMessages.some((m) => m.includes('Elapsed')), 'Expected elapsed time in warn log');
});

test('throws AiRouterError when all providers time out', async () => {
  const SHORT_TIMEOUT = 80;
  const router = new AiRouter(
    [
      new StubProvider('gemini',     'hang'),
      new StubProvider('openai',     'hang'),
      new StubProvider('groq',       'hang'),
      new StubProvider('openrouter', 'hang'),
    ],
    console,
    SHORT_TIMEOUT,
  );

  await assert.rejects(
    () => router.generate({ prompt: 'Halo' }),
    (error: unknown) => {
      assert.ok(error instanceof AiRouterError);
      assert.match(error.message, /seluruh layanan ai sedang tidak tersedia/i);
      assert.equal(error.logs.length, 4);
      assert.ok(
        error.logs.every((l) => l.reason?.startsWith('Timeout after')),
        'All log entries should have a Timeout reason',
      );
      return true;
    },
  );
});
