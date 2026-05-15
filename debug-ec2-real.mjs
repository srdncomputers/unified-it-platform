// Debug EC2 using ACTUAL credentials from the database
// Run: node debug-ec2-real.mjs

import { createHmac, createHash } from 'crypto';
import { readFileSync } from 'fs';
import initSqlJs from 'sql.js';

// Read credentials directly from SQLite
const SQL = await initSqlJs();
const db  = new SQL.Database(readFileSync('./data/platform.db'));
const stmt = db.prepare(`SELECT credentials FROM connectors WHERE platform='aws'`);
stmt.step();
const row  = stmt.getAsObject();
stmt.free();

const creds = JSON.parse(row.credentials);
console.log('🔑 Using Access Key:', creds.accessKeyId);
console.log('🌍 Stored region:', creds.region);
console.log('');

function sign(key, msg) { return createHmac('sha256', key).update(msg).digest(); }
function sha256hex(str) { return createHash('sha256').update(str).digest('hex'); }
function getSignatureKey(sk, ds, r, s) {
  return sign(sign(sign(sign('AWS4'+sk, ds), r), s), 'aws4_request');
}

// First test STS — most reliable auth test
async function testSTS() {
  const host = 'sts.amazonaws.com';
  const region = 'us-east-1';
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g,'').slice(0,15)+'Z';
  const dateStamp = amzDate.slice(0,8);
  const body = 'Action=GetCallerIdentity&Version=2011-06-15';
  const payloadHash = sha256hex(body);
  const canonicalHeaders = `host:${host}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-date';
  const canonicalRequest = ['POST','/','' ,canonicalHeaders,signedHeaders,payloadHash].join('\n');
  const credScope = `${dateStamp}/${region}/sts/aws4_request`;
  const sts2 = `AWS4-HMAC-SHA256\n${amzDate}\n${credScope}\n${sha256hex(canonicalRequest)}`;
  const sigKey = getSignatureKey(creds.secretAccessKey, dateStamp, region, 'sts');
  const sig = createHmac('sha256', sigKey).update(sts2).digest('hex');
  const auth = `AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${credScope}, SignedHeaders=${signedHeaders}, Signature=${sig}`;

  const res = await fetch(`https://${host}/`, {
    method: 'POST',
    headers: { 'Host': host, 'X-Amz-Date': amzDate, 'Authorization': auth, 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  });
  const text = await res.text();
  console.log(`\n=== STS GetCallerIdentity (HTTP ${res.status}) ===`);
  console.log(text.substring(0, 500));
  return res.status === 200;
}

// Test EC2
async function testEC2(region) {
  const host = `ec2.${region}.amazonaws.com`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g,'').slice(0,15)+'Z';
  const dateStamp = amzDate.slice(0,8);
  const body = 'Action=DescribeInstances&Version=2016-11-15';
  const payloadHash = sha256hex(body);
  const canonicalHeaders = `host:${host}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-date';
  const canonicalRequest = ['POST','/','' ,canonicalHeaders,signedHeaders,payloadHash].join('\n');
  const credScope = `${dateStamp}/${region}/ec2/aws4_request`;
  const sts2 = `AWS4-HMAC-SHA256\n${amzDate}\n${credScope}\n${sha256hex(canonicalRequest)}`;
  const sigKey = getSignatureKey(creds.secretAccessKey, dateStamp, region, 'ec2');
  const sig = createHmac('sha256', sigKey).update(sts2).digest('hex');
  const auth = `AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${credScope}, SignedHeaders=${signedHeaders}, Signature=${sig}`;

  const res = await fetch(`https://${host}/`, {
    method: 'POST',
    headers: { 'Host': host, 'X-Amz-Date': amzDate, 'Authorization': auth, 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  });
  const text = await res.text();
  console.log(`\n=== EC2 us-east-1 (HTTP ${res.status}) ===`);
  console.log(text.substring(0, 1000));
}

const stsOk = await testSTS();
if (stsOk) {
  console.log('\n✅ Credentials are VALID — testing EC2...');
  await testEC2('us-east-1');
} else {
  console.log('\n❌ Credentials INVALID — need new Access Key from client');
}
