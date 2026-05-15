// AWS Connector — uses AWS REST API with Signature Version 4
import { createHmac, createHash } from 'crypto';

function sign(key, msg) { return createHmac('sha256', key).update(msg).digest(); }
function sha256hex(str) { return createHash('sha256').update(str).digest('hex'); }

function getSignatureKey(secretKey, dateStamp, regionName, serviceName) {
  return sign(sign(sign(sign('AWS4' + secretKey, dateStamp), regionName), serviceName), 'aws4_request');
}

// ── Robust XML parser — handles xmlns namespaces ──────
function parseXML(xml) {
  const result = {};
  // Strip xmlns declarations so tag matching works cleanly
  const cleaned = xml.replace(/\s+xmlns(?::\w+)?="[^"]*"/g, '');
  // Match opening+closing tags with content
  const tagRegex = /<(\w+)(?:\s[^>]*)?>(([\s\S]*?))<\/\1>/g;
  let match;
  while ((match = tagRegex.exec(cleaned)) !== null) {
    const tag   = match[1];
    const inner = match[2]?.trim() || '';
    // If inner has child tags, recurse; otherwise it's a text value
    const hasChildren = /<\w/.test(inner);
    const value = hasChildren ? parseXML(inner) : inner;
    if (result[tag] !== undefined) {
      if (!Array.isArray(result[tag])) result[tag] = [result[tag]];
      result[tag].push(value);
    } else {
      result[tag] = value;
    }
  }
  return result;
}

// ── Extract items from AWS list responses ─────────────
// AWS returns either a single object or array under 'item'
function toArray(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  return [val];
}

export async function awsRequest(creds, service, region, method, path, queryParams = {}, body = '') {
  const r    = region || creds.region || 'us-east-1';
  const host = service === 'iam' || service === 'sts'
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
  const credentialScope  = `${dateStamp}/${r}/${service}/aws4_request`;
  const stringToSign     = `AWS4-HMAC-SHA256\n${amzDate}\n${credentialScope}\n${sha256hex(canonicalRequest)}`;
  const signingKey       = getSignatureKey(creds.secretAccessKey, dateStamp, r, service);
  const signature        = createHmac('sha256', signingKey).update(stringToSign).digest('hex');
  const authorization    = `AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const url = `https://${host}${path}${sortedQuery ? '?' + sortedQuery : ''}`;
  const res = await fetch(url, {
    method,
    headers: {
      'Host': host, 'X-Amz-Date': amzDate,
      'Authorization': authorization,
      'Content-Type': body ? 'application/x-www-form-urlencoded' : 'application/json',
    },
    body: body || undefined
  });

  const text = await res.text();
  if (!res.ok) throw new Error(`AWS ${service} ${res.status}: ${text.substring(0, 300)}`);
  try { return JSON.parse(text); } catch {}
  return parseXML(text);
}

// ── Test connection ────────────────────────────────────
export async function testAWSConnection(creds) {
  try {
    const body = 'Action=GetCallerIdentity&Version=2011-06-15';
    const data = await awsRequest(creds, 'sts', 'us-east-1', 'POST', '/', {}, body);
    const res  = data?.GetCallerIdentityResponse?.GetCallerIdentityResult || {};
    return { success: true, accountId: res.Account || 'Unknown', userId: res.UserId || 'Unknown', arn: res.Arn || 'Unknown', region: creds.region || 'us-east-1' };
  } catch(e) { return { success: false, error: e.message }; }
}

// ── EC2 — single region query ─────────────────────────
async function ec2Query(creds, region) {
  const body = 'Action=DescribeInstances&Version=2016-11-15';
  return awsRequest(creds, 'ec2', region, 'POST', '/', {}, body);
}

// ── EC2 Instances — all regions ───────────────────────
export async function listEC2Instances(creds) {
  try {
    const storedRegion = creds.region || 'us-east-1';
    const regions      = [...new Set([storedRegion, 'us-east-1', 'us-east-2', 'us-west-1', 'us-west-2', 'ap-south-1', 'eu-west-1'])];
    const instances    = [];

    for (const region of regions) {
      try {
        const data         = await ec2Query(creds, region);
        const reservations = toArray(data?.DescribeInstancesResponse?.reservationSet?.item);

        for (const r of reservations) {
          const instItems = toArray(r?.instancesSet?.item);
          for (const i of instItems) {
            const tagItems = toArray(i?.tagSet?.item);
            const nameTag  = tagItems.find(t => t?.key === 'Name');
            instances.push({
              instanceId:   i?.instanceId   || '',
              name:         nameTag?.value  || i?.instanceId || '',
              instanceType: i?.instanceType || '',
              state:        i?.instanceState?.name || '',
              status:       i?.instanceState?.name || '',
              publicIp:     i?.ipAddress       || '',
              privateIp:    i?.privateIpAddress || '',
              az:           i?.placement?.availabilityZone || '',
              region,
              platform:     i?.platform || 'Linux',
              launchTime:   i?.launchTime || '',
            });
          }
        }
      } catch { /* skip region */ }
    }

    // Deduplicate by instanceId
    const seen   = new Set();
    const unique = instances.filter(i => {
      if (!i.instanceId || seen.has(i.instanceId)) return false;
      seen.add(i.instanceId); return true;
    });

    return { instances: unique, total: unique.length };
  } catch(e) { return { error: e.message, instances: [] }; }
}

// ── S3 Buckets ─────────────────────────────────────────
export async function listS3Buckets(creds) {
  try {
    const now       = new Date();
    const amzDate   = now.toISOString().replace(/[:-]|\.\d{3}/g, '').slice(0,15) + 'Z';
    const dateStamp = amzDate.slice(0, 8);
    const host      = 's3.amazonaws.com';
    const payloadHash      = sha256hex('');
    const canonicalHeaders = `host:${host}\nx-amz-date:${amzDate}\n`;
    const signedHeaders    = 'host;x-amz-date';
    const canonicalRequest = ['GET', '/', '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
    const credentialScope  = `${dateStamp}/us-east-1/s3/aws4_request`;
    const stringToSign     = `AWS4-HMAC-SHA256\n${amzDate}\n${credentialScope}\n${sha256hex(canonicalRequest)}`;
    const signingKey       = getSignatureKey(creds.secretAccessKey, dateStamp, 'us-east-1', 's3');
    const signature        = createHmac('sha256', signingKey).update(stringToSign).digest('hex');

    const res  = await fetch('https://s3.amazonaws.com/', {
      headers: {
        'Host': host, 'X-Amz-Date': amzDate,
        'Authorization': `AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
      }
    });
    const text    = await res.text();
    const data    = parseXML(text);
    const buckets = toArray(data?.ListAllMyBucketsResult?.Buckets?.Bucket);
    return {
      buckets: buckets.map(b => ({ name: b?.Name || '', creationDate: b?.CreationDate || '' })),
      total: buckets.length
    };
  } catch(e) { return { error: e.message, buckets: [] }; }
}

// ── VPCs ───────────────────────────────────────────────
export async function listVPCs(creds) {
  try {
    const regions = [...new Set([creds.region || 'us-east-1', 'us-east-1'])];
    const allVpcs = [];
    for (const region of regions) {
      try {
        const data = await awsRequest(creds, 'ec2', region, 'POST', '/', {}, 'Action=DescribeVpcs&Version=2016-11-15');
        const vpcs = toArray(data?.DescribeVpcsResponse?.vpcSet?.item);
        for (const v of vpcs.filter(v => v?.vpcId)) {
          const tags = toArray(v?.tagSet?.item);
          const name = tags.find(t => t?.key === 'Name')?.value || v?.vpcId || '';
          allVpcs.push({ vpcId: v?.vpcId, name, cidr: v?.cidrBlock, state: v?.state, isDefault: v?.isDefault, region });
        }
      } catch { /* skip */ }
    }
    return { vpcs: allVpcs, total: allVpcs.length };
  } catch(e) { return { error: e.message, vpcs: [] }; }
}

// ── Security Groups ────────────────────────────────────
export async function listSecurityGroups(creds) {
  try {
    const regions = [...new Set([creds.region || 'us-east-1', 'us-east-1'])];
    const allSgs  = [];
    for (const region of regions) {
      try {
        const data = await awsRequest(creds, 'ec2', region, 'POST', '/', {}, 'Action=DescribeSecurityGroups&Version=2016-11-15');
        const sgs  = toArray(data?.DescribeSecurityGroupsResponse?.securityGroupInfo?.item);
        for (const s of sgs.filter(s => s?.groupId)) {
          allSgs.push({ groupId: s?.groupId, groupName: s?.groupName, description: s?.groupDescription, vpcId: s?.vpcId, region });
        }
      } catch { /* skip */ }
    }
    return { securityGroups: allSgs, total: allSgs.length };
  } catch(e) { return { error: e.message, securityGroups: [] }; }
}

// ── RDS Instances ──────────────────────────────────────
export async function listRDSInstances(creds) {
  try {
    const regions      = [...new Set([creds.region || 'us-east-1', 'us-east-1'])];
    const allInstances = [];
    for (const region of regions) {
      try {
        const data      = await awsRequest(creds, 'rds', region, 'POST', '/', {}, 'Action=DescribeDBInstances&Version=2014-10-31');
        const instances = toArray(data?.DescribeDBInstancesResponse?.DescribeDBInstancesResult?.DBInstances?.DBInstance);
        for (const i of instances.filter(i => i?.DBInstanceIdentifier)) {
          allInstances.push({ id: i?.DBInstanceIdentifier, engine: i?.Engine, version: i?.EngineVersion, class: i?.DBInstanceClass, status: i?.DBInstanceStatus, storage: (i?.AllocatedStorage || '') + ' GB', endpoint: i?.Endpoint?.Address, az: i?.AvailabilityZone, region });
        }
      } catch { /* skip */ }
    }
    return { instances: allInstances, total: allInstances.length };
  } catch(e) { return { error: e.message, instances: [] }; }
}

// ── Lambda Functions ───────────────────────────────────
export async function listLambdaFunctions(creds) {
  try {
    const regions      = [...new Set([creds.region || 'us-east-1', 'us-east-1'])];
    const allFunctions = [];
    for (const region of regions) {
      try {
        const data      = await awsRequest(creds, 'lambda', region, 'GET', '/2015-03-31/functions', {});
        const functions = data?.Functions || [];
        for (const f of functions) {
          allFunctions.push({ name: f?.FunctionName, runtime: f?.Runtime, memory: (f?.MemorySize || '') + ' MB', timeout: (f?.Timeout || '') + 's', state: f?.State || 'Active', lastModified: f?.LastModified, region });
        }
      } catch { /* skip */ }
    }
    return { functions: allFunctions, total: allFunctions.length };
  } catch(e) { return { error: e.message, functions: [] }; }
}

// ── EKS Clusters ──────────────────────────────────────
export async function listEKSClusters(creds) {
  try {
    const regions     = [...new Set([creds.region || 'us-east-1', 'us-east-1'])];
    const allClusters = [];
    for (const region of regions) {
      try {
        const data  = await awsRequest(creds, 'eks', region, 'GET', '/clusters', {});
        const names = data?.clusters || [];
        for (const name of names) allClusters.push({ name, region });
      } catch { /* skip */ }
    }
    return { clusters: allClusters, total: allClusters.length };
  } catch(e) { return { error: e.message, clusters: [] }; }
}

// ── CloudWatch Alarms ──────────────────────────────────
export async function listCloudWatchAlarms(creds) {
  try {
    const regions   = [...new Set([creds.region || 'us-east-1', 'us-east-1'])];
    const allAlarms = [];
    for (const region of regions) {
      try {
        const data   = await awsRequest(creds, 'monitoring', region, 'POST', '/', {}, 'Action=DescribeAlarms&Version=2010-08-01');
        const alarms = toArray(data?.DescribeAlarmsResponse?.DescribeAlarmsResult?.MetricAlarms?.member);
        for (const a of alarms.filter(a => a?.AlarmName)) {
          allAlarms.push({ name: a?.AlarmName, state: a?.StateValue, metric: a?.MetricName, namespace: a?.Namespace, reason: (a?.StateReason || '').substring(0, 100), region });
        }
      } catch { /* skip */ }
    }
    return { alarms: allAlarms, total: allAlarms.length };
  } catch(e) { return { error: e.message, alarms: [] }; }
}

// ── IAM Users ──────────────────────────────────────────
export async function listIAMUsers(creds) {
  try {
    const data  = await awsRequest(creds, 'iam', 'us-east-1', 'POST', '/', {}, 'Action=ListUsers&Version=2010-05-08');
    const users = toArray(data?.ListUsersResponse?.ListUsersResult?.Users?.member);
    return {
      users: users.filter(u => u?.UserName).map(u => ({ username: u?.UserName, userId: u?.UserId, arn: u?.Arn, created: u?.CreateDate, passwordLastUsed: u?.PasswordLastUsed })),
      total: users.filter(u => u?.UserName).length
    };
  } catch(e) { return { error: e.message, users: [] }; }
}

// ── Account Info ───────────────────────────────────────
export async function getAccountInfo(creds) {
  try {
    const data = await awsRequest(creds, 'sts', 'us-east-1', 'POST', '/', {}, 'Action=GetCallerIdentity&Version=2011-06-15');
    const r    = data?.GetCallerIdentityResponse?.GetCallerIdentityResult || {};
    return { accountId: r.Account, userId: r.UserId, arn: r.Arn, region: creds.region || 'us-east-1' };
  } catch(e) { return { error: e.message }; }
}

// ── Cost Explorer ──────────────────────────────────────
export async function getCostAndUsage(creds) {
  return { note: 'Cost Explorer requires additional permissions. Enable via AWS Console → Cost Management.' };
}
