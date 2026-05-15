<!--
  ConnectionsManager.svelte
  Dedicated page to add, view and manage all client cloud credentials.
-->
<script>
  let { onConnected = () => {} } = $props();

  let activeTab    = $state('aws');
  let saving       = $state(false);
  let error        = $state('');
  let successMsg   = $state('');
  let connected    = $state({ azure: null, aws: null, gcp: null });

  let azure = $state({ tenantId:'', clientId:'', clientSecret:'', subscriptionId:'', name:'' });
  let aws   = $state({ accessKeyId:'', secretAccessKey:'', region:'us-west-2', accountId:'', name:'' });
  let gcp   = $state({ serviceAccount:'', projectId:'', name:'' });

  const AWS_REGIONS = [
    'us-east-1','us-east-2','us-west-1','us-west-2',
    'ap-south-1','ap-southeast-1','ap-southeast-2','ap-northeast-1','ap-northeast-2',
    'eu-west-1','eu-west-2','eu-west-3','eu-central-1','eu-north-1',
    'ca-central-1','sa-east-1','me-south-1','af-south-1'
  ];

  const GCP_PLACEHOLDER = 'Paste your full service account JSON key here';

  $effect(() => { loadConnections(); });

  async function loadConnections() {
    try {
      const res = await fetch('/api/connect');
      const data = await res.json();
      for (const c of data) {
        if (c.status === 'connected') connected[c.platform] = c;
      }
    } catch {}
  }

  async function connect(platform) {
    saving = true; error = ''; successMsg = '';
    const creds =
      platform === 'azure' ? { ...azure } :
      platform === 'aws'   ? { ...aws }   :
                             { ...gcp };
    try {
      const res = await fetch('/api/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform, credentials: creds })
      });
      const data = await res.json();
      if (!data.success) { error = data.error || 'Connection failed'; saving = false; return; }
      connected[platform] = {
        platform, name: creds.name || platform, status: 'connected',
        region: data.region, accountId: data.accountId,
        projectId: data.projectId, subscriptions: data.subscriptions,
      };
      successMsg = `Connected to ${platform.toUpperCase()} successfully!`;
      onConnected(platform);
    } catch(e) { error = e.message; }
    saving = false;
  }

  async function disconnect(platform) {
    try {
      await fetch('/api/connect', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform })
      });
      connected[platform] = null;
      successMsg = `Disconnected ${platform.toUpperCase()}`;
    } catch(e) { error = e.message; }
  }

  function clearMessages() { error = ''; successMsg = ''; }
</script>

<div class="cm">

  <!-- Header -->
  <div class="cm-header">
    <div>
      <h2 class="cm-title">Cloud Connections</h2>
      <p class="cm-sub">Enter your client's cloud credentials below. All values are stored locally — never shared externally.</p>
    </div>
    <div class="cm-status-row">
      {#each ['azure','aws','gcp'] as p}
        <div class="cm-status-pill" class:connected={!!connected[p]}>
          <span class="cm-dot" class:on={!!connected[p]}></span>
          {p.toUpperCase()}
          {#if connected[p]}<span class="cm-check">✓</span>{/if}
        </div>
      {/each}
    </div>
  </div>

  {#if successMsg}
    <div class="msg-box success">{successMsg}<button onclick={clearMessages}>✕</button></div>
  {/if}
  {#if error}
    <div class="msg-box error">⚠ {error}<button onclick={clearMessages}>✕</button></div>
  {/if}

  <!-- Tab switcher -->
  <div class="tab-bar">
    <button class="tab" class:active={activeTab==='azure'} onclick={()=>{activeTab='azure';clearMessages();}}>
      <span class="tab-dot az"></span> Microsoft Azure
      {#if connected.azure}<span class="tab-badge">Connected</span>{/if}
    </button>
    <button class="tab" class:active={activeTab==='aws'} onclick={()=>{activeTab='aws';clearMessages();}}>
      <span class="tab-dot aws"></span> Amazon AWS
      {#if connected.aws}<span class="tab-badge">Connected</span>{/if}
    </button>
    <button class="tab" class:active={activeTab==='gcp'} onclick={()=>{activeTab='gcp';clearMessages();}}>
      <span class="tab-dot gcp"></span> Google Cloud
      {#if connected.gcp}<span class="tab-badge">Connected</span>{/if}
    </button>
  </div>

  <!-- ── AZURE TAB ─────────────────────────────────────── -->
  {#if activeTab === 'azure'}
    <div class="tab-content">
      {#if connected.azure}
        <div class="connected-card">
          <div class="cc-left">
            <div class="cc-icon az">Az</div>
            <div>
              <div class="cc-name">{connected.azure.name || 'Microsoft Azure'}</div>
              <div class="cc-meta">Connected · Credentials stored locally</div>
            </div>
          </div>
          <span class="cc-status">● Connected</span>
          <button class="cc-disconnect" onclick={()=>disconnect('azure')}>Disconnect</button>
        </div>
      {:else}
        <div class="form-grid">
          <div class="fg full">
            <label>Display Name <span class="opt">(optional)</span></label>
            <input bind:value={azure.name} placeholder="e.g. DIALO Azure Production" />
          </div>
          <div class="fg">
            <label>Tenant ID <span class="req">*</span></label>
            <input bind:value={azure.tenantId} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" class:filled={azure.tenantId} />
            <span class="hint">Azure AD → Properties → Tenant ID</span>
          </div>
          <div class="fg">
            <label>Client ID <span class="req">*</span></label>
            <input bind:value={azure.clientId} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" class:filled={azure.clientId} />
            <span class="hint">App Registrations → Your App → Application ID</span>
          </div>
          <div class="fg">
            <label>Client Secret <span class="req">*</span></label>
            <input type="password" bind:value={azure.clientSecret} placeholder="Your client secret value" class:filled={azure.clientSecret} />
            <span class="hint">App Registrations → Certificates & Secrets</span>
          </div>
          <div class="fg">
            <label>Subscription ID <span class="req">*</span></label>
            <input bind:value={azure.subscriptionId} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" class:filled={azure.subscriptionId} />
            <span class="hint">Azure Portal → Subscriptions</span>
          </div>
        </div>
        <div class="form-actions">
          <div class="setup-tip">
            <strong>How to get these values:</strong>
            Azure Portal → App Registrations → New Registration → name it "SRDN IT Agent" → assign <em>Reader</em> role on subscription → generate a client secret.
          </div>
          <button class="connect-btn az"
            onclick={()=>connect('azure')}
            disabled={saving || !azure.tenantId || !azure.clientId || !azure.clientSecret || !azure.subscriptionId}>
            {#if saving}<span class="spinner"></span> Verifying...{:else}Connect Azure →{/if}
          </button>
        </div>
      {/if}
    </div>
  {/if}

  <!-- ── AWS TAB ───────────────────────────────────────── -->
  {#if activeTab === 'aws'}
    <div class="tab-content">
      {#if connected.aws}
        <div class="connected-card">
          <div class="cc-left">
            <div class="cc-icon aws">AWS</div>
            <div>
              <div class="cc-name">{connected.aws.name || 'Amazon Web Services'}</div>
              <div class="cc-meta">
                {#if connected.aws.region}Region: {connected.aws.region} · {/if}
                {#if connected.aws.accountId}Account: {connected.aws.accountId} · {/if}
                Credentials stored locally
              </div>
            </div>
          </div>
          <span class="cc-status">● Connected</span>
          <button class="cc-disconnect" onclick={()=>disconnect('aws')}>Disconnect</button>
        </div>
      {:else}
        <div class="form-grid">
          <div class="fg full">
            <label>Display Name <span class="opt">(optional)</span></label>
            <input bind:value={aws.name} placeholder="e.g. DIALO AWS Production" />
          </div>
          <div class="fg">
            <label>Access Key ID <span class="req">*</span></label>
            <input bind:value={aws.accessKeyId} placeholder="AKIAIOSFODNN7EXAMPLE" class:filled={aws.accessKeyId} />
            <span class="hint">IAM → Users → Security Credentials → Access Keys</span>
          </div>
          <div class="fg">
            <label>Secret Access Key <span class="req">*</span></label>
            <input type="password" bind:value={aws.secretAccessKey} placeholder="wJalrXUtnFEMI/K7MDENG..." class:filled={aws.secretAccessKey} />
            <span class="hint">Shown once at creation — store it safely</span>
          </div>
          <div class="fg">
            <label>Default Region <span class="req">*</span></label>
            <select bind:value={aws.region}>
              {#each AWS_REGIONS as r}
                <option value={r}>{r}</option>
              {/each}
            </select>
            <span class="hint">Primary region for your resources</span>
          </div>
          <div class="fg">
            <label>Account ID <span class="opt">(reference only)</span></label>
            <input bind:value={aws.accountId} placeholder="123456789012" />
            <span class="hint">For reference — auto-detected on connect</span>
          </div>
        </div>
        <div class="form-actions">
          <div class="setup-tip">
            <strong>How to get these values:</strong>
            AWS Console → IAM → Users → Create User → attach <em>ReadOnlyAccess</em> policy → Security Credentials → Create Access Key.
          </div>
          <button class="connect-btn aws"
            onclick={()=>connect('aws')}
            disabled={saving || !aws.accessKeyId || !aws.secretAccessKey || !aws.region}>
            {#if saving}<span class="spinner"></span> Verifying...{:else}Connect AWS →{/if}
          </button>
        </div>
      {/if}
    </div>
  {/if}

  <!-- ── GCP TAB ───────────────────────────────────────── -->
  {#if activeTab === 'gcp'}
    <div class="tab-content">
      {#if connected.gcp}
        <div class="connected-card">
          <div class="cc-left">
            <div class="cc-icon gcp">GCP</div>
            <div>
              <div class="cc-name">{connected.gcp.name || 'Google Cloud Platform'}</div>
              <div class="cc-meta">
                {#if connected.gcp.projectId}Project: {connected.gcp.projectId} · {/if}
                Credentials stored locally
              </div>
            </div>
          </div>
          <span class="cc-status">● Connected</span>
          <button class="cc-disconnect" onclick={()=>disconnect('gcp')}>Disconnect</button>
        </div>
      {:else}
        <div class="form-grid">
          <div class="fg full">
            <label>Display Name <span class="opt">(optional)</span></label>
            <input bind:value={gcp.name} placeholder="e.g. DIALO GCP Production" />
          </div>
          <div class="fg full">
            <label>Service Account JSON <span class="req">*</span></label>
            <textarea
              bind:value={gcp.serviceAccount}
              rows="8"
              placeholder={GCP_PLACEHOLDER}
              class:filled={gcp.serviceAccount}
              style="font-family: monospace; font-size: 11px; line-height: 1.6;"
            ></textarea>
            <span class="hint">IAM → Service Accounts → Keys → Add Key → JSON → Download</span>
          </div>
          <div class="fg">
            <label>Project ID <span class="opt">(optional — auto-detected)</span></label>
            <input bind:value={gcp.projectId} placeholder="my-project-id" class:filled={gcp.projectId} />
            <span class="hint">Auto-detected from the JSON key above</span>
          </div>
        </div>
        <div class="form-actions">
          <div class="setup-tip">
            <strong>How to get these values:</strong>
            GCP Console → IAM → Service Accounts → Create → name it "srdn-it-agent" → grant <em>Viewer</em> role → Keys tab → Add Key → JSON → Download.
          </div>
          <button class="connect-btn gcp"
            onclick={()=>connect('gcp')}
            disabled={saving || !gcp.serviceAccount}>
            {#if saving}<span class="spinner"></span> Verifying...{:else}Connect GCP →{/if}
          </button>
        </div>
      {/if}
    </div>
  {/if}

  <!-- Security note -->
  <div class="security-note">
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/>
    </svg>
    All credentials are stored in your local SQLite database only — never sent to any third-party server.
    Every API call is logged in the activity feed for full auditability.
  </div>

</div>

<style>
  .cm { padding: 24px 28px; max-width: 860px; color: var(--text2); }
  .cm-header { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 20px; gap: 16px; flex-wrap: wrap; }
  .cm-title { font-size: 20px; font-weight: 800; color: var(--text); letter-spacing: -.3px; margin-bottom: 4px; }
  .cm-sub { font-size: 12.5px; color: var(--text4); line-height: 1.5; max-width: 480px; }
  .cm-status-row { display: flex; gap: 8px; flex-shrink: 0; }
  .cm-status-pill { display: flex; align-items: center; gap: 5px; padding: 5px 10px; border-radius: 99px; background: var(--bg2); border: 1px solid var(--border); font-size: 10px; font-weight: 700; color: var(--text4); font-family: 'JetBrains Mono', monospace; }
  .cm-status-pill.connected { background: #0a1f14; border-color: #14532d; color: #4ade80; }
  .cm-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--border2); flex-shrink: 0; }
  .cm-dot.on { background: #22c55e; box-shadow: 0 0 6px #22c55e60; }
  .cm-check { font-size: 11px; }
  .msg-box { display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; border-radius: 8px; font-size: 12.5px; font-weight: 500; margin-bottom: 16px; }
  .msg-box.success { background: #0a1f14; border: 1px solid #14532d; color: #4ade80; }
  .msg-box.error { background: #1a0505; border: 1px solid #7f1d1d; color: #f87171; }
  .msg-box button { background: none; border: none; cursor: pointer; color: inherit; font-size: 13px; padding: 0 4px; opacity: .7; }
  .msg-box button:hover { opacity: 1; }
  .tab-bar { display: flex; gap: 3px; background: var(--bg2); border: 1px solid var(--border); border-radius: 10px; padding: 4px; margin-bottom: 20px; }
  .tab { flex: 1; display: flex; align-items: center; justify-content: center; gap: 7px; padding: 9px 14px; border-radius: 7px; border: none; background: transparent; font-family: 'Inter', sans-serif; font-size: 12.5px; font-weight: 600; color: var(--text4); cursor: pointer; transition: all 0.15s; }
  .tab:hover { background: var(--bg4); color: var(--text2); }
  .tab.active { background: var(--bg); color: var(--text); box-shadow: 0 1px 4px rgba(0,0,0,.3); }
  .tab-dot { width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; }
  .tab-dot.az { background: #0078d4; }
  .tab-dot.aws { background: #FF9900; }
  .tab-dot.gcp { background: #4285F4; }
  .tab-badge { font-size: 9px; font-weight: 700; background: #0a1f14; color: #4ade80; border: 1px solid #14532d; padding: 1px 6px; border-radius: 99px; }
  .tab-content { animation: fadeIn .18s ease; }
  @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
  .connected-card { display: flex; align-items: center; gap: 14px; background: #0a1f14; border: 1px solid #14532d; border-radius: 10px; padding: 16px 18px; flex-wrap: wrap; }
  .cc-left { display: flex; align-items: center; gap: 12px; flex: 1; }
  .cc-icon { width: 38px; height: 38px; border-radius: 8px; display: flex; align-items: center; justify-content: center; color: #fff; font-family: 'JetBrains Mono', monospace; font-size: 9px; font-weight: 700; flex-shrink: 0; }
  .cc-icon.az  { background: #0078d4; }
  .cc-icon.aws { background: #FF9900; color: #1b1b1b; }
  .cc-icon.gcp { background: #4285F4; }
  .cc-name { font-size: 13px; font-weight: 700; color: #e6ffed; margin-bottom: 2px; }
  .cc-meta { font-size: 10.5px; color: #4ade80; opacity: .8; font-family: 'JetBrains Mono', monospace; }
  .cc-status { font-size: 11px; font-weight: 700; color: #4ade80; white-space: nowrap; }
  .cc-disconnect { background: #7f1d1d20; border: 1px solid #7f1d1d; color: #f87171; padding: 5px 12px; border-radius: 6px; font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 600; cursor: pointer; transition: all .14s; }
  .cc-disconnect:hover { background: #7f1d1d40; }
  .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 18px; }
  .fg { display: flex; flex-direction: column; gap: 5px; }
  .fg.full { grid-column: 1 / -1; }
  label { font-size: 10px; font-weight: 700; color: var(--text4); text-transform: uppercase; letter-spacing: .06em; }
  .req { color: #f85149; }
  .opt { color: var(--text5); font-weight: 400; text-transform: none; letter-spacing: 0; font-size: 9.5px; }
  input, select, textarea { background: var(--bg); border: 1.5px solid var(--border); border-radius: 8px; color: var(--text2); font-family: 'Inter', sans-serif; font-size: 12.5px; padding: 9px 12px; outline: none; width: 100%; transition: border-color 0.15s, background 0.15s; }
  input:focus, select:focus, textarea:focus { border-color: var(--accent); background: var(--bg2); }
  input.filled, textarea.filled { border-color: #14532d; background: #0a1f1420; }
  textarea { resize: vertical; }
  .hint { font-size: 10px; color: var(--text5); line-height: 1.4; }
  .form-actions { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
  .setup-tip { flex: 1; font-size: 11.5px; color: var(--text4); background: var(--bg2); border: 1px solid var(--border); border-left: 3px solid var(--accent); border-radius: 0 7px 7px 0; padding: 10px 13px; line-height: 1.6; max-width: 500px; }
  .setup-tip strong { color: var(--accent-t); }
  .setup-tip em { color: var(--text2); font-style: normal; font-weight: 600; }
  .connect-btn { display: flex; align-items: center; gap: 8px; padding: 11px 22px; border-radius: 9px; border: none; font-family: 'Inter', sans-serif; font-size: 13px; font-weight: 700; cursor: pointer; transition: opacity .15s; white-space: nowrap; color: #fff; flex-shrink: 0; }
  .connect-btn.az  { background: #0078d4; }
  .connect-btn.aws { background: #FF9900; color: #1b1b1b; }
  .connect-btn.gcp { background: #4285F4; }
  .connect-btn:hover:not(:disabled) { opacity: .85; }
  .connect-btn:disabled { opacity: .45; cursor: not-allowed; }
  .spinner { width: 13px; height: 13px; border: 2px solid rgba(255,255,255,.3); border-top-color: #fff; border-radius: 50%; animation: spin .7s linear infinite; flex-shrink: 0; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .security-note { display: flex; align-items: flex-start; gap: 8px; margin-top: 24px; padding: 12px 14px; background: var(--bg2); border: 1px solid var(--border); border-radius: 8px; font-size: 11px; color: var(--text5); line-height: 1.6; }
  .security-note svg { flex-shrink: 0; margin-top: 1px; color: var(--text5); }
  @media(max-width: 700px) {
    .form-grid { grid-template-columns: 1fr; }
    .cm-header { flex-direction: column; }
    .tab-bar { flex-direction: column; }
    .form-actions { flex-direction: column; }
  }
</style>
