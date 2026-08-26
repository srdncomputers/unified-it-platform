import { getConnector, saveConversation, getConversations, getKnowledge, getInfraByPlatform, upsertInfra, saveAction, getAIApiKey, getDB } from '$lib/memory.js';
import { azureGet, azurePost } from '$lib/connectors/azure.js';
import { callClaude, CLAUDE_MODEL } from '$lib/claude.js';

async function getUserId(request) {
  const auth = request.headers.get('authorization') || '';
  const token = auth.replace('Bearer ', '').trim();
  if (!token) return null;
  const sb = getDB();
  const { data: { user } } = await sb.auth.getUser(token);
  return user?.id || null;
}

function createStream() {
  let controller;
  const stream = new ReadableStream({ start(c) { controller = c; } });
  const encoder = new TextEncoder();
  const send = (type, data) => controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type, data })}\n\n`));
  const close = () => controller.close();
  return { stream, send, close };
}

let graphToken = null, graphExpiry = 0;
async function getGraphToken(creds) {
  if (graphToken && Date.now() < graphExpiry) return graphToken;
  const res = await fetch(`https://login.microsoftonline.com/${creds.tenantId}/oauth2/v2.0/token`, {
    method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'},
    body: new URLSearchParams({ grant_type:'client_credentials', client_id:creds.clientId, client_secret:creds.clientSecret, scope:'https://graph.microsoft.com/.default' })
  });
  const data = await res.json();
  if (!data.access_token) throw new Error(data.error_description||'Graph auth failed');
  graphToken = data.access_token;
  graphExpiry = Date.now() + (data.expires_in - 60)*1000;
  return graphToken;
}
async function graphGet(token, path) {
  const res = await fetch(`https://graph.microsoft.com/v1.0${path}`, { headers:{Authorization:`Bearer ${token}`} });
  if (!res.ok) throw new Error(`Graph ${res.status}: ${path}`);
  return res.json();
}

async function executeQuery(action, input, creds, SUB, send, userId) {
  const { resource_group:RG='', vm_name, resource_name, top=50 } = input;
  switch (action) {
    case 'list_vms': {
      send('status', {icon:'📡', text:'Querying Azure Compute API...'});
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Compute/virtualMachines?api-version=2023-07-01`);
      const vms = await Promise.all((data.value||[]).map(async vm => {
        const rg = vm.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'';
        try {
          const iv = await azureGet(creds, `/subscriptions/${SUB}/resourceGroups/${rg}/providers/Microsoft.Compute/virtualMachines/${vm.name}/instanceView?api-version=2023-07-01`);
          const ps = iv.statuses?.find(s=>s.code?.startsWith('PowerState/'));
          const status = ps?.displayStatus?.replace('VM ','')||'Unknown';
          await upsertInfra('azure','VM',vm.name,rg,vm.location,vm.properties?.hardwareProfile?.vmSize,status,{},userId);
          return { name:vm.name, status, size:vm.properties?.hardwareProfile?.vmSize, location:vm.location, resourceGroup:rg };
        } catch { return { name:vm.name, status:'Unknown', size:vm.properties?.hardwareProfile?.vmSize, location:vm.location, resourceGroup:rg }; }
      }));
      send('status', {icon:'✅', text:`Found ${vms.length} VM(s)`});
      return { vms, total:vms.length };
    }
    case 'list_aks_clusters': {
      send('status', {icon:'📡', text:'Querying AKS clusters...'});
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.ContainerService/managedClusters?api-version=2023-10-01`);
      return { clusters:(data.value||[]).map(c=>({name:c.name,location:c.location,resourceGroup:c.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'',kubernetesVersion:c.properties?.kubernetesVersion,provisioningState:c.properties?.provisioningState})), total:(data.value||[]).length };
    }
    case 'list_storage_accounts': {
      send('status', {icon:'📡', text:'Querying Storage Accounts...'});
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Storage/storageAccounts?api-version=2023-01-01`);
      return { storageAccounts:(data.value||[]).map(s=>({name:s.name,location:s.location,kind:s.kind,sku:s.sku?.name})), total:(data.value||[]).length };
    }
    case 'list_sql_databases': {
      send('status', {icon:'📡', text:'Querying SQL Servers...'});
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Sql/servers?api-version=2023-05-01-preview`);
      const result = [];
      for (const server of data.value||[]) {
        const srg = server.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'';
        try { const dbs = await azureGet(creds, `/subscriptions/${SUB}/resourceGroups/${srg}/providers/Microsoft.Sql/servers/${server.name}/databases?api-version=2023-05-01-preview`); (dbs.value||[]).forEach(db=>result.push({server:server.name,database:db.name,location:db.location,sku:db.sku?.name,status:db.properties?.status})); } catch {}
      }
      return { sqlDatabases:result, total:result.length };
    }
    case 'list_entra_users': {
      send('status', {icon:'🔐', text:'Authenticating with Microsoft Graph...'});
      try { const token = await getGraphToken(creds); const data = await graphGet(token, `/users?$top=${top}&$select=displayName,userPrincipalName,accountEnabled,jobTitle,department`); return { users:(data.value||[]).map(u=>({name:u.displayName,email:u.userPrincipalName,enabled:u.accountEnabled,jobTitle:u.jobTitle,department:u.department})), total:(data.value||[]).length }; }
      catch(e) { return { error:'Graph API requires User.Read.All permission', detail:e.message }; }
    }
    case 'list_defender_alerts': {
      send('status', {icon:'🛡️', text:'Querying Defender alerts...'});
      try { const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Security/alerts?api-version=2022-01-01`); return { alerts:(data.value||[]).slice(0,20).map(a=>({name:a.properties?.alertDisplayName,severity:a.properties?.severity,status:a.properties?.status,time:a.properties?.timeGeneratedUtc})), total:(data.value||[]).length }; }
      catch(e) { return { alerts:[], error:e.message }; }
    }
    case 'list_key_vaults': {
      send('status', {icon:'🔑', text:'Querying Key Vaults...'});
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.KeyVault/vaults?api-version=2023-07-01`);
      return { keyVaults:(data.value||[]).map(v=>({name:v.name,location:v.location,resourceGroup:v.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||''})), total:(data.value||[]).length };
    }
    case 'list_vnets': {
      send('status', {icon:'📡', text:'Querying Virtual Networks...'});
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Network/virtualNetworks?api-version=2023-09-01`);
      return { vnets:(data.value||[]).map(v=>({name:v.name,location:v.location,addressSpace:v.properties?.addressSpace?.addressPrefixes,subnets:(v.properties?.subnets||[]).length})), total:(data.value||[]).length };
    }
    case 'list_security_score': {
      send('status', {icon:'🛡️', text:'Querying security score...'});
      try { const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Security/secureScores?api-version=2020-01-01`); return { secureScores:(data.value||[]).map(s=>({name:s.name,score:s.properties?.score?.current?.toFixed(1),max:s.properties?.score?.max?.toFixed(1)})) }; }
      catch(e) { return { error:e.message }; }
    }
    case 'list_iot_hubs': {
      send('status', {icon:'📡', text:'Querying IoT Hubs...'});
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Devices/IotHubs?api-version=2023-06-30`);
      return { iotHubs:(data.value||[]).map(h=>({name:h.name,location:h.location,sku:h.sku?.name,state:h.properties?.state})), total:(data.value||[]).length };
    }
    case 'get_vm_metrics': {
      send('status', {icon:'📈', text:`Fetching CPU metrics for ${vm_name||resource_name}...`});
      let targetRG = RG;
      if (!targetRG) {
        try {
          const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Compute/virtualMachines?api-version=2023-07-01`);
          const vm = (data.value||[]).find(v=>v.name.toLowerCase()===(vm_name||resource_name||'').toLowerCase());
          if (vm) targetRG = vm.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'';
        } catch {}
      }
      if (!targetRG) return { error:`Could not find resource group for VM "${vm_name||resource_name}". Please run list_vms first.` };
      const endT=new Date().toISOString(), startT=new Date(Date.now()-3600000).toISOString();
      try {
        const m = await azureGet(creds, `/subscriptions/${SUB}/resourceGroups/${targetRG}/providers/Microsoft.Compute/virtualMachines/${vm_name||resource_name}/providers/microsoft.insights/metrics?api-version=2019-07-01&metricnames=Percentage CPU&timespan=${startT}/${endT}&interval=PT5M`);
        const pts=(m.value?.[0]?.timeseries?.[0]?.data||[]).filter(d=>d.average!==undefined);
        return { vmName:vm_name||resource_name, resourceGroup:targetRG, cpuAverage:`${pts.length?(pts.reduce((s,d)=>s+d.average,0)/pts.length).toFixed(1):'N/A'}%`, cpuMax:`${pts.length?Math.max(...pts.map(d=>d.average)).toFixed(1):'N/A'}%`, period:'Last 1 hour' };
      } catch(e) { return { error:e.message }; }
    }
    case 'check_vm_backup': {
      send('status', {icon:'🔒', text:'Querying backup vaults...'});
      const vaultsData = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.RecoveryServices/vaults?api-version=2023-01-01`);
      const results = [];
      for (const vault of vaultsData.value||[]) {
        const vRg = vault.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'';
        try { const items = await azureGet(creds, `/subscriptions/${SUB}/resourceGroups/${vRg}/providers/Microsoft.RecoveryServices/vaults/${vault.name}/backupProtectedItems?api-version=2023-04-01`); const vmKey=(vm_name||resource_name||'').toLowerCase(); const found=(items.value||[]).filter(i=>i.properties?.friendlyName?.toLowerCase()===vmKey); for(const b of found)results.push({vault:vault.name,vmName:b.properties?.friendlyName,lastBackupStatus:b.properties?.lastBackupStatus,lastBackupTime:b.properties?.lastBackupTime}); } catch {}
      }
      return results.length>0 ? {found:true,backups:results} : {found:false,message:`No backup found for ${vm_name||resource_name}`};
    }
    case 'get_cost_breakdown': {
      send('status', {icon:'💰', text:'Querying Cost Management...'});
      const now=new Date(), start=new Date(now.getFullYear(),now.getMonth(),1).toISOString().split('T')[0], end=now.toISOString().split('T')[0];
      const r = await azurePost(creds, `/subscriptions/${SUB}/providers/Microsoft.CostManagement/query?api-version=2023-11-01`, {type:'ActualCost',timeframe:'Custom',timePeriod:{from:start,to:end},dataset:{granularity:'None',aggregation:{totalCost:{name:'Cost',function:'Sum'}},grouping:[{type:'Dimension',name:'ServiceName'}]}});
      const cols=r.data?.properties?.columns||[], rows=r.data?.properties?.rows||[];
      const ci=cols.findIndex(c=>c.name==='Cost'), si=cols.findIndex(c=>c.name==='ServiceName');
      const breakdown=rows.map(row=>({service:row[si],cost:parseFloat(row[ci]||0).toFixed(2)})).sort((a,b)=>parseFloat(b.cost)-parseFloat(a.cost));
      return { from:start, to:end, total:rows.reduce((s,row)=>s+parseFloat(row[ci]||0),0).toFixed(2), currency:'USD', breakdown };
    }
    case 'list_resource_groups': {
      send('status', {icon:'📦', text:'Querying Resource Groups...'});
      const data = await azureGet(creds, `/subscriptions/${SUB}/resourcegroups?api-version=2021-04-01`);
      return { resourceGroups:(data.value||[]).map(rg=>({name:rg.name,location:rg.location,state:rg.properties?.provisioningState})), total:(data.value||[]).length };
    }
    case 'get_subscription_info': {
      send('status', {icon:'📋', text:'Querying subscription info...'});
      const data = await azureGet(creds, `/subscriptions/${SUB}?api-version=2022-12-01`);
      return { subscriptionId:data.subscriptionId, displayName:data.displayName, state:data.state, tenantId:data.tenantId };
    }
    case 'list_all_resources': {
      send('status', {icon:'📡', text:'Querying all resources...'});
      const data = await azureGet(creds, `/subscriptions/${SUB}/resources?api-version=2021-04-01&$top=${top}`);
      const byType = {};
      (data.value||[]).forEach(r=>{ const t=r.type.split('/').pop(); byType[t]=(byType[t]||0)+1; });
      return { totalResources:(data.value||[]).length, byType, sample:(data.value||[]).slice(0,10).map(r=>({name:r.name,type:r.type,location:r.location})) };
    }
    default: return { error:`Unknown action: ${action}` };
  }
}

async function executeWrite(action, input, creds, SUB, send, userId) {
  const { vm_name, resource_group } = input;
  switch(action) {
    case 'start_vm': { send('status', {icon:'▶️', text:`Starting ${vm_name}...`}); const r=await azurePost(creds,`/subscriptions/${SUB}/resourceGroups/${resource_group}/providers/Microsoft.Compute/virtualMachines/${vm_name}/start?api-version=2023-07-01`,{}); if(r.status===202||r.status===200){await saveAction('azure','start_vm',`Started VM ${vm_name}`,'success',userId);return{success:true,message:`✅ VM ${vm_name} is starting.`};}return{success:false,error:r.data?.error?.message||'Start failed'}; }
    case 'stop_vm':  { send('status', {icon:'⏹️', text:`Stopping ${vm_name}...`});  const r=await azurePost(creds,`/subscriptions/${SUB}/resourceGroups/${resource_group}/providers/Microsoft.Compute/virtualMachines/${vm_name}/deallocate?api-version=2023-07-01`,{}); if(r.status===202||r.status===200){await saveAction('azure','stop_vm',`Stopped VM ${vm_name}`,'success',userId);return{success:true,message:`✅ VM ${vm_name} is stopping.`};}return{success:false,error:r.data?.error?.message||'Stop failed'}; }
    case 'restart_vm': { send('status', {icon:'🔄', text:`Restarting ${vm_name}...`}); const r=await azurePost(creds,`/subscriptions/${SUB}/resourceGroups/${resource_group}/providers/Microsoft.Compute/virtualMachines/${vm_name}/restart?api-version=2023-07-01`,{}); if(r.status===202||r.status===200){await saveAction('azure','restart_vm',`Restarted VM ${vm_name}`,'success',userId);return{success:true,message:`✅ VM ${vm_name} is restarting.`};}return{success:false,error:r.data?.error?.message||'Restart failed'}; }
    default: return {error:`Action "${action}" not implemented`};
  }
}

const TOOLS = [
  { name:'query_azure', description:`Query ANY Azure service in real-time. Actions: list_vms, list_aks_clusters, list_storage_accounts, list_vnets, list_sql_databases, list_entra_users, list_defender_alerts, list_key_vaults, list_security_score, list_iot_hubs, get_vm_metrics, check_vm_backup, get_cost_breakdown, list_resource_groups, get_subscription_info, list_all_resources`, input_schema:{ type:'object', properties:{ action:{type:'string'}, resource_group:{type:'string'}, resource_name:{type:'string'}, vm_name:{type:'string'}, period:{type:'string'}, top:{type:'number'} }, required:['action'] } },
  { name:'execute_azure', description:`Execute write actions ONLY after user confirms. Actions: start_vm, stop_vm, restart_vm`, input_schema:{ type:'object', properties:{ action:{type:'string'}, vm_name:{type:'string'}, resource_group:{type:'string'} }, required:['action'] } }
];

export async function POST({ request }) {
  try {
    const userId = await getUserId(request);
    const { messages, platform, subscriptionId } = await request.json();

    // ── Get user's Claude API key from Supabase ──────────
    const apiKey = await getAIApiKey('claude', userId);
    if (!apiKey) {
      return new Response(
        `data: ${JSON.stringify({ type:'error', data:'No Claude API key found. Please add your key in ⚙️ Settings → AI Keys.' })}\n\n`,
        { headers: { 'Content-Type':'text/event-stream' } }
      );
    }

    const connector = await getConnector(platform, userId);
    if (!connector || connector.status !== 'connected') {
      return new Response(
        `data: ${JSON.stringify({ type:'error', data:'Platform not connected. Please connect Azure in Connections.' })}\n\n`,
        { headers: { 'Content-Type':'text/event-stream' } }
      );
    }

    const creds = JSON.parse(connector.credentials);
    const SUB = subscriptionId || creds.subscriptionId;
    const [knowledge, recentConvs, infra] = await Promise.all([
      getKnowledge(platform, userId), getConversations(platform, 5, userId), getInfraByPlatform(platform, userId)
    ]);
    const vms = infra.filter(i=>i.resource_type==='VM');

    const systemPrompt = `You are a senior Azure Cloud Architect AI agent for SRDN Unified IT Intelligence Platform.
SUBSCRIPTION: ${SUB}
KNOWN VMs:\n${vms.length>0?vms.map(v=>`  ${v.name} | ${v.status} | ${v.size} | ${v.location}`).join('\n'):'  Run assessment first to discover VMs'}
KNOWLEDGE BASE:\n${knowledge.length>0?knowledge.map(k=>`  [${k.priority.toUpperCase()}] ${k.title}: ${k.content}`).join('\n'):'  No entries yet'}
RECENT HISTORY:\n${recentConvs.length>0?recentConvs.map(c=>`  User: ${c.user_message?.substring(0,80)}\n  Agent: ${c.agent_response?.substring(0,100)}`).join('\n---\n'):'  No history yet'}
RULES: 1. ALWAYS use query_azure. 2. For write actions: confirm with user first. 3. Format with ✅ ⚠️ ❌ 💰 🖥️`;

    const { stream, send, close } = createStream();

    (async () => {
      try {
        send('status', {icon:'🤖', text:'Agent thinking...'});
        let currentMessages = [...messages];

        for (let i = 0; i < 10; i++) {
          send('status', {icon:'🔗', text:'Calling AI Agent...'});
          // ── Pass apiKey to callClaude ────────────────────
          const data = await callClaude({ model:CLAUDE_MODEL, max_tokens:4096, system:systemPrompt, tools:TOOLS, messages:currentMessages }, send, 4, apiKey);
          if (data.error) { send('error', data.error.message); close(); return; }

          if (data.stop_reason==='end_turn' || !data.content?.some(c=>c.type==='tool_use')) {
            const text = data.content?.find(c=>c.type==='text')?.text || 'Done.';
            const userMsg = messages[messages.length-1]?.content;
            if (typeof userMsg==='string') await saveConversation(platform, userMsg, text, userId);
            send('answer', text);
            close();
            return;
          }

          currentMessages = [...currentMessages, {role:'assistant', content:data.content}];
          const toolResults = [];
          for (const block of data.content) {
            if (block.type==='tool_use') {
              send('tool', {name:block.name, action:block.input?.action||''});
              let result;
              if (block.name==='query_azure')    result = await executeQuery(block.input.action, block.input, creds, SUB, send, userId);
              else if (block.name==='execute_azure') result = await executeWrite(block.input.action, block.input, creds, SUB, send, userId);
              else result = {error:`Unknown tool: ${block.name}`};
              toolResults.push({type:'tool_result', tool_use_id:block.id, content:JSON.stringify(result,null,2)});
            }
          }
          currentMessages = [...currentMessages, {role:'user', content:toolResults}];
        }
        send('answer', 'Reached max steps. Please try a more specific question.');
        close();
      } catch(e) {
        console.error('Stream error:', e.message);
        send('error', e.message);
        close();
      }
    })();

    return new Response(stream, {
      headers: { 'Content-Type':'text/event-stream', 'Cache-Control':'no-cache', 'Connection':'keep-alive' }
    });
  } catch(e) {
    return new Response(`data: ${JSON.stringify({type:'error',data:e.message})}\n\n`, { headers:{'Content-Type':'text/event-stream'} });
  }
}
