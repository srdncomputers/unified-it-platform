import { env } from '$env/dynamic/private';
import { getConnector, saveConversation, getConversations, getKnowledge, getInfraByPlatform, upsertInfra, saveAction } from '$lib/memory.js';
import { azureGet, azurePost, azurePut } from '$lib/connectors/azure.js';

function createStream() {
  let controller;
  const stream = new ReadableStream({ start(c) { controller = c; } });
  const encoder = new TextEncoder();
  const send = (type, data) => {
    controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type, data })}\n\n`));
  };
  const close = () => controller.close();
  return { stream, send, close };
}

let graphToken = null;
let graphExpiry = 0;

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

async function executeQuery(action, input, creds, SUB, send) {
  const { resource_group, resource_name, vm_name, vault_name, workspace_name, period, top } = input;
  const RG = resource_group || '';
  const TOP = top || 50;

  switch (action) {
    case 'list_vms': {
      send('status', { icon:'📡', text:'Querying Azure Compute API...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Compute/virtualMachines?api-version=2023-07-01`);
      const vmList = data.value || [];
      send('status', { icon:'🔍', text:`Found ${vmList.length} VM(s) — fetching live status...` });
      const vms = await Promise.all(vmList.map(async vm => {
        const rg = vm.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'';
        send('status', { icon:'⚙️', text:`Checking power state: ${vm.name}` });
        try {
          const iv = await azureGet(creds, `/subscriptions/${SUB}/resourceGroups/${rg}/providers/Microsoft.Compute/virtualMachines/${vm.name}/instanceView?api-version=2023-07-01`);
          const ps = iv.statuses?.find(s=>s.code?.startsWith('PowerState/'));
          const status = ps?.displayStatus?.replace('VM ','')||'Unknown';
          await upsertInfra('azure','VM',vm.name,rg,vm.location,vm.properties?.hardwareProfile?.vmSize,status,{});
          return { name:vm.name, status, size:vm.properties?.hardwareProfile?.vmSize, location:vm.location, resourceGroup:rg, osType:vm.properties?.storageProfile?.osDisk?.osType };
        } catch { return { name:vm.name, status:'Unknown', size:vm.properties?.hardwareProfile?.vmSize, location:vm.location, resourceGroup:rg }; }
      }));
      send('status', { icon:'✅', text:'VM data retrieved — generating response...' });
      return { vms, total:vms.length };
    }
    case 'list_aks_clusters': {
      send('status', { icon:'📡', text:'Querying AKS clusters...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.ContainerService/managedClusters?api-version=2023-10-01`);
      send('status', { icon:'✅', text:`Found ${(data.value||[]).length} AKS cluster(s)` });
      return { clusters:(data.value||[]).map(c=>({ name:c.name, location:c.location, resourceGroup:c.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'', kubernetesVersion:c.properties?.kubernetesVersion, nodeCount:c.properties?.agentPoolProfiles?.reduce((s,p)=>s+(p.count||0),0)||0, provisioningState:c.properties?.provisioningState })), total:(data.value||[]).length };
    }
    case 'list_app_services': {
      send('status', { icon:'📡', text:'Querying App Service / Web Apps...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Web/sites?api-version=2023-01-01`);
      const apps = (data.value||[]).filter(s=>s.kind!=='functionapp');
      send('status', { icon:'✅', text:`Found ${apps.length} App Service(s)` });
      return { appServices:apps.map(s=>({ name:s.name, location:s.location, resourceGroup:s.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'', state:s.properties?.state, kind:s.kind, hostName:s.properties?.defaultHostName })), total:apps.length };
    }
    case 'list_functions': {
      send('status', { icon:'📡', text:'Querying Azure Functions...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Web/sites?api-version=2023-01-01`);
      const fns = (data.value||[]).filter(s=>s.kind==='functionapp');
      send('status', { icon:'✅', text:`Found ${fns.length} Function App(s)` });
      return { functions:fns.map(s=>({ name:s.name, location:s.location, resourceGroup:s.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'', state:s.properties?.state, hostName:s.properties?.defaultHostName })), total:fns.length };
    }
    case 'list_storage_accounts': {
      send('status', { icon:'📡', text:'Querying Storage Accounts...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Storage/storageAccounts?api-version=2023-01-01`);
      send('status', { icon:'✅', text:`Found ${(data.value||[]).length} Storage Account(s)` });
      return { storageAccounts:(data.value||[]).map(s=>({ name:s.name, location:s.location, resourceGroup:s.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'', kind:s.kind, sku:s.sku?.name, tier:s.properties?.accessTier, httpsOnly:s.properties?.supportsHttpsTrafficOnly })), total:(data.value||[]).length };
    }
    case 'list_blob_containers': {
      send('status', { icon:'📡', text:`Querying Blob Containers in ${resource_name}...` });
      const data = await azureGet(creds, `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Storage/storageAccounts/${resource_name||''}/blobServices/default/containers?api-version=2023-01-01`);
      send('status', { icon:'✅', text:`Found ${(data.value||[]).length} container(s)` });
      return { containers:(data.value||[]).map(c=>({ name:c.name, publicAccess:c.properties?.publicAccess||'None', leaseState:c.properties?.leaseState })), total:(data.value||[]).length };
    }
    case 'list_file_shares': {
      send('status', { icon:'📡', text:`Querying File Shares in ${resource_name}...` });
      const data = await azureGet(creds, `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Storage/storageAccounts/${resource_name||''}/fileServices/default/shares?api-version=2023-01-01`);
      send('status', { icon:'✅', text:`Found ${(data.value||[]).length} file share(s)` });
      return { fileShares:(data.value||[]).map(s=>({ name:s.name, quota:s.properties?.shareQuota, tier:s.properties?.accessTier })), total:(data.value||[]).length };
    }
    case 'list_vnets': {
      send('status', { icon:'📡', text:'Querying Virtual Networks...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Network/virtualNetworks?api-version=2023-09-01`);
      send('status', { icon:'✅', text:`Found ${(data.value||[]).length} VNet(s)` });
      return { vnets:(data.value||[]).map(v=>({ name:v.name, location:v.location, resourceGroup:v.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'', addressSpace:v.properties?.addressSpace?.addressPrefixes, subnets:(v.properties?.subnets||[]).length })), total:(data.value||[]).length };
    }
    case 'list_load_balancers': {
      send('status', { icon:'📡', text:'Querying Load Balancers...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Network/loadBalancers?api-version=2023-09-01`);
      send('status', { icon:'✅', text:`Found ${(data.value||[]).length} Load Balancer(s)` });
      return { loadBalancers:(data.value||[]).map(lb=>({ name:lb.name, location:lb.location, resourceGroup:lb.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'', sku:lb.sku?.name, frontendCount:(lb.properties?.frontendIPConfigurations||[]).length })), total:(data.value||[]).length };
    }
    case 'list_vpn_gateways': {
      send('status', { icon:'📡', text:'Querying VPN Gateways...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Network/virtualNetworkGateways?api-version=2023-09-01`);
      send('status', { icon:'✅', text:`Found ${(data.value||[]).length} VPN Gateway(s)` });
      return { vpnGateways:(data.value||[]).map(g=>({ name:g.name, location:g.location, resourceGroup:g.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'', sku:g.properties?.sku?.name, provisioningState:g.properties?.provisioningState })), total:(data.value||[]).length };
    }
    case 'list_firewalls': {
      send('status', { icon:'📡', text:'Querying Azure Firewalls...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Network/azureFirewalls?api-version=2023-09-01`);
      send('status', { icon:'✅', text:`Found ${(data.value||[]).length} Firewall(s)` });
      return { firewalls:(data.value||[]).map(f=>({ name:f.name, location:f.location, resourceGroup:f.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'', sku:f.properties?.sku?.tier, provisioningState:f.properties?.provisioningState })), total:(data.value||[]).length };
    }
    case 'list_sql_databases': {
      send('status', { icon:'📡', text:'Querying SQL Servers...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Sql/servers?api-version=2023-05-01-preview`);
      const servers = data.value||[];
      send('status', { icon:'🔍', text:`Found ${servers.length} SQL Server(s) — fetching databases...` });
      const result = [];
      for (const server of servers) {
        const srg = server.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'';
        send('status', { icon:'⚙️', text:`Querying databases in: ${server.name}` });
        try {
          const dbs = await azureGet(creds, `/subscriptions/${SUB}/resourceGroups/${srg}/providers/Microsoft.Sql/servers/${server.name}/databases?api-version=2023-05-01-preview`);
          (dbs.value||[]).forEach(db=>result.push({ server:server.name, database:db.name, location:db.location, sku:db.sku?.name, status:db.properties?.status, resourceGroup:srg }));
        } catch {}
      }
      send('status', { icon:'✅', text:`Found ${result.length} database(s) total` });
      return { sqlDatabases:result, total:result.length };
    }
    case 'list_cosmos_accounts': {
      send('status', { icon:'📡', text:'Querying Cosmos DB accounts...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.DocumentDB/databaseAccounts?api-version=2023-11-15`);
      send('status', { icon:'✅', text:`Found ${(data.value||[]).length} Cosmos DB account(s)` });
      return { cosmosAccounts:(data.value||[]).map(c=>({ name:c.name, location:c.location, resourceGroup:c.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'', kind:c.kind, consistencyLevel:c.properties?.consistencyPolicy?.defaultConsistencyLevel, locations:(c.properties?.locations||[]).map(l=>l.locationName) })), total:(data.value||[]).length };
    }
    case 'list_postgresql': {
      send('status', { icon:'📡', text:'Querying PostgreSQL Flexible Servers...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.DBforPostgreSQL/flexibleServers?api-version=2023-06-01-preview`);
      send('status', { icon:'✅', text:`Found ${(data.value||[]).length} PostgreSQL server(s)` });
      return { postgresServers:(data.value||[]).map(s=>({ name:s.name, location:s.location, resourceGroup:s.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'', sku:s.sku?.name, tier:s.sku?.tier, version:s.properties?.version, state:s.properties?.state, storage:`${s.properties?.storage?.storageSizeGB}GB` })), total:(data.value||[]).length };
    }
    case 'list_mysql': {
      send('status', { icon:'📡', text:'Querying MySQL Flexible Servers...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.DBforMySQL/flexibleServers?api-version=2023-06-30`);
      send('status', { icon:'✅', text:`Found ${(data.value||[]).length} MySQL server(s)` });
      return { mysqlServers:(data.value||[]).map(s=>({ name:s.name, location:s.location, resourceGroup:s.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'', sku:s.sku?.name, version:s.properties?.version, state:s.properties?.state })), total:(data.value||[]).length };
    }
    case 'list_entra_users': {
      send('status', { icon:'🔐', text:'Authenticating with Microsoft Graph API...' });
      try {
        const token = await getGraphToken(creds);
        send('status', { icon:'📡', text:'Querying Entra ID users...' });
        const data = await graphGet(token, `/users?$top=${TOP}&$select=displayName,userPrincipalName,accountEnabled,createdDateTime,jobTitle,department`);
        send('status', { icon:'✅', text:`Found ${(data.value||[]).length} user(s)` });
        return { users:(data.value||[]).map(u=>({ name:u.displayName, email:u.userPrincipalName, enabled:u.accountEnabled, jobTitle:u.jobTitle, department:u.department })), total:(data.value||[]).length, note:'Showing top '+TOP+' users' };
      } catch(e) { return { error:'Microsoft Graph API requires User.Read.All permission', detail:e.message }; }
    }
    case 'list_entra_groups': {
      send('status', { icon:'🔐', text:'Authenticating with Microsoft Graph API...' });
      try {
        const token = await getGraphToken(creds);
        send('status', { icon:'📡', text:'Querying Entra ID groups...' });
        const data = await graphGet(token, `/groups?$top=${TOP}&$select=displayName,description,groupTypes,membershipRule`);
        send('status', { icon:'✅', text:`Found ${(data.value||[]).length} group(s)` });
        return { groups:(data.value||[]).map(g=>({ name:g.displayName, description:g.description, type:g.groupTypes?.join(',')||'Security' })), total:(data.value||[]).length };
      } catch(e) { return { error:'Microsoft Graph API requires Group.Read.All permission', detail:e.message }; }
    }
    case 'list_entra_apps': {
      send('status', { icon:'🔐', text:'Authenticating with Microsoft Graph API...' });
      try {
        const token = await getGraphToken(creds);
        send('status', { icon:'📡', text:'Querying Entra ID App Registrations...' });
        const data = await graphGet(token, `/applications?$top=${TOP}&$select=displayName,appId,createdDateTime,signInAudience`);
        send('status', { icon:'✅', text:`Found ${(data.value||[]).length} app registration(s)` });
        return { applications:(data.value||[]).map(a=>({ name:a.displayName, appId:a.appId, audience:a.signInAudience, created:a.createdDateTime })), total:(data.value||[]).length };
      } catch(e) { return { error:'Microsoft Graph API requires Application.Read.All permission', detail:e.message }; }
    }
    case 'list_entra_roles': {
      send('status', { icon:'🔐', text:'Authenticating with Microsoft Graph API...' });
      try {
        const token = await getGraphToken(creds);
        send('status', { icon:'📡', text:'Querying Entra ID directory roles...' });
        const data = await graphGet(token, `/directoryRoles?$select=displayName,description`);
        send('status', { icon:'✅', text:`Found ${(data.value||[]).length} role(s)` });
        return { roles:(data.value||[]).map(r=>({ name:r.displayName, description:r.description })), total:(data.value||[]).length };
      } catch(e) { return { error:'Microsoft Graph API requires Directory.Read.All permission', detail:e.message }; }
    }
    case 'list_defender_alerts': {
      send('status', { icon:'🛡️', text:'Querying Microsoft Defender for Cloud alerts...' });
      try {
        const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Security/alerts?api-version=2022-01-01`);
        send('status', { icon:'✅', text:`Found ${(data.value||[]).length} alert(s)` });
        return { alerts:(data.value||[]).slice(0,20).map(a=>({ name:a.properties?.alertDisplayName, severity:a.properties?.severity, status:a.properties?.status, description:a.properties?.description?.substring(0,100), resourceType:a.properties?.compromisedEntity, time:a.properties?.timeGeneratedUtc })), total:(data.value||[]).length };
      } catch(e) { return { alerts:[], message:'Defender for Cloud not enabled or insufficient permissions', error:e.message }; }
    }
    case 'list_sentinel_incidents': {
      send('status', { icon:'🛡️', text:'Querying Microsoft Sentinel incidents...' });
      try {
        const wsName = workspace_name || resource_name || '';
        const data = await azureGet(creds, `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.OperationalInsights/workspaces/${wsName}/providers/Microsoft.SecurityInsights/incidents?api-version=2023-11-01&$top=20`);
        send('status', { icon:'✅', text:`Found ${(data.value||[]).length} incident(s)` });
        return { incidents:(data.value||[]).map(i=>({ title:i.properties?.title, severity:i.properties?.severity, status:i.properties?.status, created:i.properties?.createdTimeUtc, owner:i.properties?.owner?.assignedTo })), total:(data.value||[]).length };
      } catch(e) { return { incidents:[], message:'Sentinel workspace name required', error:e.message }; }
    }
    case 'list_key_vaults': {
      send('status', { icon:'🔑', text:'Querying Key Vaults...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.KeyVault/vaults?api-version=2023-07-01`);
      send('status', { icon:'✅', text:`Found ${(data.value||[]).length} Key Vault(s)` });
      return { keyVaults:(data.value||[]).map(v=>({ name:v.name, location:v.location, resourceGroup:v.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'', sku:v.properties?.sku?.name, softDelete:v.properties?.enableSoftDelete })), total:(data.value||[]).length };
    }
    case 'list_security_score': {
      send('status', { icon:'🛡️', text:'Querying Defender security score...' });
      try {
        const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Security/secureScores?api-version=2020-01-01`);
        const scores = (data.value||[]).map(s=>({ name:s.name, score:s.properties?.score?.current?.toFixed(1), max:s.properties?.score?.max?.toFixed(1), percentage:s.properties?.score?.percentage ? (s.properties.score.percentage*100).toFixed(0)+'%' : 'N/A' }));
        send('status', { icon:'✅', text:'Security score retrieved' });
        return { secureScores:scores };
      } catch(e) { return { error:'Defender for Cloud required', detail:e.message }; }
    }
    case 'list_synapse_workspaces': {
      send('status', { icon:'📊', text:'Querying Synapse Analytics workspaces...' });
      try {
        const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Synapse/workspaces?api-version=2021-06-01`);
        send('status', { icon:'✅', text:`Found ${(data.value||[]).length} Synapse workspace(s)` });
        return { synapseWorkspaces:(data.value||[]).map(w=>({ name:w.name, location:w.location, resourceGroup:w.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'', provisioningState:w.properties?.provisioningState })), total:(data.value||[]).length };
      } catch(e) { return { workspaces:[], message:'No Synapse workspaces found' }; }
    }
    case 'list_data_factories': {
      send('status', { icon:'📊', text:'Querying Azure Data Factories...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.DataFactory/factories?api-version=2018-06-01`);
      send('status', { icon:'✅', text:`Found ${(data.value||[]).length} Data Factory/ies` });
      return { dataFactories:(data.value||[]).map(f=>({ name:f.name, location:f.location, resourceGroup:f.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'', provisioningState:f.properties?.provisioningState })), total:(data.value||[]).length };
    }
    case 'list_powerbi_workspaces':
      send('status', { icon:'📊', text:'Checking Power BI availability...' });
      return { message:'Power BI requires separate Power BI REST API authentication — not available via Azure Management API.' };
    case 'list_iot_hubs': {
      send('status', { icon:'📡', text:'Querying IoT Hubs...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.Devices/IotHubs?api-version=2023-06-30`);
      send('status', { icon:'✅', text:`Found ${(data.value||[]).length} IoT Hub(s)` });
      return { iotHubs:(data.value||[]).map(h=>({ name:h.name, location:h.location, resourceGroup:h.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'', sku:h.sku?.name, capacity:h.sku?.capacity, state:h.properties?.state, deviceCount:h.properties?.deviceCount||0 })), total:(data.value||[]).length };
    }
    case 'list_iot_central': {
      send('status', { icon:'📡', text:'Querying IoT Central apps...' });
      try {
        const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.IoTCentral/IoTApps?api-version=2021-06-01`);
        send('status', { icon:'✅', text:`Found ${(data.value||[]).length} IoT Central app(s)` });
        return { iotCentralApps:(data.value||[]).map(a=>({ name:a.name, location:a.location, resourceGroup:a.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'', state:a.properties?.state, subdomain:a.properties?.subdomain })), total:(data.value||[]).length };
      } catch(e) { return { apps:[], message:'No IoT Central applications found' }; }
    }
    case 'list_digital_twins': {
      send('status', { icon:'📡', text:'Querying Digital Twins instances...' });
      try {
        const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.DigitalTwins/digitalTwinsInstances?api-version=2023-01-31`);
        send('status', { icon:'✅', text:`Found ${(data.value||[]).length} Digital Twins instance(s)` });
        return { digitalTwins:(data.value||[]).map(d=>({ name:d.name, location:d.location, resourceGroup:d.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'', hostName:d.properties?.hostName, provisioningState:d.properties?.provisioningState })), total:(data.value||[]).length };
      } catch(e) { return { instances:[], message:'No Digital Twins instances found' }; }
    }
    case 'list_alerts': {
      send('status', { icon:'🔔', text:'Querying Azure Monitor alerts...' });
      try {
        const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.AlertsManagement/alerts?api-version=2023-07-12&timeRange=1d`);
        send('status', { icon:'✅', text:`Found ${(data.value||[]).length} alert(s) in last 24h` });
        return { alerts:(data.value||[]).slice(0,20).map(a=>({ rule:a.properties?.essentials?.alertRule, severity:a.properties?.essentials?.severity, state:a.properties?.essentials?.alertState, target:a.properties?.essentials?.targetResourceName, fired:a.properties?.essentials?.startDateTime })), total:(data.value||[]).length };
      } catch { return { alerts:[], message:'No active alerts' }; }
    }
    case 'list_log_analytics': {
      send('status', { icon:'📊', text:'Querying Log Analytics workspaces...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.OperationalInsights/workspaces?api-version=2023-09-01`);
      send('status', { icon:'✅', text:`Found ${(data.value||[]).length} workspace(s)` });
      return { workspaces:(data.value||[]).map(w=>({ name:w.name, location:w.location, resourceGroup:w.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'', sku:w.properties?.sku?.name, retentionDays:w.properties?.retentionInDays, provisioningState:w.properties?.provisioningState })), total:(data.value||[]).length };
    }
    case 'get_vm_metrics': {
      send('status', { icon:'📈', text:`Fetching CPU metrics for ${vm_name||resource_name}...` });
      const endT=new Date().toISOString(), startT=new Date(Date.now()-3600000).toISOString();
      const m = await azureGet(creds, `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Compute/virtualMachines/${vm_name||resource_name}/providers/microsoft.insights/metrics?api-version=2019-07-01&metricnames=Percentage CPU&timespan=${startT}/${endT}&interval=PT5M`);
      const pts=(m.value?.[0]?.timeseries?.[0]?.data||[]).filter(d=>d.average!==undefined);
      const avg=pts.length?(pts.reduce((s,d)=>s+d.average,0)/pts.length).toFixed(1):'N/A';
      const max=pts.length?Math.max(...pts.map(d=>d.average)).toFixed(1):'N/A';
      send('status', { icon:'✅', text:`Metrics retrieved — ${pts.length} data points` });
      return { vmName:vm_name||resource_name, cpuAverage:`${avg}%`, cpuMax:`${max}%`, period:'Last 1 hour', dataPoints:pts.length };
    }
    case 'check_vm_backup': {
      send('status', { icon:'🔒', text:'Querying backup vaults...' });
      const vaultsData = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.RecoveryServices/vaults?api-version=2023-01-01`);
      const results = [];
      for (const vault of vaultsData.value||[]) {
        const vRg = vault.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'';
        send('status', { icon:'🔍', text:`Checking vault: ${vault.name}` });
        try {
          const items = await azureGet(creds, `/subscriptions/${SUB}/resourceGroups/${vRg}/providers/Microsoft.RecoveryServices/vaults/${vault.name}/backupProtectedItems?api-version=2023-04-01`);
          const vmKey = (vm_name||resource_name||'').toLowerCase();
          const found = (items.value||[]).filter(i=>i.properties?.friendlyName?.toLowerCase()===vmKey||i.properties?.virtualMachineId?.toLowerCase().includes(vmKey));
          for (const b of found) results.push({ vault:vault.name, vmName:b.properties?.friendlyName, lastBackupStatus:b.properties?.lastBackupStatus, lastBackupTime:b.properties?.lastBackupTime, policyName:b.properties?.policyName, healthStatus:b.properties?.healthStatus, protectionStatus:b.properties?.protectionStatus });
        } catch {}
      }
      send('status', { icon:'✅', text: results.length>0 ? `Backup found in ${results[0].vault}` : 'No backup found' });
      return results.length>0 ? {found:true, backups:results} : {found:false, message:`No backup found for ${vm_name||resource_name}`, vaultsChecked:vaultsData.value?.map(v=>v.name)};
    }
    case 'list_backup_vaults': {
      send('status', { icon:'🔒', text:'Querying Recovery Services Vaults...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}/providers/Microsoft.RecoveryServices/vaults?api-version=2023-01-01`);
      send('status', { icon:'✅', text:`Found ${(data.value||[]).length} vault(s)` });
      return { vaults:(data.value||[]).map(v=>({ name:v.name, location:v.location, resourceGroup:v.id.match(/resourceGroups\/([^\/]+)\//i)?.[1]||'', sku:v.sku?.name })), total:(data.value||[]).length };
    }
    case 'get_backup_jobs': {
      send('status', { icon:'🔍', text:`Querying backup jobs in ${vault_name}...` });
      const data = await azureGet(creds, `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.RecoveryServices/vaults/${vault_name}/backupJobs?api-version=2023-04-01&$top=20`);
      send('status', { icon:'✅', text:`Found ${(data.value||[]).length} backup job(s)` });
      return { jobs:(data.value||[]).map(j=>({ operation:j.properties?.operation, status:j.properties?.status, vmName:j.properties?.entityFriendlyName, startTime:j.properties?.startTime, endTime:j.properties?.endTime, error:j.properties?.errorDetails?.[0]?.errorMessage||null })) };
    }
    case 'get_cost_breakdown':
    case 'get_cost_by_service': {
      send('status', { icon:'💰', text:'Querying Azure Cost Management API...' });
      const now=new Date();
      let start, end;
      if (period==='last_month') { start=new Date(now.getFullYear(),now.getMonth()-1,1).toISOString().split('T')[0]; end=new Date(now.getFullYear(),now.getMonth(),0).toISOString().split('T')[0]; }
      else if (period==='last_3_months') { start=new Date(now.getFullYear(),now.getMonth()-3,1).toISOString().split('T')[0]; end=now.toISOString().split('T')[0]; }
      else { start=new Date(now.getFullYear(),now.getMonth(),1).toISOString().split('T')[0]; end=now.toISOString().split('T')[0]; }
      const r = await azurePost(creds, `/subscriptions/${SUB}/providers/Microsoft.CostManagement/query?api-version=2023-11-01`, {
        type:'ActualCost', timeframe:'Custom', timePeriod:{from:start,to:end},
        dataset:{granularity:'None', aggregation:{totalCost:{name:'Cost',function:'Sum'}}, grouping:[{type:'Dimension',name:'ServiceName'}]}
      });
      const cols=r.data?.properties?.columns||[], rows=r.data?.properties?.rows||[];
      const ci=cols.findIndex(c=>c.name==='Cost'), si=cols.findIndex(c=>c.name==='ServiceName');
      const breakdown=rows.map(row=>({service:row[si],cost:parseFloat(row[ci]||0).toFixed(2)})).sort((a,b)=>parseFloat(b.cost)-parseFloat(a.cost));
      const total=rows.reduce((s,row)=>s+parseFloat(row[ci]||0),0).toFixed(2);
      send('status', { icon:'✅', text:`Cost data retrieved — ${rows.length} service(s), total $${total}` });
      return { period:period||'current_month', from:start, to:end, total, currency:'USD', breakdown };
    }
    case 'list_resource_groups': {
      send('status', { icon:'📦', text:'Querying Resource Groups...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}/resourcegroups?api-version=2021-04-01`);
      send('status', { icon:'✅', text:`Found ${(data.value||[]).length} resource group(s)` });
      return { resourceGroups:(data.value||[]).map(rg=>({name:rg.name,location:rg.location,state:rg.properties?.provisioningState})), total:(data.value||[]).length };
    }
    case 'get_subscription_info': {
      send('status', { icon:'📋', text:'Querying subscription info...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}?api-version=2022-12-01`);
      send('status', { icon:'✅', text:'Subscription info retrieved' });
      return { subscriptionId:data.subscriptionId, displayName:data.displayName, state:data.state, tenantId:data.tenantId };
    }
    case 'list_all_resources': {
      send('status', { icon:'📡', text:'Querying all resources in subscription...' });
      const data = await azureGet(creds, `/subscriptions/${SUB}/resources?api-version=2021-04-01&$top=${TOP}`);
      const byType = {};
      (data.value||[]).forEach(r=>{ const t=r.type.split('/').pop(); byType[t]=(byType[t]||0)+1; });
      send('status', { icon:'✅', text:`Found ${(data.value||[]).length} resources across ${Object.keys(byType).length} types` });
      return { totalResources:(data.value||[]).length, byType, sample:(data.value||[]).slice(0,10).map(r=>({name:r.name,type:r.type,location:r.location})) };
    }
    default:
      return { error:`Unknown action: ${action}` };
  }
}

async function executeWrite(action, input, creds, SUB, send) {
  const { vm_name, resource_group, location, vault_name, alert_name, metric, threshold, tags } = input;
  switch(action) {
    case 'start_vm': {
      send('status', { icon:'▶️', text:`Sending start command to ${vm_name}...` });
      const r = await azurePost(creds, `/subscriptions/${SUB}/resourceGroups/${resource_group}/providers/Microsoft.Compute/virtualMachines/${vm_name}/start?api-version=2023-07-01`, {});
      if (r.status===202||r.status===200) { await saveAction('azure','start_vm',`Started VM ${vm_name}`); send('status', { icon:'✅', text:`Start command accepted for ${vm_name}` }); return {success:true,message:`✅ VM ${vm_name} is starting. Ready in 1-2 minutes.`}; }
      return {success:false,error:r.data?.error?.message||'Start failed'};
    }
    case 'stop_vm': {
      send('status', { icon:'⏹️', text:`Sending deallocate command to ${vm_name}...` });
      const r = await azurePost(creds, `/subscriptions/${SUB}/resourceGroups/${resource_group}/providers/Microsoft.Compute/virtualMachines/${vm_name}/deallocate?api-version=2023-07-01`, {});
      if (r.status===202||r.status===200) { await saveAction('azure','stop_vm',`Stopped VM ${vm_name}`); send('status', { icon:'✅', text:`Stop command accepted for ${vm_name}` }); return {success:true,message:`✅ VM ${vm_name} is stopping.`}; }
      return {success:false,error:r.data?.error?.message||'Stop failed'};
    }
    case 'restart_vm': {
      send('status', { icon:'🔄', text:`Sending restart command to ${vm_name}...` });
      const r = await azurePost(creds, `/subscriptions/${SUB}/resourceGroups/${resource_group}/providers/Microsoft.Compute/virtualMachines/${vm_name}/restart?api-version=2023-07-01`, {});
      if (r.status===202||r.status===200) { await saveAction('azure','restart_vm',`Restarted VM ${vm_name}`); send('status', { icon:'✅', text:`Restart command accepted for ${vm_name}` }); return {success:true,message:`✅ VM ${vm_name} is restarting.`}; }
      return {success:false,error:r.data?.error?.message||'Restart failed'};
    }
    case 'create_resource_group': {
      send('status', { icon:'📦', text:`Creating resource group: ${resource_group}...` });
      const r = await azurePut(creds, `/subscriptions/${SUB}/resourcegroups/${resource_group}?api-version=2021-04-01`, {location:location||'uksouth',tags:tags||{}});
      if (r.status===200||r.status===201) { await saveAction('azure','create_resource_group',`Created RG ${resource_group}`); send('status', { icon:'✅', text:`Resource group created` }); return {success:true,message:`✅ Resource group "${resource_group}" created`}; }
      return {success:false,error:r.data?.error?.message||'Failed'};
    }
    case 'create_alert': {
      send('status', { icon:'🔔', text:`Creating metric alert: ${alert_name}...` });
      const vmId = `/subscriptions/${SUB}/resourceGroups/${resource_group}/providers/Microsoft.Compute/virtualMachines/${vm_name}`;
      const r = await azurePut(creds, `/subscriptions/${SUB}/resourceGroups/${resource_group}/providers/Microsoft.Insights/metricAlerts/${alert_name}?api-version=2018-03-01`, {
        location:'global', properties:{ description:`Alert: ${metric} on ${vm_name}`, severity:2, enabled:true, scopes:[vmId], evaluationFrequency:'PT5M', windowSize:'PT15M',
          criteria:{'odata.type':'Microsoft.Azure.Monitor.SingleResourceMultipleMetricCriteria',allOf:[{name:'metric1',metricName:metric||'Percentage CPU',operator:'GreaterThan',threshold:threshold||80,timeAggregation:'Average',criterionType:'StaticThresholdCriterion'}]}, autoMitigate:true }
      });
      if (r.status===200||r.status===201) { await saveAction('azure','create_alert',`Created alert "${alert_name}"`); send('status', { icon:'✅', text:`Alert "${alert_name}" created` }); return {success:true,message:`✅ Alert "${alert_name}" created`}; }
      return {success:false,error:r.data?.error?.message||'Failed'};
    }
    default: return {error:`Execute action "${action}" not implemented`};
  }
}

const TOOLS = [
  {
    name: 'query_azure',
    description: `Query ANY Azure service in real-time. ALWAYS use this — NEVER say "I don't have access".
Actions: list_vms, list_aks_clusters, list_app_services, list_functions,
list_storage_accounts, list_blob_containers, list_file_shares,
list_vnets, list_load_balancers, list_vpn_gateways, list_firewalls,
list_sql_databases, list_cosmos_accounts, list_postgresql, list_mysql,
list_entra_users, list_entra_groups, list_entra_apps, list_entra_roles,
list_defender_alerts, list_sentinel_incidents, list_key_vaults, list_security_score,
list_synapse_workspaces, list_data_factories, list_powerbi_workspaces,
list_iot_hubs, list_iot_central, list_digital_twins,
list_alerts, list_log_analytics, get_vm_metrics,
check_vm_backup, list_backup_vaults, get_backup_jobs,
get_cost_breakdown, get_cost_by_service,
list_resource_groups, get_subscription_info, list_all_resources`,
    input_schema: {
      type:'object',
      properties: {
        action:         { type:'string' },
        resource_group: { type:'string' },
        resource_name:  { type:'string' },
        vm_name:        { type:'string' },
        vault_name:     { type:'string' },
        workspace_name: { type:'string' },
        period:         { type:'string', enum:['current_month','last_month','last_3_months'] },
        top:            { type:'number' }
      },
      required:['action']
    }
  },
  {
    name: 'execute_azure',
    description: `Execute write actions on Azure. ONLY call AFTER user confirms with YES.
Actions: start_vm, stop_vm, restart_vm, create_resource_group, create_alert`,
    input_schema: {
      type:'object',
      properties: {
        action:         { type:'string' },
        vm_name:        { type:'string' },
        resource_group: { type:'string' },
        location:       { type:'string' },
        vault_name:     { type:'string' },
        alert_name:     { type:'string' },
        metric:         { type:'string' },
        threshold:      { type:'number' },
        tags:           { type:'object' }
      },
      required:['action']
    }
  },
  {
    name: 'save_to_memory',
    description: 'Save a discovered resource to persistent memory.',
    input_schema: {
      type:'object',
      properties: {
        resource_type:  { type:'string' },
        name:           { type:'string' },
        resource_group: { type:'string' },
        location:       { type:'string' },
        size:           { type:'string' },
        status:         { type:'string' }
      },
      required:['resource_type','name']
    }
  }
];

export async function POST({ request }) {
  try {
    const { messages, platform, subscriptionId } = await request.json();

    const connector = await getConnector(platform);
    if (!connector || connector.status !== 'connected') {
      return new Response(
        `data: ${JSON.stringify({ type:'error', data:'Platform not connected' })}\n\ndata: ${JSON.stringify({ type:'done', data:'' })}\n\n`,
        { headers: { 'Content-Type':'text/event-stream', 'Cache-Control':'no-cache' } }
      );
    }

    const creds = JSON.parse(connector.credentials);
    const SUB = subscriptionId || creds.subscriptionId;

    const [knowledge, recentConvs, infra] = await Promise.all([
      getKnowledge(platform), getConversations(platform, 5), getInfraByPlatform(platform)
    ]);

    const vms    = infra.filter(i=>i.resource_type==='VM');
    const vaults = infra.filter(i=>i.resource_type==='BackupVault');

    const systemPrompt = `You are a senior Azure Cloud Architect AI agent for the SRDN Unified IT Intelligence Platform.
You have LIVE access to the COMPLETE Azure subscription via tools.

SUBSCRIPTION: ${SUB}
${vaults.length>0?`BACKUP VAULTS: ${vaults.map(v=>v.name).join(', ')}`:''}

KNOWN INFRASTRUCTURE:
${vms.length>0 ? vms.map(v=>`  ${v.name} | ${v.status} | ${v.size} | ${v.location}`).join('\n') : '  Run assessment first'}

KNOWLEDGE BASE:
${knowledge.length>0 ? knowledge.map(k=>`  [${k.priority.toUpperCase()}] ${k.title}: ${k.content}`).join('\n') : '  No knowledge entries yet'}

RECENT HISTORY:
${recentConvs.length>0 ? recentConvs.map(c=>`  User: ${c.user_message.substring(0,80)}\n  Agent: ${c.agent_response.substring(0,100)}`).join('\n---\n') : '  No history yet'}

RULES:
1. ALWAYS use query_azure — NEVER say "I don't have access"
2. For write actions: show plan first, ask YES/NO, only execute after YES
3. Use real data from API responses
4. Format clearly with emojis ✅ ⚠️ ❌ 💰 🖥️`;

    const { stream, send, close } = createStream();

    (async () => {
      try {
        send('status', { icon:'🤖', text:'Agent thinking...' });

        let currentMessages = [...messages];
        let iterations = 0;

        while (iterations < 10) {
          iterations++;
          send('status', { icon:'🔗', text:'Calling AI Agent...' });

          const res = await fetch('https://api.anthropic.com/v1/messages', {
            method:'POST',
            headers:{'Content-Type':'application/json','x-api-key':env.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01'},
            body:JSON.stringify({model:'claude-sonnet-4-20250514',max_tokens:4096,system:systemPrompt,tools:TOOLS,messages:currentMessages}),
          });

          const data = await res.json();
          if (data.error) { send('error', data.error.message); close(); return; }

          if (data.stop_reason==='end_turn'||!data.content?.some(c=>c.type==='tool_use')) {
            const text = data.content?.find(c=>c.type==='text')?.text||'Done.';
            const userMsg = messages[messages.length-1]?.content;
            if (typeof userMsg==='string') await saveConversation(platform, userMsg, text);
            send('answer', text);
            close();
            return;
          }

          currentMessages=[...currentMessages,{role:'assistant',content:data.content}];
          const toolResults=[];

          for (const block of data.content) {
            if (block.type==='tool_use') {
              send('tool', { name:block.name, action:block.input?.action||'' });
              let result;
              if (block.name==='query_azure') {
                result = await executeQuery(block.input.action, block.input, creds, SUB, send);
              } else if (block.name==='execute_azure') {
                result = await executeWrite(block.input.action, block.input, creds, SUB, send);
              } else if (block.name==='save_to_memory') {
                await upsertInfra('azure', block.input.resource_type, block.input.name, block.input.resource_group, block.input.location, block.input.size, block.input.status, {});
                result = {saved:true};
                send('status', { icon:'💾', text:`Saved ${block.input.resource_type}: ${block.input.name}` });
              } else {
                result = {error:`Unknown tool: ${block.name}`};
              }
              toolResults.push({type:'tool_result',tool_use_id:block.id,content:JSON.stringify(result,null,2)});
            }
          }

          currentMessages=[...currentMessages,{role:'user',content:toolResults}];
          send('status', { icon:'⚙️', text:'Processing results...' });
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
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      }
    });

  } catch(e) {
    console.error('Chat error:', e.message);
    return new Response(
      `data: ${JSON.stringify({ type:'error', data:e.message })}\n\n`,
      { headers: { 'Content-Type':'text/event-stream' } }
    );
  }
}
