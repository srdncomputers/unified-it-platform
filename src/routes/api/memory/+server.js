import { json } from '@sveltejs/kit';
import { getToken, getUserId, getPlatformStats, getKnowledge, saveKnowledge, deleteKnowledge, getConversations, getInfraByPlatform, getActions, getLatestAssessment } from '$lib/memory.js';

export async function GET({ url, request }) {
  try {
    const token  = getToken(request);
    const userId = await getUserId(request);
    const type     = url.searchParams.get('type') || 'stats';
    const platform = url.searchParams.get('platform') || 'azure';
    switch(type) {
      case 'stats':          return json(await getPlatformStats(platform, userId, token));
      case 'knowledge':      return json(await getKnowledge(platform, userId, token));
      case 'conversations':  return json(await getConversations(platform, 20, userId, token));
      case 'infrastructure': return json(await getInfraByPlatform(platform, userId, token));
      case 'actions':        return json(await getActions(platform, 50, userId, token));
      case 'assessment':     return json(await getLatestAssessment(platform, userId, token));
      default:               return json({ error:'Unknown type' }, { status: 400 });
    }
  } catch(e) { return json({ error: e.message }, { status: 500 }); }
}

export async function POST({ request }) {
  try {
    const token  = getToken(request);
    const userId = await getUserId(request);
    const body   = await request.json();
    if (body.action === 'add_knowledge') {
      await saveKnowledge(body.platform||'global', body.category, body.title, body.content, body.priority||'normal', userId, token);
      return json({ success: true });
    }
    if (body.action === 'delete_knowledge') {
      await deleteKnowledge(body.id, userId, token);
      return json({ success: true });
    }
    return json({ error: 'Unknown action' }, { status: 400 });
  } catch(e) { return json({ error: e.message }, { status: 500 }); }
}
