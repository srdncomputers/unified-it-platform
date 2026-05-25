// AWS Connector v2 — fixed xmlns parser + toArray helper
import { createHmac, createHash } from 'crypto';

const VERSION = 'v2-xmlns-fix'; // force Vite cache bust

function sign(key, msg) { return createHmac('sha256', key).update(msg).digest(); }
function sha256hex(str) { return createHash('sha256').update(str).digest('hex'); }
function getSignatureKey(sk, ds, r, s) {
  return sign(sign(sign(sign('AWS4'+sk, ds), r), s), 'aws4_request');
}

// Strip xmlns namespaces before parsing — AWS EC2 returns:
// <DescribeInstancesResponse xmlns="http://ec2.amazonaws.com/doc/2016-11-15/">
// which breaks naive tag matching
function parseXML(xml) {
  const cleaned = xml
    .replace(/\s+xmlns(?::\w+)?="[^"]*"/g, '')  // strip xmlns attrs
    .replace(/\s+xsi:\w+="[^"]*"/g, '');          // strip xsi attrs
  const result   = {};
  const tagRegex = /<(\w+)(?:\s[^>]*)?>(([\s\S]*?))<\/\1>/g;
  let m;
  while ((m = tagRegex.exec(cleaned)) !== null) {
    const tag   = m[1];
    const inner = m[2]?.trim() || '';
    const val   = /<\w/.test(inner) ? parseXML(inner) : inner;
    if (result[tag] !== undefined) {
      if (!Array.isArray(result[tag])) result[tag] = [result[tag]];
      result[tag].push(val);
    } else {
      result[tag] = val;
    }
  }
  return result;
}

// AWS returns single object OR array — always normalise to array
function toArr(v) {
  if (v === undefined || v === null || v === '') return [];
  return Array.isArray(v) ? v : [v];
}

// ── Core signed request ───────────────────────────────
export async function awsRequest(creds, service, region, method, path, queryParams = {}, body = '') {
  const r    = region || creds.region || 'us-east-1';
  // IAM and STS are global — no region in hostname
  const host = (service === 'iam' || service === 'sts')
    ? `${service}.amazonaws.com`
    : `${service}.${r}.amazonaws.com`;

  const now       = new Date();
  const amzDate   = now.toISOString().replace(/[:-]|\.\d{3}/g, '').slice(0, 15) + 'Z';
  const dateStamp = amzDate.slice(0, 8);

  const sortedQuery = Object.keys(queryParams).sort()
    .map(k => `${encodeURIComponent(k)}=${encodeURIComponent(queryParams[k])}`).join('&');

  const payloadHash      = sha256hex(body);
  const canonicalHeaders = `host:${host}\nx-amz-date:${amzDate}\n`;
  const signedHeaders    = 'host;x-amz-date';
  const canonicalRequest = [method, path, sortedQuery, canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const credScope        = `${dateStamp}/${r}/${service}/aws4_request`;
  const stringToSign     = `AWS4-HMAC-SHA256\n${amzDate}\n${credScope}\n${sha256hex(canonicalRequest)}`;
  const sigKey           = getSignatureKey(creds.secretAccessKey, dateStamp, r, service);
  const sig              = createHmac('sha256', sigKey).update(stringToSign).digest('hex');
  const auth             = `AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${credScope}, SignedHeaders=${signedHeaders}, Signature=${sig}`;

  const url = `https://${host}${path}${sortedQuery ? '?' + sortedQuery : ''}`;
  const res = await fetch(url, {
    method,
    headers: {
      'Host': host, 'X-Amz-Date': amzDate, 'Authorization': auth,
      'Content-Type': body ? 'application/x-www-form-urlencoded' : 'application/json',
    },
    body: body || undefined
  });

  const text = await res.text();
  if (!res.ok) throw new Error(`AWS ${service} ${res.status}: ${text.substring(0, 300)}`);
  try { return JSON.parse(text); } catch {}
  return parseXML(text);
}

// ── Test connection (STS GetCallerIdentity) ───────────
export async function testAWSConnection(creds) {
  try {
    const data = await awsRequest(creds, 'sts', 'us-east-1', 'POST', '/', {}, 'Action=GetCallerIdentity&Version=2011-06-15');
    const res  = data?.GetCallerIdentityResponse?.GetCallerIdentityResult || {};
    return { success: true, accountId: res.Account || 'Unknown', userId: res.UserId || 'Unknown', arn: res.Arn || 'Unknown', region: creds.region || 'us-east-1' };
  } catch(e) { return { success: false, error: e.message }; }
}

// ── EC2 Instances — scans stored + us-east-1 ─────────
export async function listEC2Instances(creds) {
  const storedRegion = creds.region || 'us-east-1';
  const regions      = [...new Set([storedRegion, 'us-east-1', 'us-east-2', 'us-west-1', 'us-west-2', 'ap-south-1', 'eu-west-1'])];
  const instances    = [];

  for (const region of regions) {
    try {
      const data  = await awsRequest(creds, 'ec2', region, 'POST', '/', {}, 'Action=DescribeInstances&Version=2016-11-15');
      const rsvns = toArr(data?.DescribeInstancesResponse?.reservationSet?.item);
      for (const rsv of rsvns) {
        for (const i of toArr(rsv?.instancesSet?.item)) {
          const tags    = toArr(i?.tagSet?.item);
          const nameTag = tags.find(t => t?.key === 'Name');
          instances.push({
            instanceId:   i?.instanceId   || '',
            name:         nameTag?.value  || i?.instanceId || '',
            instanceType: i?.instanceType || '',
            state:        i?.instanceState?.name || '',
            status:       i?.instanceState?.name || '',
            publicIp:     i?.ipAddress        || '',
            privateIp:    i?.privateIpAddress || '',
            az:           i?.placement?.availabilityZone || '',
            region,
            platform:     i?.platform || 'Linux',
            launchTime:   i?.launchTime || '',
          });
        }
      }
    } catch(e) { console.error(`EC2 ${region}:`, e.message); }
  }

  // Deduplicate
  const seen   = new Set();
  const unique = instances.filter(i => {
    if (!i.instanceId || seen.has(i.instanceId)) return false;
    seen.add(i.instanceId); return true;
  });
  return { instances: unique, total: unique.length };
}

// ── S3 Buckets ────────────────────────────────────────
export async function listS3Buckets(creds) {
  try {
    const now       = new Date();
    const amzDate   = now.toISOString().replace(/[:-]|\.\d{3}/g, '').slice(0, 15) + 'Z';
    const dateStamp = amzDate.slice(0, 8);
    const host      = 's3.amazonaws.com';
    const payloadHash      = sha256hex('');
    const canonicalHeaders = `host:${host}\nx-amz-date:${amzDate}\n`;
    const signedHeaders    = 'host;x-amz-date';
    const canonicalRequest = ['GET', '/', '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
    const credScope        = `${dateStamp}/us-east-1/s3/aws4_request`;
    const stringToSign     = `AWS4-HMAC-SHA256\n${amzDate}\n${credScope}\n${sha256hex(canonicalRequest)}`;
    const sigKey           = getSignatureKey(creds.secretAccessKey, dateStamp, 'us-east-1', 's3');
    const sig              = createHmac('sha256', sigKey).update(stringToSign).digest('hex');
    const res              = await fetch(`https://${host}/`, {
      headers: { 'Host': host, 'X-Amz-Date': amzDate,
        'Authorization': `AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${credScope}, SignedHeaders=${signedHeaders}, Signature=${sig}` }
    });
    const text    = await res.text();
    const data    = parseXML(text);
    const buckets = toArr(data?.ListAllMyBucketsResult?.Buckets?.Bucket);
    return { buckets: buckets.map(b => ({ name: b?.Name || '', creationDate: b?.CreationDate || '' })), total: buckets.length };
  } catch(e) { return { error: e.message, buckets: [] }; }
}

// ── VPCs ──────────────────────────────────────────────
export async function listVPCs(creds) {
  const regions = [...new Set([creds.region || 'us-east-1', 'us-east-1'])];
  const all = [];
  for (const region of regions) {
    try {
      const data = await awsRequest(creds, 'ec2', region, 'POST', '/', {}, 'Action=DescribeVpcs&Version=2016-11-15');
      for (const v of toArr(data?.DescribeVpcsResponse?.vpcSet?.item).filter(v => v?.vpcId)) {
        const name = toArr(v?.tagSet?.item).find(t => t?.key === 'Name')?.value || v?.vpcId || '';
        all.push({ vpcId: v?.vpcId, name, cidr: v?.cidrBlock, state: v?.state, isDefault: v?.isDefault, region });
      }
    } catch {}
  }
  return { vpcs: all, total: all.length };
}

// ── Security Groups ───────────────────────────────────
export async function listSecurityGroups(creds) {
  const regions = [...new Set([creds.region || 'us-east-1', 'us-east-1'])];
  const all = [];
  for (const region of regions) {
    try {
      const data = await awsRequest(creds, 'ec2', region, 'POST', '/', {}, 'Action=DescribeSecurityGroups&Version=2016-11-15');
      for (const s of toArr(data?.DescribeSecurityGroupsResponse?.securityGroupInfo?.item).filter(s => s?.groupId)) {
        all.push({ groupId: s?.groupId, groupName: s?.groupName, description: s?.groupDescription, vpcId: s?.vpcId, region });
      }
    } catch {}
  }
  return { securityGroups: all, total: all.length };
}

// ── RDS Instances ─────────────────────────────────────
export async function listRDSInstances(creds) {
  const regions = [...new Set([creds.region || 'us-east-1', 'us-east-1'])];
  const all = [];
  for (const region of regions) {
    try {
      const data = await awsRequest(creds, 'rds', region, 'POST', '/', {}, 'Action=DescribeDBInstances&Version=2014-10-31');
      for (const i of toArr(data?.DescribeDBInstancesResponse?.DescribeDBInstancesResult?.DBInstances?.DBInstance).filter(i => i?.DBInstanceIdentifier)) {
        all.push({ id: i?.DBInstanceIdentifier, engine: i?.Engine, version: i?.EngineVersion, class: i?.DBInstanceClass, status: i?.DBInstanceStatus, storage: (i?.AllocatedStorage||'') + ' GB', endpoint: i?.Endpoint?.Address, az: i?.AvailabilityZone, region });
      }
    } catch {}
  }
  return { instances: all, total: all.length };
}

// ── Lambda Functions ──────────────────────────────────
export async function listLambdaFunctions(creds) {
  const regions = [...new Set([creds.region || 'us-east-1', 'us-east-1'])];
  const all = [];
  for (const region of regions) {
    try {
      const data = await awsRequest(creds, 'lambda', region, 'GET', '/2015-03-31/functions', {});
      for (const f of (data?.Functions || [])) {
        all.push({ name: f?.FunctionName, runtime: f?.Runtime, memory: (f?.MemorySize||'') + ' MB', timeout: (f?.Timeout||'') + 's', state: f?.State || 'Active', lastModified: f?.LastModified, region });
      }
    } catch {}
  }
  return { functions: all, total: all.length };
}

// ── EKS Clusters ─────────────────────────────────────
export async function listEKSClusters(creds) {
  const regions = [...new Set([creds.region || 'us-east-1', 'us-east-1'])];
  const all = [];
  for (const region of regions) {
    try {
      const data = await awsRequest(creds, 'eks', region, 'GET', '/clusters', {});
      for (const name of (data?.clusters || [])) all.push({ name, region });
    } catch {}
  }
  return { clusters: all, total: all.length };
}

// ── CloudWatch Alarms ─────────────────────────────────
export async function listCloudWatchAlarms(creds) {
  const regions = [...new Set([creds.region || 'us-east-1', 'us-east-1'])];
  const all = [];
  for (const region of regions) {
    try {
      const data = await awsRequest(creds, 'monitoring', region, 'POST', '/', {}, 'Action=DescribeAlarms&Version=2010-08-01');
      for (const a of toArr(data?.DescribeAlarmsResponse?.DescribeAlarmsResult?.MetricAlarms?.member).filter(a => a?.AlarmName)) {
        all.push({ name: a?.AlarmName, state: a?.StateValue, metric: a?.MetricName, namespace: a?.Namespace, reason: (a?.StateReason||'').substring(0,100), region });
      }
    } catch {}
  }
  return { alarms: all, total: all.length };
}

// ── IAM Users ─────────────────────────────────────────
export async function listIAMUsers(creds) {
  try {
    const data  = await awsRequest(creds, 'iam', 'us-east-1', 'POST', '/', {}, 'Action=ListUsers&Version=2010-05-08');
    const users = toArr(data?.ListUsersResponse?.ListUsersResult?.Users?.member);
    return { users: users.filter(u => u?.UserName).map(u => ({ username: u?.UserName, userId: u?.UserId, arn: u?.Arn, created: u?.CreateDate, passwordLastUsed: u?.PasswordLastUsed })), total: users.filter(u => u?.UserName).length };
  } catch(e) { return { error: e.message, users: [] }; }
}

// ── Account Info ──────────────────────────────────────
export async function getAccountInfo(creds) {
  try {
    const data = await awsRequest(creds, 'sts', 'us-east-1', 'POST', '/', {}, 'Action=GetCallerIdentity&Version=2011-06-15');
    const r    = data?.GetCallerIdentityResponse?.GetCallerIdentityResult || {};
    return { accountId: r.Account, userId: r.UserId, arn: r.Arn, region: creds.region || 'us-east-1' };
  } catch(e) { return { error: e.message }; }
}

export async function getCostAndUsage() {
  return { note: 'Cost Explorer requires additional permissions.' };
}
