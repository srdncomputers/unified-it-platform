import { json } from '@sveltejs/kit';
import { getPlatformStats, getKnowledge, saveKnowledge, deleteKnowledge, getConversations, getInfraByPlatform, getActions, getLatestAssessment } from '$lib/memory.js';

export async function GET({ url }) {
  try {
    const type     = url.searchParams.get('type') || 'stats';
    const platform = url.searchParams.get('platform') || 'azure';
    switch(type) {
      case 'stats':         return json(await getPlatformStats(platform));
      case 'knowledge':     return json(await getKnowledge(platform));
      case 'conversations': return json(await getConversations(platform, 20));
      case 'infrastructure':return json(await getInfraByPlatform(platform));
      case 'actions':       return json(await getActions(platform, 50));
      case 'assessment':    return json(await getLatestAssessment(platform));
      default:              return json({error:'Unknown type'},{status:400});
    }
  } catch(e) { return json({error:e.message},{status:500}); }
}

export async function POST({ request }) {
  try {
    const body = await request.json();
    if (body.action==='add_knowledge') {
      await saveKnowledge(body.platform||'global', body.category, body.title, body.content, body.priority||'normal');
      return json({success:true});
    }
    if (body.action==='delete_knowledge') {
      await deleteKnowledge(body.id);
      return json({success:true});
    }
    return json({error:'Unknown action'},{status:400});
  } catch(e) { return json({error:e.message},{status:500}); }
}
