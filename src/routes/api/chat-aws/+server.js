import { getConnector, saveConversation, getConversations, getKnowledge } from '$lib/memory.js';
import { listEC2Instances, listS3Buckets, listVPCs, listSecurityGroups, listRDSInstances, listLambdaFunctions, listEKSClusters, listCloudWatchAlarms, listIAMUsers, getAccountInfo } from '$lib/connectors/aws.js';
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
  name: 'query_aws',
  description: `Query AWS services live. ALWAYS use this.
Actions: list_ec2, list_s3, list_vpcs, list_security_groups, list_rds,
list_lambda, list_eks, list_cloudwatch_alarms, list_iam_users, get_account_info`,
  input_schema: { type:'object', properties:{ action:{type:'string'}, region:{type:'string'} }, required:['action'] }
}];

async function executeAWSQuery(action, input, creds, send) {
  switch(action) {
    case 'list_ec2': { send('status',{icon:'📡',text:'Querying EC2...'}); const r=await listEC2Instances(creds); send('status',{icon:'✅',text:`Found ${r.instances?.length||0} EC2`}); return r; }
    case 'list_s3': { send('status',{icon:'📡',text:'Querying S3...'}); const r=await listS3Buckets(creds); send('status',{icon:'✅',text:`Found ${r.buckets?.length||0} buckets`}); return r; }
    case 'list_vpcs': { send('status',{icon:'🌐',text:'Querying VPCs...'}); const r=await listVPCs(creds); send('status',{icon:'✅',text:`Found ${r.vpcs?.length||0} VPCs`}); return r; }
    case 'list_security_groups': { send('status',{icon:'🛡️',text:'Querying SGs...'}); const r=await listSecurityGroups(creds); send('status',{icon:'✅',text:`Found ${r.securityGroups?.length||0} SGs`}); return r; }
    case 'list_rds': { send('status',{icon:'🗄️',text:'Querying RDS...'}); const r=await listRDSInstances(creds); send('status',{icon:'✅',text:`Found ${r.instances?.length||0} RDS`}); return r; }
    case 'list_lambda': { send('status',{icon:'⚡',text:'Querying Lambda...'}); const r=await listLambdaFunctions(creds); send('status',{icon:'✅',text:`Found ${r.functions?.length||0} functions`}); return r; }
    case 'list_eks': { send('status',{icon:'☸️',text:'Querying EKS...'}); const r=await listEKSClusters(creds); send('status',{icon:'✅',text:`Found ${r.clusters?.length||0} clusters`}); return r; }
    case 'list_cloudwatch_alarms': { send('status',{icon:'🔔',text:'Querying CloudWatch...'}); const r=await listCloudWatchAlarms(creds); send('status',{icon:'✅',text:`Found ${r.alarms?.length||0} alarms`}); return r; }
    case 'list_iam_users': { send('status',{icon:'👥',text:'Querying IAM...'}); const r=await listIAMUsers(creds); send('status',{icon:'✅',text:`Found ${r.users?.length||0} users`}); return r; }
    case 'get_account_info': { send('status',{icon:'ℹ️',text:'Fetching account info...'}); const r=await getAccountInfo(creds); send('status',{icon:'✅',text:'Account info retrieved'}); return r; }
    default: return { error:`Unknown action: ${action}` };
  }
}

export async function POST({ request }) {
  try {
    const { messages } = await request.json();
    const connector = await getConnector('aws');
    if (!connector || connector.status !== 'connected') {
      return new Response(
        `data: ${JSON.stringify({ type:'answer', data:'❌ AWS not connected.' })}\n\n`,
        { headers: { 'Content-Type':'text/event-stream' } }
      );
    }
    const creds = JSON.parse(connector.credentials);
    const [knowledge, recentConvs] = await Promise.all([getKnowledge('aws'), getConversations('aws', 5)]);

    const systemPrompt = `You are an expert AWS Cloud Architect AI agent for SRDN Unified IT Intelligence Platform.
Region: ${creds.region || 'us-east-1'}
KNOWLEDGE: ${knowledge.length>0 ? knowledge.map(k=>`[${k.priority.toUpperCase()}] ${k.title}: ${k.content}`).join(' | ') : 'None'}
RULES: Always use query_aws. Format with ✅ ⚠️ ❌`;

    const { stream, send, close } = createStream();
    (async () => {
      try {
        send('status', { icon:'🤖', text:'AWS Agent starting...' });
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
            if (typeof userMsg==='string') await saveConversation('aws', userMsg, text);
            send('answer', text); close(); return;
          }
          currentMessages = [...currentMessages, { role:'assistant', content:data.content }];
          const toolResults = [];
          for (const block of data.content) {
            if (block.type === 'tool_use') {
              send('tool', { name:block.name, action:block.input?.action||'' });
              const result = block.name==='query_aws' ? await executeAWSQuery(block.input.action, block.input, creds, send) : { error:`Unknown tool` };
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
