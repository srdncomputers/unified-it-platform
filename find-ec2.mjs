// Scan ALL AWS regions for EC2 instances
// Run: node find-ec2.mjs

import { createHmac, createHash } from 'crypto';
import { readFileSync } from 'fs';
import initSqlJs from 'sql.js';

const SQL  = await initSqlJs();
const db   = new SQL.Database(readFileSync('./data/platform.db'));
const stmt = db.prepare(`SELECT credentials FROM connectors WHERE platform='aws'`);
stmt.step();
const creds = JSON.parse(stmt.getAsObject().credentials);
stmt.free();

console.log('🔑 Key:', creds.accessKeyId, '| Region:', creds.region);

function sign(key, msg) { return createHmac('sha256', key).update(msg).digest(); }
function sha256hex(str) { return createHash('sha256').update(str).digest('hex'); }
function getSignatureKey(sk, ds, r, s) {
  return sign(sign(sign(sign('AWS4'+sk, ds), r), s), 'aws4_request');
}

async function ec2Call(region) {
  const host      = `ec2.${region}.amazonaws.com`;
  const now       = new Date();
  const amzDate   = now.toISOString().replace(/[:-]|\.\d{3}/g,'').slice(0,15)+'Z';
  const dateStamp = amzDate.slice(0,8);
  const body      = 'Action=DescribeInstances&Version=2016-11-15';
  const payloadHash      = sha256hex(body);
  const canonicalHeaders = `host:${host}\nx-amz-date:${amzDate}\n`;
  const signedHeaders    = 'host;x-amz-date';
  const canonicalRequest = ['POST','/','' ,canonicalHeaders,signedHeaders,payloadHash].join('\n');
  const credScope = `${dateStamp}/${region}/ec2/aws4_request`;
  const sts       = `AWS4-HMAC-SHA256\n${amzDate}\n${credScope}\n${sha256hex(canonicalRequest)}`;
  const sigKey    = getSignatureKey(creds.secretAccessKey, dateStamp, region, 'ec2');
  const sig       = createHmac('sha256', sigKey).update(sts).digest('hex');
  const auth      = `AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${credScope}, SignedHeaders=${signedHeaders}, Signature=${sig}`;
  const res = await fetch(`https://${host}/`, {
    method:'POST',
    headers:{'Host':host,'X-Amz-Date':amzDate,'Authorization':auth,'Content-Type':'application/x-www-form-urlencoded'},
    body
  });
  const text = await res.text();
  // Count instances using raw regex — bypasses all parsing
  const ids = [...text.matchAll(/<instanceId>(i-[a-z0-9]+)<\/instanceId>/g)].map(m=>m[1]);
  return { status: res.status, count: ids.length, ids };
}

// ALL standard AWS regions
const ALL_REGIONS = [
  'us-east-1','us-east-2','us-west-1','us-west-2',
  'ap-south-1','ap-south-2','ap-southeast-1','ap-southeast-2',
  'ap-northeast-1','ap-northeast-2','ap-northeast-3',
  'eu-west-1','eu-west-2','eu-west-3','eu-central-1',
  'eu-north-1','eu-south-1',
  'ca-central-1','sa-east-1',
  'me-south-1','af-south-1'
];

console.log(`\nScanning ${ALL_REGIONS.length} regions...\n`);

let totalFound = 0;
for (const region of ALL_REGIONS) {
  try {
    const { status, count, ids } = await ec2Call(region);
    if (count > 0) {
      console.log(`✅ ${region}: ${count} instance(s) — ${ids.join(', ')}`);
      totalFound += count;
    } else if (status !== 200) {
      console.log(`⚠️  ${region}: HTTP ${status}`);
    } else {
      process.stdout.write('.');
    }
  } catch(e) {
    process.stdout.write('x');
  }
}

console.log(`\n\n📊 Total EC2 instances found: ${totalFound}`);
if (totalFound === 0) {
  console.log('\n💡 Possible reasons for 0 instances:');
  console.log('   1. Instances may be STOPPED or TERMINATED (not running)');
  console.log('   2. Instances are in a different AWS account');
  console.log('   3. IAM user lacks ec2:DescribeInstances permission');
}
