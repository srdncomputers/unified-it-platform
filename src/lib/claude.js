/**
 * claude.js — AI caller supporting BYOK (user's own API key)
 * Falls back to env ANTHROPIC_API_KEY if set (for local dev)
 * On Vercel: uses the key passed in per-request
 */

// Current best model
export const CLAUDE_MODEL = 'claude-sonnet-4-6';

/**
 * Calls the Anthropic API with automatic retry on 529 overload errors.
 * @param {object} body - The request body for the Anthropic API
 * @param {function} send - Optional SSE send function for status updates
 * @param {number} maxRetries - Max retry attempts
 * @param {string} apiKey - User's own API key (BYOK)
 */
export async function callClaude(body, send = null, maxRetries = 4, apiKey = null) {
  // Resolve API key — BYOK first, then env var for local dev
  let key = apiKey;
  if (!key) {
    try {
      const { env } = await import('$env/dynamic/private');
      key = env.ANTHROPIC_API_KEY;
    } catch {
      // $env not available in some contexts — ok
    }
  }

  if (!key) {
    throw new Error('No API key available. Please add your Claude API key in Settings.');
  }

  const delays = [3000, 6000, 12000, 24000];

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify(body)
    });

    const data = await res.json();

    if (res.status === 529 || data?.error?.type === 'overloaded_error') {
      if (attempt < maxRetries) {
        const wait = delays[attempt];
        if (send) send('status', { icon:'⏳', text:`API busy — retrying in ${wait/1000}s... (${attempt+1}/${maxRetries})` });
        await new Promise(r => setTimeout(r, wait));
        continue;
      }
      throw new Error('Anthropic API is temporarily overloaded. Please try again in a minute.');
    }

    if (res.status === 401) throw new Error('Invalid API key. Please check your key in Settings.');
    if (res.status === 429) throw new Error('API rate limit reached. Please wait a moment and try again.');
    if (!res.ok) console.error(`Anthropic API error ${res.status}:`, JSON.stringify(data));

    return data;
  }
}
