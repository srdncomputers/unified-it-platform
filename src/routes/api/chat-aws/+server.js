import { env } from '$env/dynamic/private';
import { getConnector, saveConversation, getConversations, getKnowledge, getInfraByPlatform, upsertInfra, saveAction } from '$lib/memory.js';
import { listEC2Instances, listS3Buckets, listVPCs, listSecurityGroups, listRDSInstances, listLambdaFunctions, listEKSClusters, listCloudWatchAlarms, listIAMUsers, getAccountInfo } from '$lib/connectors/aws.js';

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
    name: 'query_aws',
    description: `Query AWS services live. ALWAYS use this — never say you don't have access.
Actions: list_ec2, list_s3, list_vpcs, list_security_groups, list_rds,
list_lambda, list_eks, list_cloudwatch_alarms, list_iam_users, get_account_info`,
    input_schema: {
      type: 'object',
      properties: {
        action: { type: 'string' },
        region: { type: 'string', description: 'AWS region override' }
      },
      required: ['action']
    }
  }
];

async function executeAWSQuery(action, input, creds, send) {
  switch(action) {
    case 'list_ec2':
      send('status', { icon:'📡', text:'Querying EC2 instances...' });
      const ec2 = await listEC2Instances(creds);
      send('status', { icon:'✅', text:`Found ${ec2.instances?.length||0} EC2 instance(s)` });
      return ec2;

    case 'list_s3':
      send('status', { icon:'📡', text:'Querying S3 buckets...' });
      const s3 = await listS3Buckets(creds);
      send('status', { icon:'✅', text:`Found ${s3.buckets?.length||0} S3 bucket(s)` });
      return s3;

    case 'list_vpcs':
      send('status', { icon:'🌐', text:'Querying VPCs...' });
      const vpcs = await listVPCs(creds);
      send('status', { icon:'✅', text:`Found ${vpcs.vpcs?.length||0} VPC(s)` });
      return vpcs;

    case 'list_security_groups':
      send('status', { icon:'🛡️', text:'Querying Security Groups...' });
      const sgs = await listSecurityGroups(creds);
      send('status', { icon:'✅', text:`Found ${sgs.securityGroups?.length||0} Security Group(s)` });
      return sgs;

    case 'list_rds':
      send('status', { icon:'🗄️', text:'Querying RDS instances...' });
      const rds = await listRDSInstances(creds);
      send('status', { icon:'✅', text:`Found ${rds.instances?.length||0} RDS instance(s)` });
      return rds;

    case 'list_lambda':
      send('status', { icon:'⚡', text:'Querying Lambda functions...' });
      const lambda = await listLambdaFunctions(creds);
      send('status', { icon:'✅', text:`Found ${lambda.functions?.length||0} Lambda function(s)` });
      return lambda;

    case 'list_eks':
      send('status', { icon:'☸️', text:'Querying EKS clusters...' });
      const eks = await listEKSClusters(creds);
      send('status', { icon:'✅', text:`Found ${eks.clusters?.length||0} EKS cluster(s)` });
      return eks;

    case 'list_cloudwatch_alarms':
      send('status', { icon:'🔔', text:'Querying CloudWatch alarms...' });
      const alarms = await listCloudWatchAlarms(creds);
      send('status', { icon:'✅', text:`Found ${alarms.alarms?.length||0} alarm(s)` });
      return alarms;

    case 'list_iam_users':
      send('status', { icon:'👥', text:'Querying IAM users...' });
      const iam = await listIAMUsers(creds);
      send('status', { icon:'✅', text:`Found ${iam.users?.length||0} IAM user(s)` });
      return iam;

    case 'get_account_info':
      send('status', { icon:'ℹ️', text:'Fetching AWS account info...' });
      const info = await getAccountInfo(creds);
      send('status', { icon:'✅', text:'Account info retrieved' });
      return info;

    default:
      return { error: `Unknown action: ${action}` };
  }
}

export async function POST({ request }) {
  try {
    const { messages, platform, subscriptionId } = await request.json();

    const connector = await getConnector('aws');
    if (!connector || connector.status !== 'connected') {
      return new Response(
        `data: ${JSON.stringify({ type:'answer', data:'❌ AWS not connected. Please connect it from the platform selector.' })}\n\ndata: ${JSON.stringify({ type:'done', data:'' })}\n\n`,
        { headers: { 'Content-Type':'text/event-stream' } }
      );
    }

    const creds = JSON.parse(connector.credentials);
    const [knowledge, recentConvs] = await Promise.all([
      getKnowledge('aws'), getConversations('aws', 5)
    ]);

    const systemPrompt = `You are an expert AWS Cloud Architect AI agent for the SRDN Unified IT Intelligence Platform.
You have LIVE access to this AWS account via tools. Region: ${creds.region || 'us-east-1'}

KNOWLEDGE BASE:
${knowledge.length>0 ? knowledge.map(k=>`  [${k.priority.toUpperCase()}] ${k.title}: ${k.content}`).join('\n') : '  No knowledge entries yet'}

RECENT HISTORY:
${recentConvs.length>0 ? recentConvs.map(c=>`  User: ${c.user_message.substring(0,80)}\n  Agent: ${c.agent_response.substring(0,100)}`).join('\n---\n') : '  No history yet'}

AWS SERVICES YOU CAN QUERY:
🖥️  EC2 Instances → list_ec2
💾  S3 Buckets → list_s3
🌐  VPCs → list_vpcs
🛡️  Security Groups → list_security_groups
🗄️  RDS Databases → list_rds
⚡  Lambda Functions → list_lambda
☸️  EKS Clusters → list_eks
🔔  CloudWatch Alarms → list_cloudwatch_alarms
👥  IAM Users → list_iam_users
ℹ️  Account Info → get_account_info

RULES:
1. ALWAYS use query_aws for any AWS question — NEVER say "I don't have access"
2. Use real data from API responses
3. Format clearly with emojis ✅ ⚠️ ❌`;

    const { stream, send, close } = createStream();

    (async () => {
      try {
        send('status', { icon:'🤖', text:'AWS Agent starting...' });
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
            if (typeof userMsg==='string') await saveConversation('aws', userMsg, text);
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
              if (block.name === 'query_aws') {
                result = await executeAWSQuery(block.input.action, block.input, creds, send);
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
        console.error('AWS chat error:', e.message);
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
