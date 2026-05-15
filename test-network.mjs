// Quick network test — checks if the dev server can reach AWS
// Run: node test-network.mjs

import { createHmac, createHash } from 'crypto';
import { readFileSync } from 'fs';
import initSqlJs from 'sql.js';

const SQL  = await initSqlJs();
const db   = new SQL.Database(readFileSync('./data/platform.db'));
const stmt = db.prepare(`SELECT credentials FROM connectors WHERE platform='aws'`);
stmt.step();
const creds = JSON.parse(stmt.getAsObject().credentials);
stmt.free();

console.log('🔑 Access Key:', creds.accessKeyId);
console.log('🌍 Region:', creds.region);
console.log('');

function sign(key, msg) { return createHmac('sha256', key).update(msg).digest(); }
function sha256hex(str) { return createHash('sha256').update(str).digest('hex'); }
function getSignatureKey(sk, ds, r, s) {
  return sign(sign(sign(sign('AWS4'+sk, ds), r), s), 'aws4_request');
}

function parseXML(xml) {
  const result  = {};
  const cleaned = xml.replace(/\s+xmlns(?::\w+)?="[^"]*"/g, '');
  const tagRegex = /<(\w+)(?:\s[^>]*)?>(([\s\S]*?))<\/\1>/g;
  let match;
  while ((match = tagRegex.exec(cleaned)) !== null) {
    const tag   = match[1];
    const inner = match[2]?.trim() || '';
    const value = /<\w/.test(inner) ? parseXML(inner) : inner;
    if (result[tag] !== undefined) {
      if (!Array.isArray(result[tag])) result[tag] = [result[tag]];
      result[tag].push(value);
    } else { result[tag] = value; }
  }
  return result;
}

function toArray(val) {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

async function makeRequest(service, region, body) {
  const host = service === 'iam' || service === 'sts'
    ? `${service}.amazonaws.com`
    : `${service}.${region}.amazonaws.com`;
  const now       = new Date();
  const amzDate   = now.toISOString().replace(/[:-]|\.\d{3}/g,'').slice(0,15)+'Z';
  const dateStamp = amzDate.slice(0,8);
  const payloadHash      = sha256hex(body);
  const canonicalHeaders = `host:${host}\nx-amz-date:${amzDate}\n`;
  const signedHeaders    = 'host;x-amz-date';
  const canonicalRequest = ['POST','/','' ,canonicalHeaders,signedHeaders,payloadHash].join('\n');
  const credScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const sts2      = `AWS4-HMAC-SHA256\n${amzDate}\n${credScope}\n${sha256hex(canonicalRequest)}`;
  const sigKey    = getSignatureKey(creds.secretAccessKey, dateStamp, region, service);
  const sig       = createHmac('sha256', sigKey).update(sts2).digest('hex');
  const auth      = `AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${credScope}, SignedHeaders=${signedHeaders}, Signature=${sig}`;

  const res  = await fetch(`https://${host}/`, {
    method: 'POST',
    headers: { 'Host': host, 'X-Amz-Date': amzDate, 'Authorization': auth, 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  });
  return { status: res.status, text: await res.text() };
}

// Test 1: EC2 instances
console.log('--- Test 1: EC2 DescribeInstances (us-east-1) ---');
try {
  const { status, text } = await makeRequest('ec2', 'us-east-1', 'Action=DescribeInstances&Version=2016-11-15');
  const data  = parseXML(text);
  const items = toArray(data?.DescribeInstancesResponse?.reservationSet?.item);
  const instances = [];
  for (const r of items) {
    for (const i of toArray(r?.instancesSet?.item)) {
      const tags    = toArray(i?.tagSet?.item);
      const nameTag = tags.find(t => t?.key === 'Name');
      instances.push(`${nameTag?.value || i?.instanceId} — ${i?.instanceType} — ${i?.instanceState?.name}`);
    }
  }
  console.log(`HTTP ${status} — Found ${instances.length} instances:`);
  instances.forEach(i => console.log(' •', i));
} catch(e) { console.log('ERROR:', e.message); }

// Test 2: S3
console.log('\n--- Test 2: S3 ListBuckets ---');
try {
  const now       = new Date();
  const amzDate   = now.toISOString().replace(/[:-]|\.\d{3}/g,'').slice(0,15)+'Z';
  const dateStamp = amzDate.slice(0,8);
  const host      = 's3.amazonaws.com';
  const payloadHash      = sha256hex('');
  const canonicalHeaders = `host:${host}\nx-amz-date:${amzDate}\n`;
  const signedHeaders    = 'host;x-amz-date';
  const canonicalRequest = ['GET','/','' ,canonicalHeaders,signedHeaders,payloadHash].join('\n');
  const credScope = `${dateStamp}/us-east-1/s3/aws4_request`;
  const sts2      = `AWS4-HMAC-SHA256\n${amzDate}\n${credScope}\n${sha256hex(canonicalRequest)}`;
  const sigKey    = getSignatureKey(creds.secretAccessKey, dateStamp, 'us-east-1', 's3');
  const sig       = createHmac('sha256', sigKey).update(sts2).digest('hex');
  const auth      = `AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${credScope}, SignedHeaders=${signedHeaders}, Signature=${sig}`;
  const res       = await fetch(`https://${host}/`, { headers: { 'Host': host, 'X-Amz-Date': amzDate, 'Authorization': auth } });
  const text      = await res.text();
  const data      = parseXML(text);
  const buckets   = toArray(data?.ListAllMyBucketsResult?.Buckets?.Bucket);
  console.log(`HTTP ${res.status} — Found ${buckets.length} buckets:`);
  buckets.forEach(b => console.log(' •', b?.Name));
} catch(e) { console.log('ERROR:', e.message); }

// Test 3: IAM users
console.log('\n--- Test 3: IAM ListUsers ---');
try {
  const { status, text } = await makeRequest('iam', 'us-east-1', 'Action=ListUsers&Version=2010-05-08');
  const data  = parseXML(text);
  const users = toArray(data?.ListUsersResponse?.ListUsersResult?.Users?.member);
  console.log(`HTTP ${status} — Found ${users.length} users:`);
  users.forEach(u => console.log(' •', u?.UserName));
} catch(e) { console.log('ERROR:', e.message); }
