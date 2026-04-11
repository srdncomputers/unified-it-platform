// Azure REST API Connector
// Handles auth, token caching, and all Azure API calls

let cachedToken = null;
let tokenExpiry  = 0;
let cachedCreds  = null;

export async function getToken(creds) {
  cachedCreds = creds;
  if (cachedToken && Date.now() < tokenExpiry) return cachedToken;
  const res = await fetch(
    `https://login.microsoftonline.com/${creds.tenantId}/oauth2/v2.0/token`,
    { method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body: new URLSearchParams({ grant_type:'client_credentials', client_id:creds.clientId, client_secret:creds.clientSecret, scope:'https://management.azure.com/.default' }) }
  );
  const data = await res.json();
  if (!data.access_token) throw new Error(data.error_description || 'Azure auth failed');
  cachedToken = data.access_token;
  tokenExpiry  = Date.now() + (data.expires_in - 60) * 1000;
  return cachedToken;
}

export async function azureGet(creds, path) {
  const token = await getToken(creds);
  const res = await fetch(`https://management.azure.com${path}`, { headers:{Authorization:`Bearer ${token}`} });
  if (!res.ok) throw new Error(`Azure ${res.status}: ${path}`);
  return res.json();
}

export async function azurePost(creds, path, body) {
  const token = await getToken(creds);
  const res = await fetch(`https://management.azure.com${path}`, {
    method:'POST', headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
    body: JSON.stringify(body)
  });
  return { status:res.status, ok:res.ok, data: res.status!==204 ? await res.json().catch(()=>({})) : {} };
}

export async function azurePut(creds, path, body) {
  const token = await getToken(creds);
  const res = await fetch(`https://management.azure.com${path}`, {
    method:'PUT', headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
    body: JSON.stringify(body)
  });
  return { status:res.status, ok:res.ok, data: await res.json().catch(()=>({})) };
}

// ── Test connection and get subscriptions ─────────────
export async function testConnection(creds) {
  try {
    const data = await azureGet(creds, `/subscriptions?api-version=2022-12-01`);
    const subs = (data.value || []).map(s => ({
      id: s.subscriptionId,
      name: s.displayName,
      state: s.state,
      tenantId: s.tenantId
    }));
    return { success: true, subscriptions: subs };
  } catch(e) {
    return { success: false, error: e.message };
  }
}

// ── Full scan of a subscription ───────────────────────
export async function scanSubscription(creds, subscriptionId) {
  const SUB = subscriptionId;
  const results = { vms:[], resourceGroups:[], vaults:[], storage:[], cost:null };

  // VMs
  try {
    const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Compute/virtualMachines?api-version=2023-07-01`);
    for (const vm of data.value||[]) {
      const rg = vm.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'';
      let status = 'Unknown';
      try {
        const iv = await azureGet(creds, `/subscriptions/${SUB}/resourceGroups/${rg}/providers/Microsoft.Compute/virtualMachines/${vm.name}/instanceView?api-version=2023-07-01`);
        const ps = iv.statuses?.find(s=>s.code?.startsWith('PowerState/'));
        status = ps?.displayStatus?.replace('VM ','')||'Unknown';
      } catch {}
      results.vms.push({ name:vm.name, rg, location:vm.location, size:vm.properties?.hardwareProfile?.vmSize, status, osType:vm.properties?.storageProfile?.osDisk?.osType });
    }
  } catch {}

  // Resource Groups
  try {
    const data = await azureGet(creds, `/subscriptions/${SUB}/resourcegroups?api-version=2021-04-01`);
    results.resourceGroups = (data.value||[]).map(rg=>({name:rg.name,location:rg.location,state:rg.properties?.provisioningState}));
  } catch {}

  // Backup Vaults
  try {
    const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.RecoveryServices/vaults?api-version=2023-01-01`);
    results.vaults = (data.value||[]).map(v=>({name:v.name, location:v.location, rg:v.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||''}));
  } catch {}

  // Storage
  try {
    const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Storage/storageAccounts?api-version=2023-01-01`);
    results.storage = (data.value||[]).map(s=>({name:s.name,location:s.location,kind:s.kind,sku:s.sku?.name}));
  } catch {}

  // Cost this month
  try {
    const now = new Date();
    const start = new Date(now.getFullYear(),now.getMonth(),1).toISOString().split('T')[0];
    const end   = now.toISOString().split('T')[0];
    const r = await azurePost(creds, `/subscriptions/${SUB}/providers/Microsoft.CostManagement/query?api-version=2023-11-01`, {
      type:'ActualCost', timeframe:'Custom', timePeriod:{from:start,to:end},
      dataset:{granularity:'None', aggregation:{totalCost:{name:'Cost',function:'Sum'}}}
    });
    results.cost = { total: r.data?.properties?.rows?.[0]?.[0]||0, currency:'USD', from:start, to:end };
  } catch {}

  return results;
}
