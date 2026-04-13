import { getConnector, saveConversation, getConversations, getKnowledge } from '$lib/memory.js';
import { listGCEInstances, listGKEClusters, listGCSBuckets, listCloudSQL, listVPCNetworks, listCloudFunctions, listCloudRunServices, listBigQueryDatasets, listPubSubTopics, listFirestoreDatabases, listServiceAccounts, listLoadBalancers, getBillingInfo, getProjectInfo } from '$lib/connectors/gcp.js';
import { callClaude, CLAUDE_MODEL } from '$lib/claude.js';

function createStream() {
  let controller;
  const stream = new ReadableStream({ start(c) { controller = c; } });
  const encoder = new TextEncoder();
  const send = (type, data) => controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type, data })}\n\n`));
  const close = () => controller.close();
  return { stream, send, close };
}

const TOOLS = [{
  name: 'query_gcp',
  description: `Query GCP services live. ALWAYS use this.
Actions: list_gce, list_gke, list_gcs, list_cloud_sql, list_vpcs,
list_cloud_functions, list_cloud_run, list_bigquery, list_pubsub,
list_firestore, list_service_accounts, list_load_balancers, get_billing_info, get_project_info`,
  input_schema: { type:'object', properties:{ action:{type:'string'}, region:{type:'string'} }, required:['action'] }
}];

async function executeGCPQuery(action, input, creds, send) {
  switch(action) {
    case 'list_gce': { send('status',{icon:'📡',text:'Querying Compute Engine...'}); const r=await listGCEInstances(creds); send('status',{icon:'✅',text:`Found ${r.instances?.length||0} VMs`}); return r; }
    case 'list_gke': { send('status',{icon:'☸️',text:'Querying GKE...'}); const r=await listGKEClusters(creds); send('status',{icon:'✅',text:`Found ${r.clusters?.length||0} clusters`}); return r; }
    case 'list_gcs': { send('status',{icon:'💾',text:'Querying Cloud Storage...'}); const r=await listGCSBuckets(creds); send('status',{icon:'✅',text:`Found ${r.buckets?.length||0} buckets`}); return r; }
    case 'list_cloud_sql': { send('status',{icon:'🗄️',text:'Querying Cloud SQL...'}); const r=await listCloudSQL(creds); send('status',{icon:'✅',text:`Found ${r.instances?.length||0} instances`}); return r; }
    case 'list_vpcs': { send('status',{icon:'🌐',text:'Querying VPCs...'}); const r=await listVPCNetworks(creds); send('status',{icon:'✅',text:`Found ${r.networks?.length||0} VPCs`}); return r; }
    case 'list_cloud_functions': { send('status',{icon:'⚡',text:'Querying Cloud Functions...'}); const r=await listCloudFunctions(creds); send('status',{icon:'✅',text:`Found ${r.functions?.length||0} functions`}); return r; }
    case 'list_cloud_run': { send('status',{icon:'🏃',text:'Querying Cloud Run...'}); const r=await listCloudRunServices(creds); send('status',{icon:'✅',text:`Found ${r.services?.length||0} services`}); return r; }
    case 'list_bigquery': { send('status',{icon:'📊',text:'Querying BigQuery...'}); const r=await listBigQueryDatasets(creds); send('status',{icon:'✅',text:`Found ${r.datasets?.length||0} datasets`}); return r; }
    case 'list_pubsub': { send('status',{icon:'📨',text:'Querying Pub/Sub...'}); const r=await listPubSubTopics(creds); send('status',{icon:'✅',text:`Found ${r.topics?.length||0} topics`}); return r; }
    case 'list_firestore': { send('status',{icon:'🔥',text:'Querying Firestore...'}); const r=await listFirestoreDatabases(creds); send('status',{icon:'✅',text:`Found ${r.databases?.length||0} DBs`}); return r; }
    case 'list_service_accounts': { send('status',{icon:'🔐',text:'Querying Service Accounts...'}); const r=await listServiceAccounts(creds); send('status',{icon:'✅',text:`Found ${r.accounts?.length||0} accounts`}); return r; }
    case 'list_load_balancers': { send('status',{icon:'⚖️',text:'Querying Load Balancers...'}); const r=await listLoadBalancers(creds); send('status',{icon:'✅',text:`Found ${r.loadBalancers?.length||0} LBs`}); return r; }
    case 'get_billing_info': { send('status',{icon:'💰',text:'Fetching billing info...'}); const r=await getBillingInfo(creds); send('status',{icon:'✅',text:'Billing info retrieved'}); return r; }
    case 'get_project_info': { send('status',{icon:'ℹ️',text:'Fetching project info...'}); const r=await getProjectInfo(creds); send('status',{icon:'✅',text:`Project: ${r.name||r.projectId}`}); return r; }
    default: return { error:`Unknown action: ${action}` };
  }
}

export async function POST({ request }) {
  try {
    const { messages } = await request.json();
    const connector = await getConnector('gcp');
    if (!connector || connector.status !== 'connected') {
      return new Response(
        `data: ${JSON.stringify({ type:'answer', data:'❌ GCP not connected.' })}\n\n`,
        { headers: { 'Content-Type':'text/event-stream' } }
      );
    }
    const creds = JSON.parse(connector.credentials);
    const sa = typeof creds.serviceAccount==='string' ? JSON.parse(creds.serviceAccount) : creds.serviceAccount;
    const projectId = creds.projectId || sa?.project_id || 'Unknown';
    const [knowledge, recentConvs] = await Promise.all([getKnowledge('gcp'), getConversations('gcp', 5)]);

    const systemPrompt = `You are an expert GCP architect AI agent for SRDN Unified IT Intelligence Platform.
Project: ${projectId}
KNOWLEDGE: ${knowledge.length>0 ? knowledge.map(k=>`[${k.priority.toUpperCase()}] ${k.title}: ${k.content}`).join(' | ') : 'None'}
RULES: Always use query_gcp. Format with ✅ ⚠️ ❌`;

    const { stream, send, close } = createStream();
    (async () => {
      try {
        send('status', { icon:'🤖', text:'GCP Agent starting...' });
        let currentMessages = [...messages];
        let iterations = 0;
        while (iterations < 8) {
          iterations++;
          send('status', { icon:'🔗', text:'Calling AI Agent...' });
          const data = await callClaude({ model:CLAUDE_MODEL, max_tokens:4096, system:systemPrompt, tools:TOOLS, messages:currentMessages }, send);
          if (data.error) { send('error', data.error.message); close(); return; }
          if (data.stop_reason==='end_turn' || !data.content?.some(c=>c.type==='tool_use')) {
            const text = data.content?.find(c=>c.type==='text')?.text || 'Done.';
            const userMsg = messages[messages.length-1]?.content;
            if (typeof userMsg==='string') await saveConversation('gcp', userMsg, text);
            send('answer', text); close(); return;
          }
          currentMessages = [...currentMessages, { role:'assistant', content:data.content }];
          const toolResults = [];
          for (const block of data.content) {
            if (block.type === 'tool_use') {
              send('tool', { name:block.name, action:block.input?.action||'' });
              const result = block.name==='query_gcp' ? await executeGCPQuery(block.input.action, block.input, creds, send) : { error:`Unknown tool` };
              toolResults.push({ type:'tool_result', tool_use_id:block.id, content:JSON.stringify(result,null,2) });
            }
          }
          currentMessages = [...currentMessages, { role:'user', content:toolResults }];
          send('status', { icon:'⚙️', text:'Processing results...' });
        }
        send('answer', 'Reached max steps.'); close();
      } catch(e) { send('error', e.message); close(); }
    })();
    return new Response(stream, { headers:{ 'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive' } });
  } catch(e) {
    return new Response(`data: ${JSON.stringify({ type:'error', data:e.message })}\n\n`, { headers:{ 'Content-Type':'text/event-stream' } });
  }
}
