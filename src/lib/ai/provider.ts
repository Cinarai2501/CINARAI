export type AiProviderName = 'gemini' | 'groq' | 'openrouter' | 'openai';

export interface AiRequestPayload {
  prompt: string;
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface AiResponse {
  provider: AiProviderName;
  content: string;
  statusCode?: number;
  raw?: unknown;
}

export interface AiProvider {
  name: AiProviderName;
  generate(payload: AiRequestPayload): Promise<AiResponse>;
}

export interface AiProviderConfig {
  apiKey?: string;
  model?: string;
  baseUrl?: string;
}

export type AiFailureCode =
  | 'quota'
  | 'rate_limit'
  | 'invalid_api_key'
  | 'timeout'
  | 'invalid_response'
  | 'provider_failure'
  | 'configuration';

export class AiProviderError extends Error {
  constructor(
    public readonly code: AiFailureCode,
    public readonly statusCode?: number,
  ) {
    super(`AI provider request failed: ${code}`);
    this.name = 'AiProviderError';
  }
}

export function createAiProviderError(
  statusCode?: number,
  responseBody?: string,
  fallbackCode: AiFailureCode = 'provider_failure',
): AiProviderError {
  if (statusCode === 401 || statusCode === 403) {
    return new AiProviderError('invalid_api_key', statusCode);
  }

  if (statusCode === 402) {
    return new AiProviderError('quota', statusCode);
  }

  if (statusCode === 408 || statusCode === 504) {
    return new AiProviderError('timeout', statusCode);
  }

  if (statusCode === 429) {
    const body = responseBody?.toLowerCase() ?? '';
    const isQuota = /quota|billing|insufficient[_ ]credits|usage limit/.test(body);
    return new AiProviderError(isQuota ? 'quota' : 'rate_limit', statusCode);
  }

  if (fallbackCode === 'invalid_response') {
    return new AiProviderError(fallbackCode, statusCode);
  }

  return new AiProviderError(fallbackCode, statusCode);
}

export function createAiProviderConfig(overrides: Partial<AiProviderConfig> = {}): AiProviderConfig {
  return {
    apiKey: overrides.apiKey,
    model: overrides.model,
    baseUrl: overrides.baseUrl,
  };
}
