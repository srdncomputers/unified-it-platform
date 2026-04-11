import { env } from '$env/dynamic/private';
import { getConnector, saveConversation, getConversations, getKnowledge } from '$lib/memory.js';
import { listGCEInstances, listGKEClusters, listGCSBuckets, listCloudSQL, listVPCNetworks, listCloudFunctions, listCloudRunServices, listBigQueryDatasets, listPubSubTopics, listFirestoreDatabases, listServiceAccounts, listLoadBalancers, getBillingInfo, getProjectInfo } from '$lib/connectors/gcp.js';

function createStream() {
  let controller;
  const stream = new ReadableStream({ start(c) { controller = c; } });
  const encoder = new TextEncoder();
  const send = (type, data) => controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type, data })}\n\n`));
  const close = () => controller.close();
  return { stream, send, close };
}

const TOOLS = [
  {
    name: 'query_gcp',
    description: `Query GCP services live. ALWAYS use this — never say you don't have access.
Actions: list_gce, list_gke, list_gcs, list_cloud_sql, list_vpcs,
list_cloud_functions, list_cloud_run, list_bigquery, list_pubsub,
list_firestore, list_service_accounts, list_load_balancers,
get_billing_info, get_project_info`,
    input_schema: {
      type: 'object',
      properties: {
        action: { type: 'string' },
        region: { type: 'string' }
      },
      required: ['action']
    }
  }
];

async function executeGCPQuery(action, input, creds, send) {
  switch(action) {
    case 'list_gce':
      send('status', { icon:'📡', text:'Querying Compute Engine instances...' });
      const gce = await listGCEInstances(creds);
      send('status', { icon:'✅', text:`Found ${gce.instances?.length||0} GCE instance(s)` });
      return gce;
    case 'list_gke':
      send('status', { icon:'☸️', text:'Querying GKE clusters...' });
      const gke = await listGKEClusters(creds);
      send('status', { icon:'✅', text:`Found ${gke.clusters?.length||0} GKE cluster(s)` });
      return gke;
    case 'list_gcs':
      send('status', { icon:'💾', text:'Querying Cloud Storage buckets...' });
      const gcs = await listGCSBuckets(creds);
      send('status', { icon:'✅', text:`Found ${gcs.buckets?.length||0} bucket(s)` });
      return gcs;
    case 'list_cloud_sql':
      send('status', { icon:'🗄️', text:'Querying Cloud SQL instances...' });
      const sql = await listCloudSQL(creds);
      send('status', { icon:'✅', text:`Found ${sql.instances?.length||0} Cloud SQL instance(s)` });
      return sql;
    case 'list_vpcs':
      send('status', { icon:'🌐', text:'Querying VPC Networks...' });
      const vpcs = await listVPCNetworks(creds);
      send('status', { icon:'✅', text:`Found ${vpcs.networks?.length||0} VPC(s)` });
      return vpcs;
    case 'list_cloud_functions':
      send('status', { icon:'⚡', text:'Querying Cloud Functions...' });
      const fns = await listCloudFunctions(creds);
      send('status', { icon:'✅', text:`Found ${fns.functions?.length||0} function(s)` });
      return fns;
    case 'list_cloud_run':
      send('status', { icon:'🏃', text:'Querying Cloud Run services...' });
      const run = await listCloudRunServices(creds);
      send('status', { icon:'✅', text:`Found ${run.services?.length||0} Cloud Run service(s)` });
      return run;
    case 'list_bigquery':
      send('status', { icon:'📊', text:'Querying BigQuery datasets...' });
      const bq = await listBigQueryDatasets(creds);
      send('status', { icon:'✅', text:`Found ${bq.datasets?.length||0} dataset(s)` });
      return bq;
    case 'list_pubsub':
      send('status', { icon:'📨', text:'Querying Pub/Sub topics...' });
      const ps = await listPubSubTopics(creds);
      send('status', { icon:'✅', text:`Found ${ps.topics?.length||0} topic(s)` });
      return ps;
    case 'list_firestore':
      send('status', { icon:'🔥', text:'Querying Firestore databases...' });
      const fs = await listFirestoreDatabases(creds);
      send('status', { icon:'✅', text:`Found ${fs.databases?.length||0} database(s)` });
      return fs;
    case 'list_service_accounts':
      send('status', { icon:'🔐', text:'Querying IAM service accounts...' });
      const sa = await listServiceAccounts(creds);
      send('status', { icon:'✅', text:`Found ${sa.accounts?.length||0} service account(s)` });
      return sa;
    case 'list_load_balancers':
      send('status', { icon:'⚖️', text:'Querying Load Balancers...' });
      const lb = await listLoadBalancers(creds);
      send('status', { icon:'✅', text:`Found ${lb.loadBalancers?.length||0} load balancer(s)` });
      return lb;
    case 'get_billing_info':
      send('status', { icon:'💰', text:'Fetching billing info...' });
      const billing = await getBillingInfo(creds);
      send('status', { icon:'✅', text:'Billing info retrieved' });
      return billing;
    case 'get_project_info':
      send('status', { icon:'ℹ️', text:'Fetching project info...' });
      const proj = await getProjectInfo(creds);
      send('status', { icon:'✅', text:`Project: ${proj.name||proj.projectId}` });
      return proj;
    default:
      return { error: `Unknown action: ${action}` };
  }
}

export async function POST({ request }) {
  try {
    const { messages } = await request.json();

    const connector = await getConnector('gcp');
    if (!connector || connector.status !== 'connected') {
      return new Response(
        `data: ${JSON.stringify({ type:'answer', data:'❌ GCP not connected. Please connect it from the platform selector.' })}\n\ndata: ${JSON.stringify({ type:'done', data:'' })}\n\n`,
        { headers: { 'Content-Type':'text/event-stream' } }
      );
    }

    const creds = JSON.parse(connector.credentials);
    const sa = typeof creds.serviceAccount === 'string' ? JSON.parse(creds.serviceAccount) : creds.serviceAccount;
    const projectId = creds.projectId || sa?.project_id || 'Unknown';

    const [knowledge, recentConvs] = await Promise.all([
      getKnowledge('gcp'), getConversations('gcp', 5)
    ]);

    const systemPrompt = `You are an expert Google Cloud Platform architect AI agent for the SRDN Unified IT Intelligence Platform.
You have LIVE access to GCP project: ${projectId}

KNOWLEDGE BASE:
${knowledge.length>0 ? knowledge.map(k=>`  [${k.priority.toUpperCase()}] ${k.title}: ${k.content}`).join('\n') : '  No knowledge entries yet'}

RECENT HISTORY:
${recentConvs.length>0 ? recentConvs.map(c=>`  User: ${c.user_message.substring(0,80)}\n  Agent: ${c.agent_response.substring(0,100)}`).join('\n---\n') : '  No history yet'}

GCP SERVICES YOU CAN QUERY:
🖥️  Compute Engine VMs → list_gce
☸️  GKE Clusters → list_gke
💾  Cloud Storage → list_gcs
🗄️  Cloud SQL → list_cloud_sql
🌐  VPC Networks → list_vpcs
⚡  Cloud Functions → list_cloud_functions
🏃  Cloud Run → list_cloud_run
📊  BigQuery → list_bigquery
📨  Pub/Sub → list_pubsub
🔥  Firestore → list_firestore
🔐  Service Accounts → list_service_accounts
⚖️  Load Balancers → list_load_balancers
💰  Billing → get_billing_info
ℹ️  Project Info → get_project_info

RULES:
1. ALWAYS use query_gcp — NEVER say "I don't have access"
2. Use real data from API responses
3. Format clearly with emojis ✅ ⚠️ ❌`;

    const { stream, send, close } = createStream();

    (async () => {
      try {
        send('status', { icon:'🤖', text:'GCP Agent starting...' });
        let currentMessages = [...messages];
        let iterations = 0;

        while (iterations < 8) {
          iterations++;
          send('status', { icon:'🔗', text:'Calling AI Agent...' });

          const res = await fetch('https://api.anthropic.com/v1/messages', {
            method:'POST',
            headers:{'Content-Type':'application/json','x-api-key':env.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01'},
            body:JSON.stringify({ model:'claude-sonnet-4-20250514', max_tokens:4096, system:systemPrompt, tools:TOOLS, messages:currentMessages }),
          });

          const data = await res.json();
          if (data.error) { send('error', data.error.message); close(); return; }

          if (data.stop_reason==='end_turn' || !data.content?.some(c=>c.type==='tool_use')) {
            const text = data.content?.find(c=>c.type==='text')?.text || 'Done.';
            const userMsg = messages[messages.length-1]?.content;
            if (typeof userMsg==='string') await saveConversation('gcp', userMsg, text);
            send('answer', text);
            close();
            return;
          }

          currentMessages = [...currentMessages, { role:'assistant', content:data.content }];
          const toolResults = [];

          for (const block of data.content) {
            if (block.type === 'tool_use') {
              send('tool', { name:block.name, action:block.input?.action||'' });
              let result;
              if (block.name === 'query_gcp') {
                result = await executeGCPQuery(block.input.action, block.input, creds, send);
              } else {
                result = { error: `Unknown tool: ${block.name}` };
              }
              toolResults.push({ type:'tool_result', tool_use_id:block.id, content:JSON.stringify(result,null,2) });
            }
          }

          currentMessages = [...currentMessages, { role:'user', content:toolResults }];
          send('status', { icon:'⚙️', text:'Processing results...' });
        }

        send('answer', 'Reached max steps. Please try a more specific question.');
        close();
      } catch(e) {
        console.error('GCP chat error:', e.message);
        send('error', e.message);
        close();
      }
    })();

    return new Response(stream, {
      headers: { 'Content-Type':'text/event-stream', 'Cache-Control':'no-cache', 'Connection':'keep-alive' }
    });

  } catch(e) {
    return new Response(
      `data: ${JSON.stringify({ type:'error', data:e.message })}\n\n`,
      { headers: { 'Content-Type':'text/event-stream' } }
    );
  }
}
