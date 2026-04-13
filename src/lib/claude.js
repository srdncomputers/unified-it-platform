import { env } from '$env/dynamic/private';

/**
 * Calls the Anthropic API with automatic retry on 529 overload errors.
 * Retries up to 4 times with exponential backoff: 3s, 6s, 12s, 24s
 */
export async function callClaude(body, send = null, maxRetries = 4) {
  const delays = [3000, 6000, 12000, 24000];

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify(body)
    });

    const data = await res.json();

    // 529 overloaded — retry with backoff
    if (res.status === 529 || data?.error?.type === 'overloaded_error') {
      if (attempt < maxRetries) {
        const wait = delays[attempt];
        const secs = wait / 1000;
        if (send) send('status', { icon: '⏳', text: `API busy — retrying in ${secs}s... (attempt ${attempt + 1}/${maxRetries})` });
        await new Promise(r => setTimeout(r, wait));
        continue;
      }
      throw new Error('Anthropic API is temporarily overloaded. Please try again in a minute.');
    }

    // 401 — bad API key
    if (res.status === 401) {
      throw new Error('Invalid API key. Please check your ANTHROPIC_API_KEY in the .env file.');
    }

    // 429 — rate limit
    if (res.status === 429) {
      throw new Error('API rate limit reached. Please wait a moment and try again.');
    }

    // Log unexpected errors for debugging
    if (!res.ok) {
      console.error(`Anthropic API error ${res.status}:`, JSON.stringify(data));
    }

    return data;
  }
}

// Current best model — update here to change across all agents
export const CLAUDE_MODEL = 'claude-sonnet-4-6';
