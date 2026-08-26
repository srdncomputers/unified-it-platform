import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL  = 'https://lhqibksqvagjdttxarkb.supabase.co';
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxocWlia3NxdmFnamR0dHhhcmtiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc2NDYzMzEsImV4cCI6MjEwMzIyMjMzMX0.8KSePeABCMUl08xniO3euDPwp8zA2n7A2VejqQv2IWM';

// Disable Realtime to suppress Node.js WebSocket warning on Vercel
const SUPABASE_OPTS = {
  auth: { persistSession: true, autoRefreshToken: true },
  realtime: { transport: undefined }
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON, SUPABASE_OPTS);

// ── Auth ──────────────────────────────────────────────
export async function signUp(email, password, displayName) {
  return supabase.auth.signUp({ email, password, options: { data: { display_name: displayName } } });
}
export async function signIn(email, password) {
  return supabase.auth.signInWithPassword({ email, password });
}
export async function signOut() {
  return supabase.auth.signOut();
}
export async function getSession() {
  const { data: { session } } = await supabase.auth.getSession();
  return session;
}
export async function getUser() {
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

// ── User Profile ──────────────────────────────────────
export async function getUserProfile() {
  return supabase.from('user_profiles').select('*').single();
}
export async function updateUserProfile(updates) {
  const user = await getUser();
  return supabase.from('user_profiles').update({ ...updates, updated_at: new Date().toISOString() }).eq('id', user?.id).select().single();
}

// ── AI Keys ───────────────────────────────────────────
export async function getAIKeys() {
  return supabase.from('user_ai_keys').select('*').order('created_at');
}
export async function saveAIKey(provider, apiKey, label = '') {
  const user = await getUser();
  return supabase.from('user_ai_keys')
    .upsert({ user_id: user.id, provider, api_key: apiKey, label }, { onConflict: 'user_id,provider' })
    .select().single();
}
export async function deleteAIKey(provider) {
  return supabase.from('user_ai_keys').delete().eq('provider', provider);
}
export async function getAIKey(provider) {
  return supabase.from('user_ai_keys').select('api_key').eq('provider', provider).single();
}

// ── Cloud Accounts ────────────────────────────────────
export async function getCloudAccounts(provider = null) {
  let q = supabase.from('cloud_accounts').select('*').order('created_at');
  if (provider) q = q.eq('provider', provider);
  return q;
}
export async function saveCloudAccount(accountData) {
  const user = await getUser();
  if (accountData.id) {
    return supabase.from('cloud_accounts').update({ ...accountData, updated_at: new Date().toISOString() }).eq('id', accountData.id).select().single();
  }
  return supabase.from('cloud_accounts').insert({ ...accountData, user_id: user.id }).select().single();
}
export async function deleteCloudAccount(id) {
  return supabase.from('cloud_accounts').delete().eq('id', id);
}
export async function updateAccountStatus(id, status) {
  return supabase.from('cloud_accounts').update({ status, updated_at: new Date().toISOString() }).eq('id', id);
}

// ── Infrastructure ────────────────────────────────────
export async function getInfraByAccount(accountId) {
  return supabase.from('infrastructure').select('*').eq('account_id', accountId).order('resource_type');
}
export async function clearInfraByAccount(accountId) {
  return supabase.from('infrastructure').delete().eq('account_id', accountId);
}

// ── Conversations ─────────────────────────────────────
export async function saveConversation(accountId, provider, userMsg, agentResp) {
  const user = await getUser();
  return supabase.from('conversations').insert({ user_id: user.id, account_id: accountId, provider, user_msg: userMsg, agent_resp: agentResp });
}
export async function getConversations(accountId, limit = 8) {
  const { data, error } = await supabase.from('conversations').select('*').eq('account_id', accountId).order('created_at', { ascending: false }).limit(limit);
  return { data: data?.reverse(), error };
}

// ── Actions ───────────────────────────────────────────
export async function saveAction(accountId, provider, type, description, status = 'success') {
  const user = await getUser();
  return supabase.from('actions_log').insert({ user_id: user.id, account_id: accountId, provider, action_type: type, description, status });
}
export async function getActions(accountId, limit = 30) {
  return supabase.from('actions_log').select('*').eq('account_id', accountId).order('created_at', { ascending: false }).limit(limit);
}

// ── Stats ─────────────────────────────────────────────
export async function getPlatformStats() {
  const [accounts, infra] = await Promise.all([
    supabase.from('cloud_accounts').select('id, provider, status, label'),
    supabase.from('infrastructure').select('id, provider, resource_type, account_id'),
  ]);
  return { accounts: accounts.data || [], infrastructure: infra.data || [] };
}
