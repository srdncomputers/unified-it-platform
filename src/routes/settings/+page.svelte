<script>
  import { onMount } from 'svelte';
  import {
    getUser, getUserProfile, updateUserProfile,
    getAIKeys, saveAIKey, deleteAIKey,
    getCloudAccounts, saveCloudAccount, deleteCloudAccount,
    signOut
  } from '$lib/supabase.js';
  import { goto } from '$app/navigation';

  let user       = $state(null);
  let profile    = $state(null);
  let aiKeys     = $state([]);
  let accounts   = $state([]);
  let loading    = $state(true);
  let toast      = $state({show:false, msg:'', type:'success'});
  let activeTab  = $state('ai');   // 'ai' | 'cloud' | 'profile'

  // AI key form
  let aiForm = $state({ provider:'claude', apiKey:'', label:'' });
  let showAiForm = $state(false);

  // Cloud account form
  let showAccountForm = $state(false);
  let editingAccount  = $state(null);
  let accountForm = $state({
    provider:'aws', label:'', account_id:'', color:'#00b4d8',
    // AWS fields
    aws_access_key_id:'', aws_secret_access_key:'', aws_region:'us-east-1',
    // Azure fields
    azure_tenant_id:'', azure_client_id:'', azure_client_secret:'', azure_subscription_id:'',
    // GCP fields
    gcp_project_id:'', gcp_service_account_json:''
  });

  const PROVIDERS = [
    { id:'aws',   label:'Amazon Web Services', icon:'🔶', color:'#FF9900' },
    { id:'azure', label:'Microsoft Azure',     icon:'🔷', color:'#0078D4' },
    { id:'gcp',   label:'Google Cloud',        icon:'🟢', color:'#4285F4' },
  ];
  const AI_PROVIDERS = [
    { id:'claude', label:'Claude (Anthropic)', placeholder:'sk-ant-api03-...', color:'#f4a829' },
    { id:'openai', label:'OpenAI',             placeholder:'sk-proj-...', color:'#10a37f' },
    { id:'gemini', label:'Google Gemini',      placeholder:'AIza...', color:'#4285F4' },
  ];
  const AWS_REGIONS = ['us-east-1','us-west-2','eu-west-1','eu-central-1','ap-south-1','ap-southeast-1','ap-northeast-1'];

  onMount(async () => {
    user    = await getUser();
    const [p, k, a] = await Promise.all([getUserProfile(), getAIKeys(), getCloudAccounts()]);
    profile  = p.data;
    aiKeys   = k.data || [];
    accounts = a.data || [];
    loading  = false;
  });

  async function handleSaveAIKey() {
    if (!aiForm.apiKey.trim()) { showToast('Please enter an API key', 'error'); return; }
    const { data, error } = await saveAIKey(aiForm.provider, aiForm.apiKey.trim(), aiForm.label);
    if (error) { showToast(error.message, 'error'); return; }
    const { data: k } = await getAIKeys();
    aiKeys = k || [];
    showAiForm = false;
    aiForm = { provider:'claude', apiKey:'', label:'' };
    showToast('✅ API key saved securely');
  }

  async function handleDeleteAIKey(provider) {
    if (!confirm(`Remove ${provider} API key?`)) return;
    await deleteAIKey(provider);
    const { data: k } = await getAIKeys();
    aiKeys = k || [];
    showToast('API key removed', 'error');
  }

  function editAccount(acc) {
    editingAccount = acc;
    accountForm = {
      provider: acc.provider,
      label: acc.label,
      account_id: acc.account_id || '',
      color: acc.color || '#00b4d8',
      aws_access_key_id:     acc.credentials?.aws_access_key_id || '',
      aws_secret_access_key: acc.credentials?.aws_secret_access_key || '',
      aws_region:            acc.credentials?.aws_region || 'us-east-1',
      azure_tenant_id:       acc.credentials?.tenant_id || '',
      azure_client_id:       acc.credentials?.client_id || '',
      azure_client_secret:   acc.credentials?.client_secret || '',
      azure_subscription_id: acc.credentials?.subscription_id || '',
      gcp_project_id:        acc.credentials?.project_id || '',
      gcp_service_account_json: acc.credentials?.service_account_json || '',
    };
    showAccountForm = true;
  }

  async function handleSaveAccount() {
    if (!accountForm.label.trim()) { showToast('Please enter a label', 'error'); return; }

    let credentials = {};
    if (accountForm.provider === 'aws') {
      credentials = {
        aws_access_key_id:     accountForm.aws_access_key_id.trim(),
        aws_secret_access_key: accountForm.aws_secret_access_key.trim(),
        aws_region:            accountForm.aws_region,
      };
    } else if (accountForm.provider === 'azure') {
      credentials = {
        tenant_id:       accountForm.azure_tenant_id.trim(),
        client_id:       accountForm.azure_client_id.trim(),
        client_secret:   accountForm.azure_client_secret.trim(),
        subscription_id: accountForm.azure_subscription_id.trim(),
      };
    } else if (accountForm.provider === 'gcp') {
      credentials = {
        project_id:           accountForm.gcp_project_id.trim(),
        service_account_json: accountForm.gcp_service_account_json.trim(),
      };
    }

    const payload = {
      ...(editingAccount ? { id: editingAccount.id } : {}),
      provider:    accountForm.provider,
      label:       accountForm.label.trim(),
      account_id:  accountForm.account_id.trim(),
      color:       accountForm.color,
      credentials,
      status:      'disconnected',
    };

    const { error } = await saveCloudAccount(payload);
    if (error) { showToast(error.message, 'error'); return; }

    const { data: a } = await getCloudAccounts();
    accounts = a || [];
    showAccountForm = false;
    editingAccount  = null;
    resetAccountForm();
    showToast(editingAccount ? '✅ Account updated' : '✅ Account added');
  }

  async function handleDeleteAccount(id, label) {
    if (!confirm(`Delete "${label}"? All related data will be removed.`)) return;
    await deleteCloudAccount(id);
    const { data: a } = await getCloudAccounts();
    accounts = a || [];
    showToast('Account deleted', 'error');
  }

  function resetAccountForm() {
    accountForm = { provider:'aws', label:'', account_id:'', color:'#00b4d8', aws_access_key_id:'', aws_secret_access_key:'', aws_region:'us-east-1', azure_tenant_id:'', azure_client_id:'', azure_client_secret:'', azure_subscription_id:'', gcp_project_id:'', gcp_service_account_json:'' };
  }

  async function handleSignOut() {
    await signOut();
    goto('/login');
  }

  function showToast(msg, type='success') { toast={show:true,msg,type}; setTimeout(()=>toast={...toast,show:false},3000); }
  function maskKey(key) { if(!key) return ''; return key.slice(0,8)+'••••••••••••'+key.slice(-4); }
  function providerLabel(p) { return AI_PROVIDERS.find(x=>x.id===p)?.label || p; }
  function cloudIcon(p) { return PROVIDERS.find(x=>x.id===p)?.icon || '☁️'; }
  function accountsByProvider(p) { return accounts.filter(a=>a.provider===p); }
</script>

<div class="settings-page">
  <!-- Header -->
  <header class="header">
    <a href="/" class="back-btn">← Dashboard</a>
    <div class="header-center">
      <span class="header-title">⚙️ Settings</span>
    </div>
    <button class="signout-btn" onclick={handleSignOut}>Sign Out</button>
  </header>

  {#if loading}
    <div class="loading"><div class="spinner"></div><p>Loading settings...</p></div>
  {:else}
    <div class="content">
      <!-- User info -->
      <div class="user-card">
        <div class="user-avatar">{user?.email?.[0]?.toUpperCase()}</div>
        <div>
          <div class="user-name">{profile?.display_name || user?.email}</div>
          <div class="user-email">{user?.email}</div>
        </div>
      </div>

      <!-- Tabs -->
      <div class="tabs">
        <button class="tab" class:active={activeTab==='ai'}    onclick={()=>activeTab='ai'}>🤖 AI Keys</button>
        <button class="tab" class:active={activeTab==='cloud'} onclick={()=>activeTab='cloud'}>☁️ Cloud Accounts</button>
      </div>

      <!-- ── AI KEYS TAB ─────────────────────────────── -->
      {#if activeTab === 'ai'}
        <div class="section">
          <div class="section-header">
            <div>
              <div class="section-title">AI Provider Keys</div>
              <div class="section-sub">Add your own API keys — you control costs and usage</div>
            </div>
            <button class="add-btn" onclick={()=>showAiForm=true}>+ Add Key</button>
          </div>

          {#if aiKeys.length === 0}
            <div class="empty-state">
              <div class="empty-icon">🔑</div>
              <p>No API keys added yet</p>
              <p class="empty-sub">Add at least one AI provider key to start using the platform</p>
            </div>
          {:else}
            <div class="keys-list">
              {#each AI_PROVIDERS as prov}
                {@const key = aiKeys.find(k=>k.provider===prov.id)}
                {#if key}
                  <div class="key-card">
                    <div class="key-info">
                      <div class="key-provider" style="color:{prov.color}">{prov.label}</div>
                      <div class="key-value">{maskKey(key.api_key)}</div>
                      {#if key.label}<div class="key-label">{key.label}</div>{/if}
                    </div>
                    <div class="key-status connected">✅ Connected</div>
                    <button class="del-btn" onclick={()=>handleDeleteAIKey(prov.id)}>🗑️</button>
                  </div>
                {/if}
              {/each}
            </div>
          {/if}

          <!-- Add AI Key Form -->
          {#if showAiForm}
            <div class="modal-overlay" onclick={()=>showAiForm=false}>
              <div class="modal" onclick={(e)=>e.stopPropagation()}>
                <div class="modal-header">
                  <div class="modal-title">🔑 Add AI Provider Key</div>
                  <button class="modal-x" onclick={()=>showAiForm=false}>✕</button>
                </div>
                <div class="modal-body">
                  <div class="fg"><label>Provider</label>
                    <div class="provider-grid">
                      {#each AI_PROVIDERS as p}
                        <button type="button" class="provider-btn" class:selected={aiForm.provider===p.id}
                          style={aiForm.provider===p.id?`border-color:${p.color};background:${p.color}18`:''}
                          onclick={()=>aiForm.provider=p.id}>
                          <div class="prov-label">{p.label}</div>
                        </button>
                      {/each}
                    </div>
                  </div>
                  <div class="fg"><label>API Key <span class="req">*</span></label>
                    <input bind:value={aiForm.apiKey} type="password"
                      placeholder={AI_PROVIDERS.find(p=>p.id===aiForm.provider)?.placeholder}
                      style="font-family:monospace"/>
                  </div>
                  <div class="fg"><label>Label (optional)</label>
                    <input bind:value={aiForm.label} placeholder="e.g. Work key, Personal"/>
                  </div>
                  <div class="hint">🔒 Stored securely in Supabase. Never shared or used by us.</div>
                  <button class="submit-btn" onclick={handleSaveAIKey}>✅ Save API Key</button>
                </div>
              </div>
            </div>
          {/if}
        </div>

      <!-- ── CLOUD ACCOUNTS TAB ──────────────────────── -->
      {:else if activeTab === 'cloud'}
        <div class="section">
          <div class="section-header">
            <div>
              <div class="section-title">Cloud Accounts</div>
              <div class="section-sub">Add multiple AWS, Azure and GCP accounts</div>
            </div>
            <button class="add-btn" onclick={()=>{resetAccountForm();editingAccount=null;showAccountForm=true;}}>+ Add Account</button>
          </div>

          {#if accounts.length === 0}
            <div class="empty-state">
              <div class="empty-icon">☁️</div>
              <p>No cloud accounts connected</p>
              <p class="empty-sub">Add your AWS, Azure or GCP accounts to start managing your infrastructure</p>
            </div>
          {:else}
            <!-- Group by provider -->
            {#each PROVIDERS as prov}
              {@const provAccounts = accountsByProvider(prov.id)}
              {#if provAccounts.length > 0}
                <div class="provider-section">
                  <div class="provider-heading">{prov.icon} {prov.label}</div>
                  <div class="accounts-grid">
                    {#each provAccounts as acc}
                      <div class="account-card" style="border-left:3px solid {acc.color || prov.color}">
                        <div class="acc-top">
                          <div>
                            <div class="acc-label">{acc.label}</div>
                            {#if acc.account_id}<div class="acc-id">{acc.account_id}</div>{/if}
                          </div>
                          <span class="acc-status {acc.status === 'connected' ? 'connected' : 'disconnected'}">
                            {acc.status === 'connected' ? '✅ Connected' : '⚪ Not connected'}
                          </span>
                        </div>
                        <div class="acc-actions">
                          <button class="edit-btn" onclick={()=>editAccount(acc)}>✏️ Edit</button>
                          <button class="del-btn" onclick={()=>handleDeleteAccount(acc.id, acc.label)}>🗑️ Delete</button>
                        </div>
                      </div>
                    {/each}
                  </div>
                </div>
              {/if}
            {/each}
          {/if}

          <!-- Add/Edit Cloud Account Modal -->
          {#if showAccountForm}
            <div class="modal-overlay" onclick={()=>{showAccountForm=false;editingAccount=null;}}>
              <div class="modal wide" onclick={(e)=>e.stopPropagation()}>
                <div class="modal-header">
                  <div class="modal-title">☁️ {editingAccount ? 'Edit' : 'Add'} Cloud Account</div>
                  <button class="modal-x" onclick={()=>{showAccountForm=false;editingAccount=null;}}>✕</button>
                </div>
                <div class="modal-body">
                  <!-- Provider selector -->
                  {#if !editingAccount}
                    <div class="fg"><label>Cloud Provider</label>
                      <div class="provider-grid">
                        {#each PROVIDERS as p}
                          <button type="button" class="provider-btn" class:selected={accountForm.provider===p.id}
                            onclick={()=>accountForm.provider=p.id}>
                            <div class="prov-icon">{p.icon}</div>
                            <div class="prov-label">{p.label}</div>
                          </button>
                        {/each}
                      </div>
                    </div>
                  {/if}

                  <div class="grid-2">
                    <div class="fg"><label>Label <span class="req">*</span></label>
                      <input bind:value={accountForm.label} placeholder="e.g. Production, Dev, Client ABC"/>
                    </div>
                    <div class="fg"><label>Account/Subscription ID</label>
                      <input bind:value={accountForm.account_id} placeholder="123456789012" style="font-family:monospace"/>
                    </div>
                  </div>

                  <!-- AWS fields -->
                  {#if accountForm.provider === 'aws'}
                    <div class="cred-section">
                      <div class="cred-title">🔶 AWS Credentials</div>
                      <div class="grid-2">
                        <div class="fg"><label>Access Key ID <span class="req">*</span></label>
                          <input bind:value={accountForm.aws_access_key_id} placeholder="AKIAIOSFODNN7EXAMPLE" style="font-family:monospace"/>
                        </div>
                        <div class="fg"><label>Secret Access Key <span class="req">*</span></label>
                          <input type="password" bind:value={accountForm.aws_secret_access_key} placeholder="••••••••••••••••••" style="font-family:monospace"/>
                        </div>
                        <div class="fg"><label>Default Region</label>
                          <select bind:value={accountForm.aws_region}>
                            {#each AWS_REGIONS as r}<option value={r}>{r}</option>{/each}
                          </select>
                        </div>
                      </div>
                    </div>
                  {/if}

                  <!-- Azure fields -->
                  {#if accountForm.provider === 'azure'}
                    <div class="cred-section">
                      <div class="cred-title">🔷 Azure App Registration</div>
                      <div class="grid-2">
                        <div class="fg"><label>Tenant ID <span class="req">*</span></label>
                          <input bind:value={accountForm.azure_tenant_id} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" style="font-family:monospace"/>
                        </div>
                        <div class="fg"><label>Client ID <span class="req">*</span></label>
                          <input bind:value={accountForm.azure_client_id} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" style="font-family:monospace"/>
                        </div>
                        <div class="fg"><label>Client Secret <span class="req">*</span></label>
                          <input type="password" bind:value={accountForm.azure_client_secret} placeholder="••••••••••••••••••"/>
                        </div>
                        <div class="fg"><label>Subscription ID <span class="req">*</span></label>
                          <input bind:value={accountForm.azure_subscription_id} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" style="font-family:monospace"/>
                        </div>
                      </div>
                    </div>
                  {/if}

                  <!-- GCP fields -->
                  {#if accountForm.provider === 'gcp'}
                    <div class="cred-section">
                      <div class="cred-title">🟢 GCP Service Account</div>
                      <div class="fg"><label>Project ID <span class="req">*</span></label>
                        <input bind:value={accountForm.gcp_project_id} placeholder="my-project-123456"/>
                      </div>
                      <div class="fg"><label>Service Account JSON <span class="req">*</span></label>
                        <textarea bind:value={accountForm.gcp_service_account_json} rows="5"
                          placeholder='{"type":"service_account","project_id":"...","private_key":"..."}' style="font-family:monospace;font-size:11px;"></textarea>
                      </div>
                    </div>
                  {/if}

                  <div class="hint">🔒 Credentials encrypted and stored in Supabase. Only you can access them.</div>
                  <button class="submit-btn" onclick={handleSaveAccount}>
                    ✅ {editingAccount ? 'Update Account' : 'Save Account'}
                  </button>
                </div>
              </div>
            </div>
          {/if}
        </div>
      {/if}
    </div>
  {/if}

  {#if toast.show}
    <div class="toast" class:toast-error={toast.type==='error'}>{toast.msg}</div>
  {/if}
</div>

<style>
  :global(*){box-sizing:border-box;margin:0;padding:0;}
  :global(body){font-family:'Segoe UI',system-ui,sans-serif;background:#060d1a;color:#e2eaf2;min-height:100vh;}

  .settings-page{min-height:100vh;display:flex;flex-direction:column;}

  .header{height:56px;background:rgba(6,13,26,0.9);backdrop-filter:blur(20px);border-bottom:1px solid rgba(0,180,216,0.15);display:flex;align-items:center;justify-content:space-between;padding:0 24px;position:sticky;top:0;z-index:100;}
  .back-btn{color:#00b4d8;text-decoration:none;font-size:13px;font-weight:500;}
  .back-btn:hover{color:#fff;}
  .header-title{font-size:14px;font-weight:600;color:#fff;}
  .signout-btn{padding:6px 14px;border-radius:7px;background:rgba(230,57,70,0.1);border:1px solid rgba(230,57,70,0.25);color:#e63946;font-size:12px;cursor:pointer;}
  .signout-btn:hover{background:rgba(230,57,70,0.2);}

  .loading{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;color:#5a8fa6;}
  .spinner{width:32px;height:32px;border:2px solid rgba(0,180,216,0.2);border-top-color:#00b4d8;border-radius:50%;animation:spin .7s linear infinite;}
  @keyframes spin{to{transform:rotate(360deg);}}

  .content{max-width:780px;margin:0 auto;width:100%;padding:24px;}

  .user-card{display:flex;align-items:center;gap:14px;background:rgba(255,255,255,0.03);border:1px solid rgba(0,180,216,0.12);border-radius:12px;padding:16px 20px;margin-bottom:20px;}
  .user-avatar{width:44px;height:44px;border-radius:50%;background:linear-gradient(135deg,#0077b6,#00b4d8);display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:700;color:#fff;flex-shrink:0;}
  .user-name{font-size:15px;font-weight:600;color:#fff;}
  .user-email{font-size:12px;color:#5a8fa6;margin-top:2px;}

  .tabs{display:flex;gap:6px;margin-bottom:20px;}
  .tab{padding:8px 18px;border-radius:8px;border:1px solid rgba(0,180,216,0.18);background:rgba(0,0,0,0.2);color:rgba(255,255,255,0.5);font-size:13px;font-weight:500;cursor:pointer;transition:all .14s;}
  .tab.active{background:rgba(0,180,216,0.12);border-color:rgba(0,180,216,0.35);color:#00b4d8;}

  .section{background:rgba(255,255,255,0.02);border:1px solid rgba(0,180,216,0.1);border-radius:12px;padding:20px;}
  .section-header{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:18px;}
  .section-title{font-size:15px;font-weight:600;color:#fff;}
  .section-sub{font-size:12px;color:#5a8fa6;margin-top:3px;}
  .add-btn{padding:7px 16px;border-radius:8px;background:rgba(0,180,216,0.1);border:1px solid rgba(0,180,216,0.25);color:#00b4d8;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;}
  .add-btn:hover{background:rgba(0,180,216,0.2);}

  .empty-state{text-align:center;padding:36px 20px;color:#5a8fa6;}
  .empty-icon{font-size:36px;margin-bottom:10px;}
  .empty-sub{font-size:12px;margin-top:4px;color:rgba(255,255,255,0.3);}

  .keys-list{display:flex;flex-direction:column;gap:10px;}
  .key-card{display:flex;align-items:center;gap:12px;background:rgba(255,255,255,0.03);border:1px solid rgba(0,180,216,0.1);border-radius:10px;padding:12px 16px;}
  .key-info{flex:1;}
  .key-provider{font-size:13px;font-weight:600;margin-bottom:3px;}
  .key-value{font-family:monospace;font-size:11px;color:#5a8fa6;}
  .key-label{font-size:11px;color:rgba(255,255,255,0.35);margin-top:2px;}
  .key-status.connected{font-size:12px;color:#2dc653;white-space:nowrap;}
  .del-btn{width:28px;height:28px;border-radius:6px;border:1px solid rgba(230,57,70,0.2);background:transparent;color:#e63946;cursor:pointer;font-size:13px;display:flex;align-items:center;justify-content:center;}
  .del-btn:hover{background:rgba(230,57,70,0.12);}

  .provider-section{margin-bottom:20px;}
  .provider-heading{font-size:12px;font-weight:600;color:#6aadca;text-transform:uppercase;letter-spacing:.08em;margin-bottom:10px;}
  .accounts-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
  .account-card{background:rgba(255,255,255,0.03);border:1px solid rgba(0,180,216,0.1);border-radius:10px;padding:14px 16px;}
  .acc-top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:10px;}
  .acc-label{font-size:13px;font-weight:600;color:#fff;}
  .acc-id{font-family:monospace;font-size:10.5px;color:#5a8fa6;margin-top:2px;}
  .acc-status{font-size:11px;white-space:nowrap;}
  .acc-status.connected{color:#2dc653;}
  .acc-status.disconnected{color:#5a8fa6;}
  .acc-actions{display:flex;gap:8px;}
  .edit-btn{padding:4px 10px;border-radius:6px;background:rgba(0,180,216,0.08);border:1px solid rgba(0,180,216,0.2);color:#00b4d8;font-size:11px;cursor:pointer;}
  .edit-btn:hover{background:rgba(0,180,216,0.15);}

  .cred-section{background:rgba(0,0,0,0.2);border:1px solid rgba(255,255,255,0.06);border-radius:10px;padding:14px;margin:12px 0;}
  .cred-title{font-size:12px;font-weight:600;color:#6aadca;margin-bottom:12px;}

  .grid-2{display:grid;grid-template-columns:1fr 1fr;gap:12px;}
  .fg{display:flex;flex-direction:column;gap:5px;margin-bottom:8px;}
  label{font-size:11.5px;font-weight:500;color:rgba(255,255,255,0.55);}
  .req{color:#f4a829;}
  input,select,textarea{background:rgba(255,255,255,0.06);border:1.5px solid rgba(0,180,216,0.18);border-radius:8px;color:#e2eaf2;font-family:inherit;font-size:13px;padding:9px 12px;outline:none;width:100%;transition:border-color .14s;}
  input:focus,select:focus,textarea:focus{border-color:#00b4d8;}
  input::placeholder,textarea::placeholder{color:rgba(255,255,255,0.2);}
  select option{background:#0a1929;}
  textarea{resize:vertical;}

  .hint{font-size:11px;color:rgba(255,255,255,0.3);margin:8px 0;padding:8px 12px;background:rgba(0,180,216,0.04);border-radius:6px;}

  .provider-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;}
  .provider-btn{padding:10px 8px;border-radius:8px;border:1.5px solid rgba(0,180,216,0.18);background:rgba(0,0,0,0.3);cursor:pointer;text-align:center;transition:all .14s;color:rgba(255,255,255,0.6);}
  .provider-btn:hover{border-color:#00b4d8;color:#fff;}
  .provider-btn.selected{border-color:#00b4d8;background:rgba(0,180,216,0.12);color:#fff;}
  .prov-icon{font-size:20px;margin-bottom:4px;}
  .prov-label{font-size:11px;font-weight:500;}

  .submit-btn{width:100%;padding:12px;border-radius:10px;background:linear-gradient(135deg,#00b4d8,#0077b6);color:#fff;font-family:inherit;font-size:14px;font-weight:600;border:none;cursor:pointer;transition:all .2s;margin-top:8px;}
  .submit-btn:hover{transform:translateY(-1px);box-shadow:0 8px 24px rgba(0,180,216,0.3);}

  .modal-overlay{position:fixed;inset:0;background:rgba(2,8,16,0.85);backdrop-filter:blur(12px);z-index:500;display:flex;align-items:center;justify-content:center;padding:20px;}
  .modal{background:rgba(8,18,34,0.97);border:1px solid rgba(0,180,216,0.25);border-radius:14px;width:100%;max-width:480px;max-height:90vh;overflow-y:auto;}
  .modal.wide{max-width:600px;}
  .modal-header{display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid rgba(0,180,216,0.12);}
  .modal-title{font-size:15px;font-weight:700;color:#fff;}
  .modal-x{width:28px;height:28px;border-radius:6px;border:1px solid rgba(0,180,216,0.2);background:transparent;color:#6aadca;cursor:pointer;font-size:14px;}
  .modal-x:hover{background:rgba(0,180,216,0.1);color:#fff;}
  .modal-body{padding:20px;display:flex;flex-direction:column;gap:4px;}

  .toast{position:fixed;bottom:22px;right:22px;z-index:600;background:rgba(6,18,32,0.97);border:1px solid #00b4d8;border-radius:10px;padding:12px 18px;font-size:13px;color:#fff;box-shadow:0 8px 32px rgba(0,0,0,0.6);animation:slideUp .25s ease;backdrop-filter:blur(14px);}
  .toast.toast-error{border-color:#e63946;}
  @keyframes slideUp{from{transform:translateY(20px);opacity:0}to{transform:none;opacity:1}}

  @media(max-width:600px){
    .grid-2{grid-template-columns:1fr;}
    .accounts-grid{grid-template-columns:1fr;}
    .provider-grid{grid-template-columns:1fr 1fr;}
  }
</style>
