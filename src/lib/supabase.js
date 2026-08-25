import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL  = 'https://lhqibksqvagjdttxarkb.supabase.co';
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxocWlia3NxdmFnamR0dHhhcmtiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc2NDYzMzEsImV4cCI6MjEwMzIyMjMzMX0.8KSePeABCMUl08xniO3euDPwp8zA2n7A2VejqQv2IWM';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON, {
  auth: { persistSession: true, autoRefreshToken: true }
});

// ── Auth helpers ──────────────────────────────────────────
export async function signUp(email, password, displayName) {
  const { data, error } = await supabase.auth.signUp({
    email, password,
    options: { data: { display_name: displayName } }
  });
  return { data, error };
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  return { data, error };
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  return { error };
}

export async function getSession() {
  const { data: { session } } = await supabase.auth.getSession();
  return session;
}

export async function getUser() {
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

// ── User Profile ──────────────────────────────────────────
export async function getUserProfile() {
  const { data, error } = await supabase.from('user_profiles').select('*').single();
  return { data, error };
}

export async function updateUserProfile(updates) {
  const { data, error } = await supabase
    .from('user_profiles')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', (await getUser())?.id)
    .select().single();
  return { data, error };
}

// ── AI Keys ───────────────────────────────────────────────
export async function getAIKeys() {
  const { data, error } = await supabase.from('user_ai_keys').select('*').order('created_at');
  return { data, error };
}

export async function saveAIKey(provider, apiKey, label = '') {
  const user = await getUser();
  const { data, error } = await supabase
    .from('user_ai_keys')
    .upsert({ user_id: user.id, provider, api_key: apiKey, label }, { onConflict: 'user_id,provider' })
    .select().single();
  return { data, error };
}

export async function deleteAIKey(provider) {
  const { error } = await supabase.from('user_ai_keys').delete().eq('provider', provider);
  return { error };
}

export async function getAIKey(provider) {
  const { data, error } = await supabase
    .from('user_ai_keys').select('api_key').eq('provider', provider).single();
  return { data, error };
}

// ── Cloud Accounts ────────────────────────────────────────
export async function getCloudAccounts(provider = null) {
  let q = supabase.from('cloud_accounts').select('*').order('created_at');
  if (provider) q = q.eq('provider', provider);
  const { data, error } = await q;
  return { data, error };
}

export async function saveCloudAccount(accountData) {
  const user = await getUser();
  if (accountData.id) {
    const { data, error } = await supabase
      .from('cloud_accounts')
      .update({ ...accountData, updated_at: new Date().toISOString() })
      .eq('id', accountData.id).select().single();
    return { data, error };
  } else {
    const { data, error } = await supabase
      .from('cloud_accounts')
      .insert({ ...accountData, user_id: user.id }).select().single();
    return { data, error };
  }
}

export async function deleteCloudAccount(id) {
  const { error } = await supabase.from('cloud_accounts').delete().eq('id', id);
  return { error };
}

export async function updateAccountStatus(id, status) {
  const { error } = await supabase
    .from('cloud_accounts')
    .update({ status, updated_at: new Date().toISOString() }).eq('id', id);
  return { error };
}

// ── Infrastructure ────────────────────────────────────────
export async function getInfraByAccount(accountId) {
  const { data, error } = await supabase
    .from('infrastructure').select('*').eq('account_id', accountId).order('resource_type');
  return { data, error };
}

export async function clearInfraByAccount(accountId) {
  const { error } = await supabase.from('infrastructure').delete().eq('account_id', accountId);
  return { error };
}

// ── Conversations ─────────────────────────────────────────
export async function saveConversation(accountId, provider, userMsg, agentResp) {
  const user = await getUser();
  const { error } = await supabase.from('conversations')
    .insert({ user_id: user.id, account_id: accountId, provider, user_msg: userMsg, agent_resp: agentResp });
  return { error };
}

export async function getConversations(accountId, limit = 8) {
  const { data, error } = await supabase.from('conversations')
    .select('*').eq('account_id', accountId)
    .order('created_at', { ascending: false }).limit(limit);
  return { data: data?.reverse(), error };
}

// ── Actions Log ───────────────────────────────────────────
export async function saveAction(accountId, provider, type, description, status = 'success') {
  const user = await getUser();
  const { error } = await supabase.from('actions_log')
    .insert({ user_id: user.id, account_id: accountId, provider, action_type: type, description, status });
  return { error };
}

export async function getActions(accountId, limit = 30) {
  const { data, error } = await supabase.from('actions_log')
    .select('*').eq('account_id', accountId)
    .order('created_at', { ascending: false }).limit(limit);
  return { data, error };
}

// ── Stats ─────────────────────────────────────────────────
export async function getPlatformStats() {
  const [accounts, infra] = await Promise.all([
    supabase.from('cloud_accounts').select('id, provider, status, label'),
    supabase.from('infrastructure').select('id, provider, resource_type, account_id'),
  ]);
  return {
    accounts: accounts.data || [],
    infrastructure: infra.data || [],
  };
}
