import {
  createRunbook, getRunbooks, getRunbook, updateRunbook, deleteRunbook,
  addServerToRunbook, updateServerSequence, updateServerStatus, removeServer,
  toggleChecklistItem, addTeamMember, removeTeamMember, getPatchStats,
  getInfraByPlatform, backfillChecklists
} from '$lib/memory.js';

export async function GET({ url }) {
  try {
    const action = url.searchParams.get('action');

    if (action === 'stats') {
      const stats = await getPatchStats();
      return json(stats);
    }

    if (action === 'runbook') {
      const id = url.searchParams.get('id');
      if (!id) return json({ error: 'id required' }, 400);
      const rb = await getRunbook(Number(id));
      if (!rb) return json({ error: 'Not found' }, 404);
      return json(rb);
    }

    if (action === 'inventory') {
      const platform = url.searchParams.get('platform') || 'azure';
      const infra = await getInfraByPlatform(platform);
      const servers = infra.filter(i =>
        ['VM','vm','VirtualMachine','virtualmachine'].includes(i.resource_type)
      );
      return json({ servers });
    }

    if (action === 'fix_checklists') {
      const count = await backfillChecklists();
      return json({ success: true, fixed: count });
    }

    // Default: list all runbooks
    const runbooks = await getRunbooks();
    return json({ runbooks });

  } catch (e) {
    console.error('Patch GET error:', e);
    return json({ error: e.message }, 500);
  }
}

export async function POST({ request }) {
  try {
    const body = await request.json();
    const { action } = body;

    if (action === 'create_runbook') {
      const id = await createRunbook(body.data);
      return json({ success: true, id });
    }

    if (action === 'update_runbook') {
      await updateRunbook(body.id, body.data);
      return json({ success: true });
    }

    if (action === 'delete_runbook') {
      await deleteRunbook(body.id);
      return json({ success: true });
    }

    if (action === 'add_server') {
      const id = await addServerToRunbook(body.runbook_id, body.data);
      return json({ success: true, id });
    }

    if (action === 'update_server_status') {
      await updateServerStatus(body.server_id, body.status);
      return json({ success: true });
    }

    if (action === 'update_server_sequence') {
      await updateServerSequence(body.server_id, body.sequence_no);
      return json({ success: true });
    }

    if (action === 'remove_server') {
      await removeServer(body.server_id);
      return json({ success: true });
    }

    if (action === 'toggle_checklist') {
      await toggleChecklistItem(body.checklist_id, body.checked, body.checked_by);
      return json({ success: true });
    }

    if (action === 'add_team_member') {
      await addTeamMember(body.runbook_id, body.data);
      return json({ success: true });
    }

    if (action === 'remove_team_member') {
      await removeTeamMember(body.member_id);
      return json({ success: true });
    }

    return json({ error: 'Unknown action' }, 400);

  } catch (e) {
    console.error('Patch POST error:', e);
    return json({ error: e.message }, 500);
  }
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}
