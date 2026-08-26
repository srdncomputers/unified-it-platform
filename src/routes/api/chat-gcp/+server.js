import { getConnector, saveConversation, getKnowledge, getAIApiKey, getDB } from '$lib/memory.js';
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

const TOOLS = [{ name:'query_gcp', description:`Query GCP services live. Actions: list_gce, list_gke, list_gcs, list_cloud_sql, list_vpcs, list_cloud_functions, list_cloud_run, list_bigquery, list_pubsub, list_firestore, list_service_accounts, list_load_balancers, get_billing_info, get_project_info`, input_schema:{ type:'object', properties:{ action:{type:'string'} }, required:['action'] } }];

async function executeGCPQuery(action, creds, send) {
  switch(action) {
    case 'list_gce':             return await listGCEInstances(creds);
    case 'list_gke':             return await listGKEClusters(creds);
    case 'list_gcs':             return await listGCSBuckets(creds);
    case 'list_cloud_sql':       return await listCloudSQL(creds);
    case 'list_vpcs':            return await listVPCNetworks(creds);
    case 'list_cloud_functions': return await listCloudFunctions(creds);
    case 'list_cloud_run':       return await listCloudRunServices(creds);
    case 'list_bigquery':        return await listBigQueryDatasets(creds);
    case 'list_pubsub':          return await listPubSubTopics(creds);
    case 'list_firestore':       return await listFirestoreDatabases(creds);
    case 'list_service_accounts':return await listServiceAccounts(creds);
    case 'list_load_balancers':  return await listLoadBalancers(creds);
    case 'get_billing_info':     return await getBillingInfo(creds);
    case 'get_project_info':     return await getProjectInfo(creds);
    default: return { error:`Unknown action: ${action}` };
  }
}

export async function POST({ request }) {
  try {
    const userId = await getUserId(request);
    const { messages } = await request.json();

    // ── Get user's AI API key ────────────────────────────
    const apiKey = await getAIApiKey('claude', userId);
    if (!apiKey) {
      return new Response(`data: ${JSON.stringify({ type:'error', data:'No Claude API key found. Please add your key in ⚙️ Settings → AI Keys.' })}\n\n`, { headers:{'Content-Type':'text/event-stream'} });
    }

    const connector = await getConnector('gcp', userId);
    if (!connector || connector.status !== 'connected') {
      return new Response(`data: ${JSON.stringify({ type:'answer', data:'❌ GCP not connected. Go to Connections → GCP.' })}\n\n`, { headers:{'Content-Type':'text/event-stream'} });
    }

    const creds = JSON.parse(connector.credentials);
    const sa = typeof creds.serviceAccount==='string' ? JSON.parse(creds.serviceAccount) : creds.serviceAccount;
    const projectId = creds.projectId || sa?.project_id || 'Unknown';
    const knowledge = await getKnowledge('gcp', userId);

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
          const data = await callClaude({ model:CLAUDE_MODEL, max_tokens:4096, system:systemPrompt, tools:TOOLS, messages:currentMessages }, send, 4, apiKey);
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
              const result = await executeGCPQuery(block.input.action, creds, send);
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
