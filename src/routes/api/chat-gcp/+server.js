import { getConnector, saveConversation, getConversations, getKnowledge, getDB } from '$lib/memory.js';
import { listGCEInstances, listGKEClusters, listGCSBuckets, listCloudSQL, listVPCNetworks, listCloudFunctions, listCloudRunServices, listBigQueryDatasets, listPubSubTopics, listFirestoreDatabases, listServiceAccounts, listLoadBalancers, getBillingInfo, getProjectInfo } from '$lib/connectors/gcp.js';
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

const TOOLS = [{ name:'query_gcp', description:`Query GCP services live. Actions: list_gce, list_gke, list_gcs, list_cloud_sql, list_vpcs, list_cloud_functions, list_cloud_run, list_bigquery, list_pubsub, list_firestore, list_service_accounts, list_load_balancers, get_billing_info, get_project_info`, input_schema:{ type:'object', properties:{ action:{type:'string'}, region:{type:'string'} }, required:['action'] } }];

async function executeGCPQuery(action, input, creds, send) {
  switch(action) {
    case 'list_gce': { send('status',{icon:'📡',text:'Querying Compute Engine...'}); const r=await listGCEInstances(creds); return r; }
    case 'list_gke': { send('status',{icon:'☸️',text:'Querying GKE...'}); const r=await listGKEClusters(creds); return r; }
    case 'list_gcs': { send('status',{icon:'💾',text:'Querying Cloud Storage...'}); const r=await listGCSBuckets(creds); return r; }
    case 'list_cloud_sql': { send('status',{icon:'🗄️',text:'Querying Cloud SQL...'}); const r=await listCloudSQL(creds); return r; }
    case 'list_vpcs': { send('status',{icon:'🌐',text:'Querying VPCs...'}); const r=await listVPCNetworks(creds); return r; }
    case 'list_cloud_functions': { send('status',{icon:'⚡',text:'Querying Cloud Functions...'}); const r=await listCloudFunctions(creds); return r; }
    case 'list_cloud_run': { send('status',{icon:'🏃',text:'Querying Cloud Run...'}); const r=await listCloudRunServices(creds); return r; }
    case 'list_bigquery': { send('status',{icon:'📊',text:'Querying BigQuery...'}); const r=await listBigQueryDatasets(creds); return r; }
    case 'list_pubsub': { send('status',{icon:'📨',text:'Querying Pub/Sub...'}); const r=await listPubSubTopics(creds); return r; }
    case 'list_firestore': { send('status',{icon:'🔥',text:'Querying Firestore...'}); const r=await listFirestoreDatabases(creds); return r; }
    case 'list_service_accounts': { send('status',{icon:'🔐',text:'Querying Service Accounts...'}); const r=await listServiceAccounts(creds); return r; }
    case 'list_load_balancers': { send('status',{icon:'⚖️',text:'Querying Load Balancers...'}); const r=await listLoadBalancers(creds); return r; }
    case 'get_billing_info': { send('status',{icon:'💰',text:'Fetching billing info...'}); const r=await getBillingInfo(creds); return r; }
    case 'get_project_info': { send('status',{icon:'ℹ️',text:'Fetching project info...'}); const r=await getProjectInfo(creds); return r; }
    default: return { error:`Unknown action: ${action}` };
  }
}

export async function POST({ request }) {
  try {
    const userId = await getUserId(request);
    const { messages } = await request.json();

    const connector = await getConnector('gcp', userId);
    if (!connector || connector.status !== 'connected') {
      return new Response(`data: ${JSON.stringify({ type:'answer', data:'❌ GCP not connected. Go to Connections → GCP.' })}\n\n`, { headers:{'Content-Type':'text/event-stream'} });
    }

    const creds = JSON.parse(connector.credentials);
    const sa = typeof creds.serviceAccount==='string' ? JSON.parse(creds.serviceAccount) : creds.serviceAccount;
    const projectId = creds.projectId || sa?.project_id || 'Unknown';
    const [knowledge, recentConvs] = await Promise.all([getKnowledge('gcp', userId), getConversations('gcp', 5, userId)]);

    const systemPrompt = `You are an expert GCP architect AI agent for SRDN Unified IT Intelligence Platform.
Project: ${projectId}
KNOWLEDGE: ${knowledge.length>0 ? knowledge.map(k=>`[${k.priority.toUpperCase()}] ${k.title}: ${k.content}`).join(' | ') : 'None'}
RULES: Always use query_gcp. Format with ✅ ⚠️ ❌`;

    const { stream, send, close } = createStream();
    (async () => {
      try {
        send('status', { icon:'🤖', text:'GCP Agent starting...' });
        let currentMessages = [...messages];
        for (let i = 0; i < 8; i++) {
          send('status', { icon:'🔗', text:'Calling AI Agent...' });
          const data = await callClaude({ model:CLAUDE_MODEL, max_tokens:4096, system:systemPrompt, tools:TOOLS, messages:currentMessages }, send);
          if (data.error) { send('error', data.error.message); close(); return; }
          if (data.stop_reason==='end_turn' || !data.content?.some(c=>c.type==='tool_use')) {
            const text = data.content?.find(c=>c.type==='text')?.text || 'Done.';
            const userMsg = messages[messages.length-1]?.content;
            if (typeof userMsg==='string') await saveConversation('gcp', userMsg, text, userId).catch(()=>{});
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
        }
        send('answer', 'Reached max steps.'); close();
      } catch(e) { send('error', e.message); close(); }
    })();
    return new Response(stream, { headers:{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive'} });
  } catch(e) {
    return new Response(`data: ${JSON.stringify({ type:'error', data:e.message })}\n\n`, { headers:{'Content-Type':'text/event-stream'} });
  }
}
