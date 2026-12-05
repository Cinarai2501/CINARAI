import { createAiProviderError } from './provider';
import type { AiProvider, AiProviderConfig, AiRequestPayload, AiResponse } from './provider';

export class GeminiProvider implements AiProvider {
  public readonly name = 'gemini' as const;

  constructor(private readonly config: AiProviderConfig = {}) {}

  async generate(payload: AiRequestPayload): Promise<AiResponse> {
    const apiKey = this.config.apiKey?.trim();
    console.warn('[AI Provider] Trying Gemini...');
    console.warn(`[AI Provider] API Key = ${apiKey ? 'FOUND' : 'NOT FOUND'}`);

    if (!apiKey) {
      throw createAiProviderError(undefined, undefined, 'configuration');
    }

    try {
      console.warn('[AI Provider] Request sent');
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${this.config.model ?? 'gemini-2.0-flash'}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [{ text: `${payload.systemPrompt ? `${payload.systemPrompt}\n\n` : ''}${payload.prompt}` }],
              },
            ],
            generationConfig: {
              temperature: payload.temperature ?? 0.7,
              maxOutputTokens: payload.maxTokens ?? 220,
            },
          }),
        },
      );

      console.warn('[AI Provider] Response received');
      console.warn(`[AI Provider] Status Code = ${response.status}`);

      const rawBody = await response.text();

      if (!response.ok) {
        throw createAiProviderError(response.status, rawBody);
      }

      let data: unknown;
      try {
        data = JSON.parse(rawBody) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
      } catch {
        throw createAiProviderError(undefined, undefined, 'invalid_response');
      }

      console.warn('[AI Provider] Parsing Result = success');
      const parsed = data as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
      const content = parsed.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('').trim();

      if (!content) {
        throw createAiProviderError(undefined, undefined, 'invalid_response');
      }

      console.warn('[AI Provider] Success');
      return {
        provider: this.name,
        content,
        raw: parsed,
      };
    } catch (error) {
      console.error('[AI Provider] Gemini request failed');
      throw error;
    }
  }
}
