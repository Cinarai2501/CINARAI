import { GeminiProvider } from './gemini';
import { GroqProvider } from './groq';
import { OpenRouterProvider } from './openrouter';
import { OpenAIProvider } from './openai';
import { AiProviderError, createAiProviderError } from './provider';
import type { AiFailureCode, AiProvider, AiProviderConfig, AiProviderName, AiRequestPayload, AiResponse } from './provider';

const PROVIDER_TIMEOUT_MS = 8_000;

const PROVIDER_ENV_KEYS: Record<AiProviderName, string> = {
  gemini: 'GEMINI_API_KEY',
  groq: 'GROQ_API_KEY',
  openrouter: 'OPENROUTER_API_KEY',
  openai: 'OPENAI_API_KEY',
};

const PROVIDER_DISPLAY_NAMES: Record<AiProviderName, string> = {
  gemini: 'Gemini',
  groq: 'Groq',
  openrouter: 'OpenRouter',
  openai: 'OpenAI',
};

export interface AiRouterLogEntry {
  requestId: string;
  provider: AiProviderName;
  status: 'success' | 'failed';
  durationMs: number;
  reason?: string;
  code?: AiFailureCode;
  statusCode?: number;
}

export class AiRouterError extends Error {
  constructor(
    message: string,
    public readonly logs: AiRouterLogEntry[],
    public readonly code: AiFailureCode,
  ) {
    super(message);
    this.name = 'AiRouterError';
  }
}

export class AiRouter {
  constructor(
    private readonly providers: AiProvider[],
    private readonly logger: Pick<Console, 'info' | 'warn' | 'error'> = console,
    private readonly timeoutMs: number = PROVIDER_TIMEOUT_MS,
  ) {}

  static createDefault(configs: Partial<Record<AiProviderName, AiProviderConfig>> = {}): AiRouter {
    const providers: AiProvider[] = [
      this.createProviderIfConfigured('gemini', configs.gemini),
      this.createProviderIfConfigured('groq', configs.groq),
      this.createProviderIfConfigured('openrouter', configs.openrouter),
      this.createProviderIfConfigured('openai', configs.openai),
    ].filter((provider): provider is AiProvider => Boolean(provider));

    return new AiRouter(providers);
  }

  private static createProviderIfConfigured(
    providerName: AiProviderName,
    config?: AiProviderConfig,
  ): AiProvider | null {
    const envKey = PROVIDER_ENV_KEYS[providerName];
    const configuredKey = config?.apiKey ?? process.env[envKey]?.trim();

    if (!configuredKey) {
      return null;
    }

    const providerConfig = { ...config, apiKey: configuredKey };

    switch (providerName) {
      case 'gemini':
        return new GeminiProvider(providerConfig);
      case 'groq':
        return new GroqProvider(providerConfig);
      case 'openrouter':
        return new OpenRouterProvider(providerConfig);
      case 'openai':
        return new OpenAIProvider(providerConfig);
    }
  }

  private generateWithTimeout(
    provider: AiProvider,
    payload: AiRequestPayload,
    timeoutMs: number,
  ): Promise<AiResponse> {
    const controller = new AbortController();

    const timeoutPromise = new Promise<never>((_, reject) => {
      const id = setTimeout(() => {
        controller.abort();
        reject(new Error(`Timeout after ${timeoutMs}ms`));
      }, timeoutMs);
      // Allow Node.js to exit even if this timer is still pending
      if (typeof id === 'object' && 'unref' in id) (id as NodeJS.Timeout).unref();
    });

    return Promise.race([provider.generate(payload), timeoutPromise]);
  }

  async generate(payload: AiRequestPayload, requestId = globalThis.crypto.randomUUID()): Promise<AiResponse> {
    const logs: AiRouterLogEntry[] = [];

    if (this.providers.length === 0) {
      this.logger.error('[AI Router] No providers configured', {
        event: 'ai_provider_attempts_exhausted',
        requestId,
        failureCategory: 'configuration',
        attemptedProviders: 0,
        durationMs: 0,
      });
      throw new AiRouterError('Seluruh layanan AI sedang tidak tersedia.', logs, 'configuration');
    }

    for (const [index, provider] of this.providers.entries()) {
      const displayName = PROVIDER_DISPLAY_NAMES[provider.name] ?? provider.name;
      const providerLabel = displayName;
      this.logger.info(`[AI Router] router -> ${providerLabel}`);
      this.logger.info(`[AI Router] Trying ${providerLabel}...`);

      const startMs = Date.now();

      try {
        const response = await this.generateWithTimeout(provider, payload, this.timeoutMs);
        if (!response?.content?.trim()) {
          throw new AiProviderError('invalid_response', response?.statusCode);
        }

        const durationMs = Date.now() - startMs;
        logs.push({
          requestId,
          provider: provider.name,
          status: 'success',
          durationMs,
          ...(response.statusCode === undefined ? {} : { statusCode: response.statusCode }),
        });
        this.logger.info('[AI Router] Provider attempt', {
          event: 'ai_provider_attempt',
          requestId,
          provider: provider.name,
          status: 'success',
          httpStatus: response.statusCode ?? null,
          failureCategory: null,
          durationMs,
        });
        this.logger.info(`[AI Router] Provider = ${providerLabel}`);
        this.logger.info('[AI Router] Status = success');
        this.logger.info(`[AI Router] Provider used = ${providerLabel}`);
        this.logger.info(`[AI Router] Response length = ${response.content.length}`);
        this.logger.info(`[AI Router] router returned provider: ${providerLabel}`);
        return response;
      } catch (error) {
        const isTimeout = error instanceof Error && error.message.startsWith('Timeout after');
        const statusCode = error instanceof AiProviderError
          ? error.statusCode
          : error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : undefined;
        const classifiedError = error instanceof AiProviderError
          ? error
          : statusCode === undefined
            ? undefined
            : createAiProviderError(statusCode, error instanceof Error ? error.message : '');
        const code = isTimeout ? 'timeout' : classifiedError?.code ?? 'provider_failure';
        const reason = isTimeout ? `Timeout after ${this.timeoutMs}ms` : `Provider request failed (${code})`;
        const durationMs = Date.now() - startMs;

        logs.push({
          requestId,
          provider: provider.name,
          status: 'failed',
          durationMs,
          reason,
          code,
          ...(statusCode === undefined ? {} : { statusCode }),
        });
        const diagnostic = {
          event: 'ai_provider_attempt',
          requestId,
          provider: provider.name,
          status: 'failed',
          httpStatus: statusCode ?? null,
          failureCategory: code,
          durationMs,
        };

        if (isTimeout) {
          this.logger.warn('[AI Router] Provider attempt', diagnostic);
          this.logger.warn(`[AI Router] Provider = ${providerLabel}`);
          this.logger.warn(`[AI Router] Elapsed = ${durationMs}ms`);
          this.logger.warn(`[AI Router] Reason = Timeout`);
          this.logger.warn(`[AI Router] Timeout after ${this.timeoutMs}ms`);
        } else {
          this.logger.error('[AI Router] Provider attempt', diagnostic);
          this.logger.error(`[AI Router] Provider = ${providerLabel}`);
          this.logger.error('[AI Router] Status = failed');
          this.logger.error(`[AI Router] HTTP Status = ${statusCode ?? 'n/a'}`);
          this.logger.error(`[AI Router] Failure code = ${code}`);
        }

        const nextProvider = this.providers[index + 1];
        if (nextProvider) {
          const nextLabel = PROVIDER_DISPLAY_NAMES[nextProvider.name] ?? nextProvider.name;
          this.logger.info(`[AI Router] Switching to ${nextLabel}...`);
        }
      }
    }

    this.logger.error('[AI Router] All providers failed.');

    const failureCodes = logs.map((entry) => entry.code);
    const code: AiFailureCode = failureCodes.every((failureCode) => failureCode === 'timeout')
      ? 'timeout'
      : failureCodes.includes('quota')
        ? 'quota'
        : failureCodes.includes('rate_limit')
          ? 'rate_limit'
          : failureCodes.includes('invalid_api_key')
            ? 'invalid_api_key'
            : failureCodes.includes('invalid_response')
              ? 'invalid_response'
              : 'provider_failure';

    throw new AiRouterError('Seluruh layanan AI sedang tidak tersedia.', logs, code);
  }
}
