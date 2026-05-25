import { getConnector, saveConversation, getConversations, getKnowledge } from '$lib/memory.js';
import { callClaude, CLAUDE_MODEL } from '$lib/claude.js';
import { createHmac, createHash } from 'crypto';

// ── AWS Sig v4 ────────────────────────────────────────
function sign(key, msg) { return createHmac('sha256', key).update(msg).digest(); }
function sha256hex(str) { return createHash('sha256').update(str).digest('hex'); }
function getSignatureKey(sk, ds, r, s) {
  return sign(sign(sign(sign('AWS4'+sk, ds), r), s), 'aws4_request');
}

// ── Raw XML value extractor — no recursive parser ─────
// Extracts first value of a tag from XML string
function xmlVal(xml, tag) {
  const m = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`));
  return m ? m[1].trim() : '';
}

// Extracts all occurrences of a tag as array of inner XML strings
function xmlAll(xml, tag) {
  const results = [];
  const rx = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'g');
  let m;
  while ((m = rx.exec(xml)) !== null) results.push(m[1].trim());
  return results;
}

// ── Core request ──────────────────────────────────────
async function awsReq(creds, service, region, method, path, body = '') {
  const r    = region || creds.region || 'us-east-1';
  const host = (service === 'iam' || service === 'sts')
    ? `${service}.amazonaws.com`
    : `${service}.${r}.amazonaws.com`;
  const now       = new Date();
  const amzDate   = now.toISOString().replace(/[:-]|\.\d{3}/g, '').slice(0, 15) + 'Z';
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash      = sha256hex(body);
  const canonicalHeaders = `host:${host}\nx-amz-date:${amzDate}\n`;
  const signedHeaders    = 'host;x-amz-date';
  const canonicalRequest = [method, path, '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const credScope        = `${dateStamp}/${r}/${service}/aws4_request`;
  const stringToSign     = `AWS4-HMAC-SHA256\n${amzDate}\n${credScope}\n${sha256hex(canonicalRequest)}`;
  const sigKey           = getSignatureKey(creds.secretAccessKey, dateStamp, r, service);
  const sig              = createHmac('sha256', sigKey).update(stringToSign).digest('hex');
  const auth             = `AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${credScope}, SignedHeaders=${signedHeaders}, Signature=${sig}`;
  const res = await fetch(`https://${host}${path}`, {
    method,
    headers: { 'Host': host, 'X-Amz-Date': amzDate, 'Authorization': auth, 'Content-Type': body ? 'application/x-www-form-urlencoded' : 'application/json' },
    body: body || undefined
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`AWS ${service} ${res.status}: ${text.substring(0, 200)}`);
  return text; // return raw XML — parse with xmlVal/xmlAll
}

// ── EC2 Instances ─────────────────────────────────────
async function listEC2(creds) {
  const regions   = [...new Set([creds.region||'us-east-1','us-east-1','us-east-2','us-west-1','us-west-2','ap-south-1','eu-west-1'])];
  const instances = [];
  for (const region of regions) {
    try {
      const xml  = await awsReq(creds, 'ec2', region, 'POST', '/', 'Action=DescribeInstances&Version=2016-11-15');
      // Extract each <item> block inside <instancesSet>
      const instSetBlocks = xmlAll(xml, 'instancesSet');
      for (const block of instSetBlocks) {
        const items = xmlAll(block, 'item');
        for (const item of items) {
          const instanceId   = xmlVal(item, 'instanceId');
          if (!instanceId.startsWith('i-')) continue;
          const instanceType = xmlVal(item, 'instanceType');
          const stateName    = xmlVal(xmlVal(item, 'instanceState'), 'name') || xmlVal(item, 'name');
          const privateIp    = xmlVal(item, 'privateIpAddress');
          const publicIp     = xmlVal(item, 'ipAddress');
          const az           = xmlVal(xmlVal(item, 'placement'), 'availabilityZone');
          const launchTime   = xmlVal(item, 'launchTime');
          // Get Name tag
          const tagSet = xmlVal(item, 'tagSet');
          let name = instanceId;
          if (tagSet) {
            const tagItems = xmlAll(tagSet, 'item');
            for (const t of tagItems) {
              if (xmlVal(t, 'key') === 'Name') { name = xmlVal(t, 'value'); break; }
            }
          }
          instances.push({ instanceId, name, instanceType, state: stateName, status: stateName, privateIp, publicIp, az, region, launchTime });
        }
      }
    } catch(e) { console.error(`EC2 ${region}:`, e.message); }
  }
  // Deduplicate
  const seen = new Set();
  const unique = instances.filter(i => { if (!i.instanceId || seen.has(i.instanceId)) return false; seen.add(i.instanceId); return true; });
  return { instances: unique, total: unique.length };
}

// ── S3 Buckets ────────────────────────────────────────
async function listS3(creds) {
  try {
    const now=new Date(); const amzDate=now.toISOString().replace(/[:-]|\.\d{3}/g,'').slice(0,15)+'Z'; const dateStamp=amzDate.slice(0,8);
    const host='s3.amazonaws.com'; const payloadHash=sha256hex('');
    const canonicalHeaders=`host:${host}\nx-amz-date:${amzDate}\n`; const signedHeaders='host;x-amz-date';
    const canonicalRequest=['GET','/','' ,canonicalHeaders,signedHeaders,payloadHash].join('\n');
    const credScope=`${dateStamp}/us-east-1/s3/aws4_request`;
    const stringToSign=`AWS4-HMAC-SHA256\n${amzDate}\n${credScope}\n${sha256hex(canonicalRequest)}`;
    const sigKey=getSignatureKey(creds.secretAccessKey,dateStamp,'us-east-1','s3');
    const sig=createHmac('sha256',sigKey).update(stringToSign).digest('hex');
    const auth=`AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${credScope}, SignedHeaders=${signedHeaders}, Signature=${sig}`;
    const res=await fetch(`https://${host}/`,{headers:{'Host':host,'X-Amz-Date':amzDate,'Authorization':auth}});
    const xml=await res.text();
    const names = [...xml.matchAll(/<Name>([^<]+)<\/Name>/g)].map(m=>m[1]);
    return { buckets: names.map(name => ({ name })), total: names.length };
  } catch(e) { return { error:e.message, buckets:[] }; }
}

// ── RDS ───────────────────────────────────────────────
async function listRDS(creds) {
  const regions=[...new Set([creds.region||'us-east-1','us-east-1'])]; const all=[];
  for (const r of regions) {
    try {
      const xml = await awsReq(creds,'rds',r,'POST','/','Action=DescribeDBInstances&Version=2014-10-31');
      const ids = [...xml.matchAll(/<DBInstanceIdentifier>([^<]+)<\/DBInstanceIdentifier>/g)].map(m=>m[1]);
      const engines = [...xml.matchAll(/<Engine>([^<]+)<\/Engine>/g)].map(m=>m[1]);
      const statuses = [...xml.matchAll(/<DBInstanceStatus>([^<]+)<\/DBInstanceStatus>/g)].map(m=>m[1]);
      ids.forEach((id,i) => all.push({ id, engine:engines[i]||'', status:statuses[i]||'', region:r }));
    } catch {}
  }
  return { instances:all, total:all.length };
}

// ── Lambda ────────────────────────────────────────────
async function listLambda(creds) {
  const regions=[...new Set([creds.region||'us-east-1','us-east-1'])]; const all=[];
  for (const r of regions) {
    try {
      const text = await awsReq(creds,'lambda',r,'GET','/2015-03-31/functions');
      const data = JSON.parse(text);
      for (const f of (data?.Functions||[])) all.push({name:f.FunctionName,runtime:f.Runtime,memory:f.MemorySize+' MB',state:f.State||'Active',region:r});
    } catch {}
  }
  return { functions:all, total:all.length };
}

// ── EKS ───────────────────────────────────────────────
async function listEKS(creds) {
  const regions=[...new Set([creds.region||'us-east-1','us-east-1'])]; const all=[];
  for (const r of regions) {
    try {
      const text = await awsReq(creds,'eks',r,'GET','/clusters');
      const data = JSON.parse(text);
      for (const name of (data?.clusters||[])) all.push({name,region:r});
    } catch {}
  }
  return { clusters:all, total:all.length };
}

// ── IAM ───────────────────────────────────────────────
async function listIAM(creds) {
  try {
    const xml = await awsReq(creds,'iam','us-east-1','POST','/','Action=ListUsers&Version=2010-05-08');
    const users = [...xml.matchAll(/<UserName>([^<]+)<\/UserName>/g)].map(m=>m[1]);
    return { users: users.map(u=>({username:u})), total:users.length };
  } catch(e) { return {error:e.message,users:[]}; }
}

// ── VPCs ──────────────────────────────────────────────
async function listVPCs(creds) {
  const regions=[...new Set([creds.region||'us-east-1','us-east-1'])]; const all=[];
  for (const r of regions) {
    try {
      const xml = await awsReq(creds,'ec2',r,'POST','/','Action=DescribeVpcs&Version=2016-11-15');
      const ids   = [...xml.matchAll(/<vpcId>(vpc-[^<]+)<\/vpcId>/g)].map(m=>m[1]);
      const cidrs = [...xml.matchAll(/<cidrBlock>([^<]+)<\/cidrBlock>/g)].map(m=>m[1]);
      ids.forEach((id,i) => all.push({vpcId:id, cidr:cidrs[i]||'', region:r}));
    } catch {}
  }
  return { vpcs:all, total:all.length };
}

// ── Security Groups ───────────────────────────────────
async function listSGs(creds) {
  const regions=[...new Set([creds.region||'us-east-1','us-east-1'])]; const all=[];
  for (const r of regions) {
    try {
      const xml = await awsReq(creds,'ec2',r,'POST','/','Action=DescribeSecurityGroups&Version=2016-11-15');
      const ids   = [...xml.matchAll(/<groupId>(sg-[^<]+)<\/groupId>/g)].map(m=>m[1]);
      const names = [...xml.matchAll(/<groupName>([^<]+)<\/groupName>/g)].map(m=>m[1]);
      ids.forEach((id,i) => all.push({groupId:id, groupName:names[i]||'', region:r}));
    } catch {}
  }
  return { securityGroups:all, total:all.length };
}

// ── CloudWatch ────────────────────────────────────────
async function listAlarms(creds) {
  const regions=[...new Set([creds.region||'us-east-1','us-east-1'])]; const all=[];
  for (const r of regions) {
    try {
      const xml = await awsReq(creds,'monitoring',r,'POST','/','Action=DescribeAlarms&Version=2010-08-01');
      const names  = [...xml.matchAll(/<AlarmName>([^<]+)<\/AlarmName>/g)].map(m=>m[1]);
      const states = [...xml.matchAll(/<StateValue>([^<]+)<\/StateValue>/g)].map(m=>m[1]);
      names.forEach((n,i) => all.push({name:n, state:states[i]||'', region:r}));
    } catch {}
  }
  return { alarms:all, total:all.length };
}

// ── Account Info ──────────────────────────────────────
async function getAccountInfo(creds) {
  try {
    const xml = await awsReq(creds,'sts','us-east-1','POST','/','Action=GetCallerIdentity&Version=2011-06-15');
    return {
      accountId: xmlVal(xml,'Account'),
      userId:    xmlVal(xml,'UserId'),
      arn:       xmlVal(xml,'Arn'),
      region:    creds.region||'us-east-1'
    };
  } catch(e) { return {error:e.message}; }
}

// ── Stream helpers ────────────────────────────────────
function createStream() {
  let controller;
  const stream  = new ReadableStream({ start(c) { controller = c; } });
  const encoder = new TextEncoder();
  const send    = (type, data) => controller.enqueue(encoder.encode(`data: ${JSON.stringify({type,data})}\n\n`));
  const close   = () => controller.close();
  return { stream, send, close };
}

const TOOLS = [{
  name: 'query_aws',
  description: `Query live AWS infrastructure. ALWAYS call this tool for any data request.
Available actions: list_ec2, list_s3, list_vpcs, list_security_groups, list_rds,
list_lambda, list_eks, list_cloudwatch_alarms, list_iam_users, get_account_info`,
  input_schema: { type:'object', properties:{ action:{type:'string'}, region:{type:'string'} }, required:['action'] }
}];

const ACTION_LABELS = { list_ec2:'EC2 Instances', list_s3:'S3 Buckets', list_vpcs:'VPCs', list_security_groups:'Security Groups', list_rds:'RDS Databases', list_lambda:'Lambda Functions', list_eks:'EKS Clusters', list_cloudwatch_alarms:'CloudWatch Alarms', list_iam_users:'IAM Users', get_account_info:'Account Info' };

async function executeQuery(action, creds, send) {
  send('tool', { name:'query_aws', action });
  try {
    let result;
    switch(action) {
      case 'list_ec2':               result = await listEC2(creds);        break;
      case 'list_s3':                result = await listS3(creds);         break;
      case 'list_vpcs':              result = await listVPCs(creds);       break;
      case 'list_security_groups':   result = await listSGs(creds);        break;
      case 'list_rds':               result = await listRDS(creds);        break;
      case 'list_lambda':            result = await listLambda(creds);     break;
      case 'list_eks':               result = await listEKS(creds);        break;
      case 'list_cloudwatch_alarms': result = await listAlarms(creds);     break;
      case 'list_iam_users':         result = await listIAM(creds);        break;
      case 'get_account_info':       result = await getAccountInfo(creds); break;
      default: result = { error:`Unknown action: ${action}` };
    }
    const count = result?.instances?.length ?? result?.buckets?.length ?? result?.clusters?.length ?? result?.functions?.length ?? result?.vpcs?.length ?? result?.securityGroups?.length ?? result?.alarms?.length ?? result?.users?.length ?? 0;
    send('status', { text:`✅ ${ACTION_LABELS[action]||action}: ${count} found` });
    return result;
  } catch(e) {
    send('status', { text:`❌ ${action}: ${e.message}` });
    return { error:e.message };
  }
}

export async function POST({ request }) {
  try {
    const { messages } = await request.json();
    const connector = await getConnector('aws');
    if (!connector || connector.status !== 'connected') {
      return new Response(`data: ${JSON.stringify({type:'answer',data:'❌ AWS not connected. Go to Connections in the sidebar.'})}\n\n`, { headers:{'Content-Type':'text/event-stream'} });
    }
    const creds    = JSON.parse(connector.credentials);
    const knowledge = await getKnowledge('aws');
    const systemPrompt = `You are an expert AWS Cloud Architect AI agent with live access to the infrastructure.
Account region: ${creds.region||'us-east-1'}
${knowledge.length>0 ? 'CONTEXT:\n'+knowledge.map(k=>`[${k.priority.toUpperCase()}] ${k.title}: ${k.content}`).join('\n') : ''}
ALWAYS use the query_aws tool — never guess or make up data. Format results clearly with tables and emojis.`;

    const { stream, send, close } = createStream();

    (async () => {
      try {
        send('status', { text:'Connecting to AWS...' });
        let msgs = [...messages];
        for (let i = 0; i < 8; i++) {
          const data = await callClaude({ model:CLAUDE_MODEL, max_tokens:4096, system:systemPrompt, tools:TOOLS, messages:msgs }, send);
          if (data.error) { send('error', data.error.message||'Claude error'); close(); return; }
          if (data.stop_reason==='end_turn' || !data.content?.some(c=>c.type==='tool_use')) {
            const text = data.content?.find(c=>c.type==='text')?.text || 'Done.';
            const userMsg = messages[messages.length-1]?.content;
            if (typeof userMsg==='string') await saveConversation('aws', userMsg, text).catch(()=>{});
            send('answer', text); close(); return;
          }
          msgs = [...msgs, { role:'assistant', content:data.content }];
          const toolResults = [];
          for (const block of data.content) {
            if (block.type==='tool_use') {
              const result = await executeQuery(block.input.action, creds, send);
              toolResults.push({ type:'tool_result', tool_use_id:block.id, content:JSON.stringify(result,null,2) });
            }
          }
          msgs = [...msgs, { role:'user', content:toolResults }];
        }
        send('answer','Max iterations reached.'); close();
      } catch(e) { send('error', e.message); close(); }
    })();

    return new Response(stream, { headers:{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive'} });
  } catch(e) {
    return new Response(`data: ${JSON.stringify({type:'error',data:e.message})}\n\n`, { headers:{'Content-Type':'text/event-stream'} });
  }
}
