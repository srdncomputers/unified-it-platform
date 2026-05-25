import { createClient } from '@supabase/supabase-js';
import { redirect } from '@sveltejs/kit';

const SUPABASE_URL  = 'https://bjmfqjypqysegvajpvui.supabase.co';
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJqbWZxanlwcXlzZWd2YWpwdnVpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1ODYwMTQsImV4cCI6MjA5NTE2MjAxNH0.JbL4437VmiMCKD8K36LTvukypeLUqPKPpvATWXqsiw0';

export async function handle({ event, resolve }) {
  // Create per-request Supabase client using cookies
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON, {
    auth: {
      detectSessionInUrl: false,
      persistSession: false,
    },
    global: {
      headers: {
        cookie: event.request.headers.get('cookie') ?? ''
      }
    }
  });

  // Get session
  const { data: { session } } = await supabase.auth.getSession();

  // Attach to locals for use in load functions
  event.locals.session = session;
  event.locals.user     = session?.user ?? null;

  const publicRoutes = ['/login'];
  const isPublic     = publicRoutes.some(r => event.url.pathname.startsWith(r));
  const isApi        = event.url.pathname.startsWith('/api');

  // Redirect to login if not authenticated
  if (!session && !isPublic && !isApi) {
    throw redirect(303, '/login');
  }

  // Redirect to dashboard if already logged in
  if (session && event.url.pathname === '/login') {
    throw redirect(303, '/');
  }

  return resolve(event);
}
