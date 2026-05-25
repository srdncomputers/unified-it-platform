// hooks.server.js — minimal version for Vercel
// Auth is handled client-side via Supabase JS SDK
// SSR is disabled on all routes (ssr = false in +page.js)

export async function handle({ event, resolve }) {
  return resolve(event);
}
