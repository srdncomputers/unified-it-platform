import { json } from '@sveltejs/kit';
import { getPlatformStats, getKnowledge, saveKnowledge, deleteKnowledge, getConversations, getInfraByPlatform, getActions, getLatestAssessment, getDB } from '$lib/memory.js';

async function getUserId(request) {
  const auth = request.headers.get('authorization') || '';
  const token = auth.replace('Bearer ', '').trim();
  if (!token) return null;
  const sb = getDB();
  const { data: { user } } = await sb.auth.getUser(token);
  return user?.id || null;
}

export async function GET({ url, request }) {
  try {
    const userId = await getUserId(request);
    const type     = url.searchParams.get('type') || 'stats';
    const platform = url.searchParams.get('platform') || 'azure';
    switch(type) {
      case 'stats':          return json(await getPlatformStats(platform, userId));
      case 'knowledge':      return json(await getKnowledge(platform, userId));
      case 'conversations':  return json(await getConversations(platform, 20, userId));
      case 'infrastructure': return json(await getInfraByPlatform(platform, userId));
      case 'actions':        return json(await getActions(platform, 50, userId));
      case 'assessment':     return json(await getLatestAssessment(platform, userId));
      default:               return json({ error:'Unknown type' }, { status: 400 });
    }
  } catch(e) { return json({ error: e.message }, { status: 500 }); }
}

export async function POST({ request }) {
  try {
    const userId = await getUserId(request);
    const body = await request.json();
    if (body.action === 'add_knowledge') {
      await saveKnowledge(body.platform||'global', body.category, body.title, body.content, body.priority||'normal', userId);
      return json({ success: true });
    }
    if (body.action === 'delete_knowledge') {
      await deleteKnowledge(body.id, userId);
      return json({ success: true });
    }
    return json({ error: 'Unknown action' }, { status: 400 });
  } catch(e) { return json({ error: e.message }, { status: 500 }); }
}
