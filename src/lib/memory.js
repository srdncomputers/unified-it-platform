// memory.js — Supabase backend (replaces sql.js SQLite)
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL  = 'https://lhqibksqvagjdttxarkb.supabase.co';
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxocWlia3NxdmFnamR0dHhhcmtiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc2NDYzMzEsImV4cCI6MjEwMzIyMjMzMX0.8KSePeABCMUl08xniO3euDPwp8zA2n7A2VejqQv2IWM';

let _sb = null;
export function getDB() {
  if (!_sb) _sb = createClient(SUPABASE_URL, SUPABASE_ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: { transport: undefined }   // suppress Node.js WebSocket warning on Vercel
  });
  return _sb;
}

async function uid(authHeader = null) {
  const sb = getDB();
  if (authHeader) {
    const { data: { user } } = await sb.auth.getUser(authHeader.replace('Bearer ', ''));
    return user?.id || null;
  }
  const { data: { user } } = await sb.auth.getUser();
  return user?.id || null;
}

// ── Connectors ────────────────────────────────────────
export async function getConnector(platform, userId) {
  const sb = getDB(); const u = userId || await uid(); if (!u) return null;
  const { data } = await sb.from('cloud_accounts').select('*').eq('user_id', u).eq('provider', platform).order('created_at').limit(1).maybeSingle();
  if (!data) return null;
  return { id: data.id, platform: data.provider, name: data.label, status: data.status, credentials: data.credentials ? JSON.stringify(data.credentials) : '{}', connected_at: data.updated_at, last_scan: data.last_scanned };
}

export async function getAllConnectors(userId) {
  const sb = getDB(); const u = userId || await uid(); if (!u) return [];
  const { data } = await sb.from('cloud_accounts').select('id, provider, label, status, updated_at, last_scanned').eq('user_id', u).order('provider');
  return (data || []).map(d => ({ id: d.id, platform: d.provider, name: d.label, status: d.status, connected_at: d.updated_at, last_scan: d.last_scanned }));
}

export async function saveConnector(platform, name, credentials, status = 'connected', userId) {
  const sb = getDB(); const u = userId || await uid(); if (!u) return;
  const creds = typeof credentials === 'string' ? JSON.parse(credentials) : credentials;
  const { data: ex } = await sb.from('cloud_accounts').select('id').eq('user_id', u).eq('provider', platform).limit(1).maybeSingle();
  if (ex) await sb.from('cloud_accounts').update({ label: name, credentials: creds, status, updated_at: new Date().toISOString() }).eq('id', ex.id);
  else     await sb.from('cloud_accounts').insert({ user_id: u, provider: platform, label: name, credentials: creds, status });
}

export async function updateConnectorStatus(platform, status, userId) {
  const sb = getDB(); const u = userId || await uid(); if (!u) return;
  await sb.from('cloud_accounts').update({ status, updated_at: new Date().toISOString() }).eq('user_id', u).eq('provider', platform);
}

export async function getCredentials(platform, userId) {
  const c = await getConnector(platform, userId);
  return c?.credentials ? JSON.parse(c.credentials) : null;
}

// ── Infrastructure ────────────────────────────────────
export async function upsertInfra(platform, type, name, rg, location, size, status, props, userId, accountId) {
  const sb = getDB(); const u = userId || await uid(); if (!u) return;
  let accId = accountId;
  if (!accId) {
    const { data } = await sb.from('cloud_accounts').select('id').eq('user_id', u).eq('provider', platform).limit(1).maybeSingle();
    accId = data?.id;
  }
  if (!accId) return;
  const { data: ex } = await sb.from('infrastructure').select('id').eq('user_id', u).eq('account_id', accId).eq('resource_type', type).eq('name', name).maybeSingle();
  const payload = { user_id: u, account_id: accId, provider: platform, resource_type: type, name, resource_group: rg || '', location: location || '', size: size || '', status: status || '', properties: props || {}, last_updated: new Date().toISOString() };
  if (ex) await sb.from('infrastructure').update(payload).eq('id', ex.id);
  else     await sb.from('infrastructure').insert(payload);
}

export async function getInfraByPlatform(platform, userId, accountId) {
  const sb = getDB(); const u = userId || await uid(); if (!u) return [];
  let q = sb.from('infrastructure').select('*').eq('user_id', u).eq('provider', platform);
  if (accountId) q = q.eq('account_id', accountId);
  const { data } = await q.order('resource_type').order('name');
  return (data || []).map(d => ({ ...d, properties: typeof d.properties === 'string' ? JSON.parse(d.properties) : d.properties }));
}

export async function clearInfraByPlatform(platform, userId) {
  const sb = getDB(); const u = userId || await uid(); if (!u) return;
  await sb.from('infrastructure').delete().eq('user_id', u).eq('provider', platform);
}

// ── Knowledge Base ────────────────────────────────────
export async function saveKnowledge(platform, category, title, content, priority = 'normal', userId) {
  const sb = getDB(); const u = userId || await uid(); if (!u) return;
  await sb.from('knowledge_base').insert({ user_id: u, provider: platform, category, title, content, priority });
}

export async function getKnowledge(platform, userId) {
  const sb = getDB(); const u = userId || await uid(); if (!u) return [];
  const { data } = await sb.from('knowledge_base').select('*').eq('user_id', u).or(`provider.eq.${platform},provider.eq.global`).order('created_at');
  return data || [];
}

export async function deleteKnowledge(id, userId) {
  const sb = getDB();
  await sb.from('knowledge_base').delete().eq('id', id);
}

// ── Conversations ─────────────────────────────────────
export async function saveConversation(platform, userMsg, agentResponse, userId, accountId) {
  const sb = getDB(); const u = userId || await uid(); if (!u) return;
  await sb.from('conversations').insert({ user_id: u, account_id: accountId || null, provider: platform, user_msg: userMsg, agent_resp: agentResponse });
}

export async function getConversations(platform, limit = 8, userId, accountId) {
  const sb = getDB(); const u = userId || await uid(); if (!u) return [];
  let q = sb.from('conversations').select('*').eq('user_id', u).eq('provider', platform);
  if (accountId) q = q.eq('account_id', accountId);
  const { data } = await q.order('created_at', { ascending: false }).limit(limit);
  return (data || []).map(d => ({ id: d.id, platform: d.provider, user_message: d.user_msg, agent_response: d.agent_resp, created_at: d.created_at })).reverse();
}

// ── Actions Log ───────────────────────────────────────
export async function saveAction(platform, type, description, status = 'success', userId, accountId) {
  const sb = getDB(); const u = userId || await uid(); if (!u) return;
  await sb.from('actions_log').insert({ user_id: u, account_id: accountId || null, provider: platform, action_type: type, description, status });
}

export async function getActions(platform, limit = 30, userId) {
  const sb = getDB(); const u = userId || await uid(); if (!u) return [];
  const { data } = await sb.from('actions_log').select('*').eq('user_id', u).eq('provider', platform).order('created_at', { ascending: false }).limit(limit);
  return data || [];
}

// ── Assessments ───────────────────────────────────────
export async function saveAssessment(platform, summary, findings, score, userId, accountId) {
  const sb = getDB(); const u = userId || await uid(); if (!u) return;
  await sb.from('assessments').insert({ user_id: u, account_id: accountId || null, provider: platform, summary, findings, score });
}

export async function getLatestAssessment(platform, userId) {
  const sb = getDB(); const u = userId || await uid(); if (!u) return null;
  const { data } = await sb.from('assessments').select('*').eq('user_id', u).eq('provider', platform).order('created_at', { ascending: false }).limit(1).maybeSingle();
  return data || null;
}

// ── Platform Stats ────────────────────────────────────
export async function getPlatformStats(platform, userId) {
  const sb = getDB(); const u = userId || await uid();
  if (!u) return { infrastructure: 0, knowledge: 0, conversations: 0, actions: 0 };
  const [infra, kb, conv, acts] = await Promise.all([
    sb.from('infrastructure').select('id', { count: 'exact', head: true }).eq('user_id', u).eq('provider', platform),
    sb.from('knowledge_base').select('id', { count: 'exact', head: true }).eq('user_id', u).or(`provider.eq.${platform},provider.eq.global`),
    sb.from('conversations').select('id', { count: 'exact', head: true }).eq('user_id', u).eq('provider', platform),
    sb.from('actions_log').select('id', { count: 'exact', head: true }).eq('user_id', u).eq('provider', platform),
  ]);
  return { infrastructure: infra.count || 0, knowledge: kb.count || 0, conversations: conv.count || 0, actions: acts.count || 0 };
}

// ── AI Key helper ─────────────────────────────────────
export async function getAIApiKey(provider, userId) {
  const sb = getDB(); const u = userId || await uid(); if (!u) return null;
  const { data } = await sb.from('user_ai_keys').select('api_key').eq('user_id', u).eq('provider', provider).maybeSingle();
  return data?.api_key || null;
}

// ── PATCH MANAGER ─────────────────────────────────────
export async function createRunbook(data, userId) {
  const sb = getDB(); const u = userId || await uid(); if (!u) return null;
  const { data: rb } = await sb.from('patch_runbooks').insert({
    user_id: u, name: data.name, description: data.description || '',
    provider: data.platform || 'azure', patch_type: data.patch_type || 'weekend',
    scheduled_date: data.scheduled_date || '', scheduled_time: data.scheduled_time || '',
    maintenance_window_hours: data.maintenance_window_hours || 4,
    created_by: data.created_by || 'Administrator',
  }).select().single();
  return rb?.id || null;
}

export async function getRunbooks(userId) {
  const sb = getDB(); const u = userId || await uid(); if (!u) return [];
  const { data: books } = await sb.from('patch_runbooks').select('*').eq('user_id', u).order('created_at', { ascending: false });
  if (!books) return [];
  return Promise.all(books.map(async b => {
    const [sc, tc] = await Promise.all([
      sb.from('patch_servers').select('id', { count: 'exact', head: true }).eq('runbook_id', b.id),
      sb.from('patch_team').select('id', { count: 'exact', head: true }).eq('runbook_id', b.id),
    ]);
    return { ...b, server_count: sc.count || 0, team_count: tc.count || 0 };
  }));
}

export async function getRunbook(id) {
  const sb = getDB();
  const { data: rb } = await sb.from('patch_runbooks').select('*').eq('id', id).maybeSingle();
  if (!rb) return null;
  const [servers, team] = await Promise.all([
    sb.from('patch_servers').select('*').eq('runbook_id', id).order('sequence_no'),
    sb.from('patch_team').select('*').eq('runbook_id', id),
  ]);
  const serversWithChecks = await Promise.all((servers.data || []).map(async srv => {
    const [pre, post] = await Promise.all([
      sb.from('patch_checklists').select('*').eq('server_id', srv.id).eq('phase', 'pre').order('id'),
      sb.from('patch_checklists').select('*').eq('server_id', srv.id).eq('phase', 'post').order('id'),
    ]);
    return { ...srv, pre_checks: pre.data || [], post_checks: post.data || [] };
  }));
  return { ...rb, servers: serversWithChecks, team: team.data || [] };
}

export async function updateRunbook(id, data) {
  const sb = getDB();
  await sb.from('patch_runbooks').update({
    name: data.name, description: data.description || '',
    scheduled_date: data.scheduled_date || '', scheduled_time: data.scheduled_time || '',
    maintenance_window_hours: data.maintenance_window_hours || 4,
    patch_type: data.patch_type || 'weekend', status: data.status || 'draft',
    updated_at: new Date().toISOString(),
  }).eq('id', id);
}

export async function deleteRunbook(id) {
  const sb = getDB();
  const { data: servers } = await sb.from('patch_servers').select('id').eq('runbook_id', id);
  if (servers?.length) await sb.from('patch_checklists').delete().in('server_id', servers.map(s => s.id));
  await sb.from('patch_servers').delete().eq('runbook_id', id);
  await sb.from('patch_team').delete().eq('runbook_id', id);
  await sb.from('patch_runbooks').delete().eq('id', id);
}

const DEFAULT_PRE  = ['Verify backup completed successfully','Confirm maintenance window approved','Notify application team','Check disk space (>20% free)','Stop dependent services/applications','Take VM snapshot (if applicable)','Verify monitoring alerts suppressed'];
const DEFAULT_POST = ['Verify server is reachable (ping/RDP)','Check all services started successfully','Verify application is responding','Review event logs for errors','Confirm patch applied (check update history)','Re-enable monitoring alerts','Update CMDB / ticket with completion'];

export async function addServerToRunbook(runbookId, data) {
  const sb = getDB();
  const { data: ex } = await sb.from('patch_servers').select('sequence_no').eq('runbook_id', runbookId).order('sequence_no', { ascending: false }).limit(1).maybeSingle();
  const nextSeq = (ex?.sequence_no || 0) + 1;
  const { data: srv } = await sb.from('patch_servers').insert({
    runbook_id: runbookId, sequence_no: nextSeq,
    server_name: data.server_name, provider: data.platform || 'azure',
    resource_group: data.resource_group || '', server_type: data.server_type || 'VM',
    assigned_to: data.assigned_to || '', estimated_mins: data.estimated_mins || 30,
    patch_notes: data.patch_notes || '',
  }).select().single();
  if (srv?.id) {
    await sb.from('patch_checklists').insert([
      ...DEFAULT_PRE.map(item  => ({ server_id: srv.id, phase: 'pre',  item })),
      ...DEFAULT_POST.map(item => ({ server_id: srv.id, phase: 'post', item })),
    ]);
  }
  return srv?.id || null;
}

export async function updateServerSequence(serverId, newSeq) {
  const sb = getDB();
  await sb.from('patch_servers').update({ sequence_no: newSeq }).eq('id', serverId);
}

export async function updateServerStatus(serverId, status) {
  const sb = getDB();
  const update = { status };
  if (status === 'in_progress') update.started_at = new Date().toISOString();
  if (['completed', 'failed'].includes(status)) update.completed_at = new Date().toISOString();
  await sb.from('patch_servers').update(update).eq('id', serverId);
}

export async function removeServer(serverId) {
  const sb = getDB();
  await sb.from('patch_checklists').delete().eq('server_id', serverId);
  await sb.from('patch_servers').delete().eq('id', serverId);
}

export async function toggleChecklistItem(checklistId, checked, checkedBy) {
  const sb = getDB();
  const update = checked
    ? { checked: true, checked_by: checkedBy || 'Admin', checked_at: new Date().toISOString() }
    : { checked: false, checked_by: null, checked_at: null };
  await sb.from('patch_checklists').update(update).eq('id', checklistId);
}

export async function addTeamMember(runbookId, data) {
  const sb = getDB();
  await sb.from('patch_team').insert({ runbook_id: runbookId, name: data.name, role: data.role || '', email: data.email || '', phone: data.phone || '' });
}

export async function removeTeamMember(memberId) {
  const sb = getDB();
  await sb.from('patch_team').delete().eq('id', memberId);
}

export async function getPatchStats(userId) {
  const sb = getDB(); const u = userId || await uid(); if (!u) return { total: 0, scheduled: 0, in_progress: 0, completed: 0 };
  const [total, scheduled, inprog, completed] = await Promise.all([
    sb.from('patch_runbooks').select('id', { count: 'exact', head: true }).eq('user_id', u),
    sb.from('patch_runbooks').select('id', { count: 'exact', head: true }).eq('user_id', u).eq('status', 'scheduled'),
    sb.from('patch_runbooks').select('id', { count: 'exact', head: true }).eq('user_id', u).eq('status', 'in_progress'),
    sb.from('patch_runbooks').select('id', { count: 'exact', head: true }).eq('user_id', u).eq('status', 'completed'),
  ]);
  return { total: total.count || 0, scheduled: scheduled.count || 0, in_progress: inprog.count || 0, completed: completed.count || 0 };
}

export async function backfillChecklists() { return 0; }
