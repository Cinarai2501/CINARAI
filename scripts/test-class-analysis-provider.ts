const endpoint = process.env.CLASS_ANALYSIS_URL ?? 'http://localhost:3000/api/ai/class-analysis';
const idToken = process.env.CLASS_ANALYSIS_ID_TOKEN;

if (!idToken) {
  console.error('Set CLASS_ANALYSIS_ID_TOKEN to a valid Firebase ID token before running this live diagnostic.');
  process.exitCode = 1;
} else {
  const startedAt = performance.now();
  let response: Response | null = null;

  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        students: [{ displayName: 'Synthetic diagnostic learner', averageProgress: 50 }],
        comicCount: 1,
      }),
    });
  } catch {
    console.error('Live class-analysis request failed before receiving an HTTP response.');
    process.exitCode = 1;
  }

  if (response) {
    const diagnosticId = response.headers.get('X-AI-Diagnostic-ID');
    let result: unknown;
    let validJson = true;
    try {
      result = await response.json();
    } catch {
      console.error(`Live class-analysis endpoint returned non-JSON (HTTP ${response.status}).`);
      process.exitCode = 1;
      validJson = false;
    }

    if (validJson) {
      const body = result && typeof result === 'object'
        ? result as {
            success?: boolean;
            data?: { summary?: unknown; laggingStudents?: unknown; recommendations?: unknown; provider?: unknown };
            error?: { code?: unknown };
          }
        : null;

      if (!response.ok || body?.success !== true) {
        const knownCodes = new Set([
          'unauthorized',
          'forbidden',
          'configuration',
          'quota',
          'rate_limit',
          'invalid_api_key',
          'timeout',
          'invalid_response',
          'provider_failure',
          'invalid_request',
          'internal_error',
        ]);
        const rawCode = body?.error?.code;
        const code = typeof rawCode === 'string' && knownCodes.has(rawCode) ? rawCode : 'unknown';
        console.error(
          `Live class-analysis failed (HTTP ${response.status}; code ${code}; diagnostic ${diagnosticId ?? 'unavailable'}).`,
        );
        process.exitCode = 1;
      } else {
        const data = body.data;
        const validResult =
          typeof data?.summary === 'string' &&
          Array.isArray(data.laggingStudents) &&
          data.laggingStudents.every((student) => typeof student === 'string') &&
          Array.isArray(data.recommendations) &&
          data.recommendations.every((recommendation) => typeof recommendation === 'string') &&
          typeof data.provider === 'string';

        if (!validResult) {
          console.error('Live class-analysis returned HTTP success with an invalid analysis payload.');
          process.exitCode = 1;
        } else {
          console.info(
            `Live provider request succeeded (HTTP ${response.status}; provider ${data.provider}; ${Math.round(performance.now() - startedAt)}ms; diagnostic ${diagnosticId ?? 'unavailable'}).`,
          );
          console.info('Filter server logs by diagnostic ID to verify fallback attempts, HTTP statuses, failure categories, and durations.');
        }
      }
    }
  }
}
