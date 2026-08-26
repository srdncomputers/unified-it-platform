import { json } from '@sveltejs/kit';
import { getDB } from '$lib/memory.js';

// Debug endpoint — tells us exactly what the server sees
export async function GET({ request }) {
  const auth = request.headers.get('authorization') || '';
  const token = auth.replace('Bearer ', '').trim();
  
  let userId = null;
  let userEmail = null;
  let connectors = [];
  let error = null;

  if (token) {
    try {
      const sb = getDB();
      const { data: { user }, error: authErr } = await sb.auth.getUser(token);
      if (authErr) error = authErr.message;
      userId = user?.id;
      userEmail = user?.email;

      if (userId) {
        const { data, error: dbErr } = await sb
          .from('cloud_accounts')
          .select('id, provider, label, status')
          .eq('user_id', userId);
        if (dbErr) error = dbErr.message;
        connectors = data || [];
      }
    } catch(e) {
      error = e.message;
    }
  }

  return json({
    hasToken: !!token,
    tokenLength: token.length,
    userId,
    userEmail,
    connectors,
    error
  });
}
