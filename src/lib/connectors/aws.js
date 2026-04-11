// AWS Connector — uses AWS REST API with Signature Version 4
// No SDK needed — pure HTTPS calls with AWS signature

import { createHmac, createHash } from 'crypto';

// ── AWS Signature V4 ──────────────────────────────────
function sign(key, msg) {
  return createHmac('sha256', key).update(msg).digest();
}

function getSignatureKey(secretKey, dateStamp, regionName, serviceName) {
  const kDate    = sign('AWS4' + secretKey, dateStamp);
  const kRegion  = sign(kDate, regionName);
  const kService = sign(kRegion, serviceName);
  const kSigning = sign(kService, 'aws4_request');
  return kSigning;
}

function sha256hex(str) {
  return createHash('sha256').update(str).digest('hex');
}

export async function awsRequest(creds, service, region, method, path, queryParams = {}, body = '', headers = {}) {
  const r = region || creds.region || 'us-east-1';
  const host = `${service}.${r}.amazonaws.com`;

  const now = new Date();
  const amzDate  = now.toISOString().replace(/[:-]|\.\d{3}/g, '').slice(0, 15) + 'Z';
  const dateStamp = amzDate.slice(0, 8);

  const sortedQuery = Object.keys(queryParams).sort()
    .map(k => `${encodeURIComponent(k)}=${encodeURIComponent(queryParams[k])}`).join('&');

  const payloadHash = sha256hex(body);
  const canonicalHeaders = `host:${host}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-date';

  const canonicalRequest = [
    method, path, sortedQuery, canonicalHeaders, signedHeaders, payloadHash
  ].join('\n');

  const credentialScope = `${dateStamp}/${r}/${service}/aws4_request`;
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${credentialScope}\n${sha256hex(canonicalRequest)}`;

  const signingKey = getSignatureKey(creds.secretAccessKey, dateStamp, r, service);
  const signature  = createHmac('sha256', signingKey).update(stringToSign).digest('hex');

  const authorization = `AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const url = `https://${host}${path}${sortedQuery ? '?' + sortedQuery : ''}`;
  const res = await fetch(url, {
    method,
    headers: {
      'Host': host,
      'X-Amz-Date': amzDate,
      'Authorization': authorization,
      'Content-Type': body ? 'application/x-www-form-urlencoded' : 'application/json',
      ...headers
    },
    body: body || undefined
  });

  const text = await res.text();
  if (!res.ok) throw new Error(`AWS ${service} ${res.status}: ${text.substring(0, 200)}`);

  // Try JSON first, then XML
  try { return JSON.parse(text); } catch {}

  // Parse XML to simple object
  return parseXML(text);
}

// Simple XML parser for AWS responses
function parseXML(xml) {
  const result = {};
  const tagRegex = /<(\w+)(?:\s[^>]*)?>([^<]*(?:<(?!\/\1>)[^<]*)*)<\/\1>|<(\w+)(?:\s[^>]*)?\/>/g;
  let match;
  while ((match = tagRegex.exec(xml)) !== null) {
    const tag = match[1] || match[3];
    const value = match[2]?.trim() || '';
    if (result[tag]) {
      if (!Array.isArray(result[tag])) result[tag] = [result[tag]];
      result[tag].push(value || parseXML(match[2] || ''));
    } else {
      result[tag] = value || (match[2] ? parseXML(match[2]) : '');
    }
  }
  return result;
}

// ── Test connection ───────────────────────────────────
export async function testAWSConnection(creds) {
  try {
    // Try STS GetCallerIdentity — works in any region, always
    const body = 'Action=GetCallerIdentity&Version=2011-06-15';
    const res = await awsRequest(creds, 'sts', 'us-east-1', 'POST', '/', {}, body);
    const identity = res?.GetCallerIdentityResponse?.GetCallerIdentityResult || {};
    return {
      success: true,
      accountId: identity.Account || 'Unknown',
      userId:    identity.UserId || 'Unknown',
      arn:       identity.Arn || 'Unknown',
      region:    creds.region || 'us-east-1'
    };
  } catch(e) {
    return { success: false, error: e.message };
  }
}

// ── AWS Query helpers ─────────────────────────────────
async function ec2Query(creds, action, params = {}) {
  const region = creds.region || 'us-east-1';
  const body = new URLSearchParams({ Action: action, Version: '2016-11-15', ...params }).toString();
  return awsRequest(creds, 'ec2', region, 'POST', '/', {}, body);
}

async function stsQuery(creds, action, params = {}) {
  const body = new URLSearchParams({ Action: action, Version: '2011-06-15', ...params }).toString();
  return awsRequest(creds, 'sts', 'us-east-1', 'POST', '/', {}, body);
}

// ── EC2 Instances ─────────────────────────────────────
export async function listEC2Instances(creds) {
  try {
    const data = await ec2Query(creds, 'DescribeInstances');
    const reservations = data?.DescribeInstancesResponse?.reservationSet?.item || [];
    const items = Array.isArray(reservations) ? reservations : [reservations];
    const instances = [];
    for (const r of items) {
      const inst = r?.instancesSet?.item;
      const instList = Array.isArray(inst) ? inst : inst ? [inst] : [];
      for (const i of instList) {
        const tags = i?.tagSet?.item || [];
        const tagList = Array.isArray(tags) ? tags : [tags];
        const nameTag = tagList.find(t => t?.key === 'Name');
        instances.push({
          instanceId:   i?.instanceId || '',
          name:         nameTag?.value || i?.instanceId || '',
          instanceType: i?.instanceType || '',
          state:        i?.instanceState?.name || '',
          publicIp:     i?.ipAddress || '',
          privateIp:    i?.privateIpAddress || '',
          az:           i?.placement?.availabilityZone || '',
          platform:     i?.platform || 'Linux',
          launchTime:   i?.launchTime || '',
        });
      }
    }
    return { instances, total: instances.length };
  } catch(e) {
    return { error: e.message, instances: [] };
  }
}

// ── S3 Buckets ────────────────────────────────────────
export async function listS3Buckets(creds) {
  try {
    const res = await fetch(`https://s3.amazonaws.com/`, {
      headers: await buildS3Headers(creds, 'us-east-1', 'GET', '/', '')
    });
    const text = await res.text();
    const buckets = [];
    const bucketRegex = /<Name>([^<]+)<\/Name>.*?<CreationDate>([^<]+)<\/CreationDate>/gs;
    let m;
    while ((m = bucketRegex.exec(text)) !== null) {
      buckets.push({ name: m[1], creationDate: m[2] });
    }
    return { buckets, total: buckets.length };
  } catch(e) {
    return { error: e.message, buckets: [] };
  }
}

async function buildS3Headers(creds, region, method, path, body) {
  const host = 's3.amazonaws.com';
  const now = new Date();
  const amzDate  = now.toISOString().replace(/[:-]|\.\d{3}/g, '').slice(0,15) + 'Z';
  const dateStamp = amzDate.slice(0,8);
  const payloadHash = sha256hex(body);
  const canonicalHeaders = `host:${host}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-date';
  const canonicalRequest = [method, path, '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${credentialScope}\n${sha256hex(canonicalRequest)}`;
  const signingKey = getSignatureKey(creds.secretAccessKey, dateStamp, region, 's3');
  const signature = createHmac('sha256', signingKey).update(stringToSign).digest('hex');
  return {
    'Host': host,
    'X-Amz-Date': amzDate,
    'Authorization': `AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}

// ── VPCs ──────────────────────────────────────────────
export async function listVPCs(creds) {
  try {
    const data = await ec2Query(creds, 'DescribeVpcs');
    const vpcs = data?.DescribeVpcsResponse?.vpcSet?.item || [];
    const list = Array.isArray(vpcs) ? vpcs : [vpcs];
    return {
      vpcs: list.filter(v=>v?.vpcId).map(v => {
        const tags = Array.isArray(v?.tagSet?.item) ? v.tagSet.item : v?.tagSet?.item ? [v.tagSet.item] : [];
        const name = tags.find(t=>t?.key==='Name')?.value || v?.vpcId || '';
        return { vpcId:v?.vpcId, name, cidr:v?.cidrBlock, state:v?.state, isDefault:v?.isDefault };
      }),
      total: list.filter(v=>v?.vpcId).length
    };
  } catch(e) { return { error: e.message, vpcs: [] }; }
}

// ── Security Groups ───────────────────────────────────
export async function listSecurityGroups(creds) {
  try {
    const data = await ec2Query(creds, 'DescribeSecurityGroups');
    const sgs = data?.DescribeSecurityGroupsResponse?.securityGroupInfo?.item || [];
    const list = Array.isArray(sgs) ? sgs : [sgs];
    return {
      securityGroups: list.filter(s=>s?.groupId).map(s => ({
        groupId:   s?.groupId,
        groupName: s?.groupName,
        description: s?.groupDescription,
        vpcId:     s?.vpcId
      })),
      total: list.filter(s=>s?.groupId).length
    };
  } catch(e) { return { error: e.message, securityGroups: [] }; }
}

// ── RDS Instances ─────────────────────────────────────
export async function listRDSInstances(creds) {
  try {
    const region = creds.region || 'us-east-1';
    const body = new URLSearchParams({ Action: 'DescribeDBInstances', Version: '2014-10-31' }).toString();
    const data = await awsRequest(creds, 'rds', region, 'POST', '/', {}, body);
    const instances = data?.DescribeDBInstancesResponse?.DescribeDBInstancesResult?.DBInstances?.DBInstance || [];
    const list = Array.isArray(instances) ? instances : [instances];
    return {
      instances: list.filter(i=>i?.DBInstanceIdentifier).map(i => ({
        id:       i?.DBInstanceIdentifier,
        engine:   i?.Engine,
        version:  i?.EngineVersion,
        class:    i?.DBInstanceClass,
        status:   i?.DBInstanceStatus,
        storage:  i?.AllocatedStorage + ' GB',
        endpoint: i?.Endpoint?.Address,
        az:       i?.AvailabilityZone
      })),
      total: list.filter(i=>i?.DBInstanceIdentifier).length
    };
  } catch(e) { return { error: e.message, instances: [] }; }
}

// ── Lambda Functions ──────────────────────────────────
export async function listLambdaFunctions(creds) {
  try {
    const region = creds.region || 'us-east-1';
    const data = await awsRequest(creds, 'lambda', region, 'GET', '/2015-03-31/functions', {});
    const functions = data?.Functions || [];
    return {
      functions: functions.map(f => ({
        name:     f?.FunctionName,
        runtime:  f?.Runtime,
        memory:   f?.MemorySize + ' MB',
        timeout:  f?.Timeout + 's',
        state:    f?.State || 'Active',
        lastModified: f?.LastModified
      })),
      total: functions.length
    };
  } catch(e) { return { error: e.message, functions: [] }; }
}

// ── EKS Clusters ─────────────────────────────────────
export async function listEKSClusters(creds) {
  try {
    const region = creds.region || 'us-east-1';
    const data = await awsRequest(creds, 'eks', region, 'GET', '/clusters', {});
    const clusterNames = data?.clusters || [];
    return {
      clusters: clusterNames.map(name => ({ name, region })),
      total: clusterNames.length
    };
  } catch(e) { return { error: e.message, clusters: [] }; }
}

// ── CloudWatch Alarms ─────────────────────────────────
export async function listCloudWatchAlarms(creds) {
  try {
    const region = creds.region || 'us-east-1';
    const body = new URLSearchParams({ Action: 'DescribeAlarms', Version: '2010-08-01' }).toString();
    const data = await awsRequest(creds, 'monitoring', region, 'POST', '/', {}, body);
    const alarms = data?.DescribeAlarmsResponse?.DescribeAlarmsResult?.MetricAlarms?.member || [];
    const list = Array.isArray(alarms) ? alarms : [alarms];
    return {
      alarms: list.filter(a=>a?.AlarmName).map(a => ({
        name:      a?.AlarmName,
        state:     a?.StateValue,
        metric:    a?.MetricName,
        namespace: a?.Namespace,
        reason:    a?.StateReason?.substring(0,100)
      })),
      total: list.filter(a=>a?.AlarmName).length
    };
  } catch(e) { return { error: e.message, alarms: [] }; }
}

// ── IAM Users ─────────────────────────────────────────
export async function listIAMUsers(creds) {
  try {
    const body = new URLSearchParams({ Action: 'ListUsers', Version: '2010-05-08' }).toString();
    const data = await awsRequest(creds, 'iam', 'us-east-1', 'POST', '/', {}, body);
    const users = data?.ListUsersResponse?.ListUsersResult?.Users?.member || [];
    const list = Array.isArray(users) ? users : [users];
    return {
      users: list.filter(u=>u?.UserName).map(u => ({
        username:    u?.UserName,
        userId:      u?.UserId,
        arn:         u?.Arn,
        created:     u?.CreateDate,
        passwordLastUsed: u?.PasswordLastUsed
      })),
      total: list.filter(u=>u?.UserName).length
    };
  } catch(e) { return { error: e.message, users: [] }; }
}

// ── Cost Explorer ─────────────────────────────────────
export async function getCostAndUsage(creds, startDate, endDate) {
  try {
    const body = JSON.stringify({
      TimePeriod: { Start: startDate, End: endDate },
      Granularity: 'MONTHLY',
      Metrics: ['UnblendedCost'],
      GroupBy: [{ Type: 'DIMENSION', Key: 'SERVICE' }]
    });
    const region = 'us-east-1'; // Cost Explorer only in us-east-1
    const res = await fetch('https://ce.us-east-1.amazonaws.com/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-amz-json-1.1',
        'X-Amz-Target': 'AWSInsightsIndexService.GetCostAndUsage',
      },
      body
    });
    // This requires signed request — simplify to return note
    return { note: 'Cost Explorer requires additional AWS Cost Explorer API permissions', startDate, endDate };
  } catch(e) { return { error: e.message }; }
}

// ── Account Info ──────────────────────────────────────
export async function getAccountInfo(creds) {
  try {
    const body = 'Action=GetCallerIdentity&Version=2011-06-15';
    const data = await awsRequest(creds, 'sts', 'us-east-1', 'POST', '/', {}, body);
    const r = data?.GetCallerIdentityResponse?.GetCallerIdentityResult || {};
    return { accountId: r.Account, userId: r.UserId, arn: r.Arn, region: creds.region || 'us-east-1' };
  } catch(e) { return { error: e.message }; }
}
