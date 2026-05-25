// Final EC2 debug — raw XML inspection
// Run: node test-ec2-raw.mjs

import { createHmac, createHash } from 'crypto';
import { readFileSync } from 'fs';
import initSqlJs from 'sql.js';

const SQL  = await initSqlJs();
const db   = new SQL.Database(readFileSync('./data/platform.db'));
const stmt = db.prepare(`SELECT credentials FROM connectors WHERE platform='aws'`);
stmt.step();
const creds = JSON.parse(stmt.getAsObject().credentials);
stmt.free();

function sign(key, msg) { return createHmac('sha256', key).update(msg).digest(); }
function sha256hex(str) { return createHash('sha256').update(str).digest('hex'); }
function getSignatureKey(sk, ds, r, s) {
  return sign(sign(sign(sign('AWS4'+sk, ds), r), s), 'aws4_request');
}

async function ec2Call(region) {
  const host = `ec2.${region}.amazonaws.com`;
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
  return await res.text();
}

// Get raw XML
const xml = await ec2Call('us-east-1');

// Count instances in raw XML
const instanceIds = [...xml.matchAll(/<instanceId>(i-[a-z0-9]+)<\/instanceId>/g)].map(m => m[1]);
const states      = [...xml.matchAll(/<name>(running|stopped|terminated|pending)<\/name>/g)].map(m => m[1]);
const types       = [...xml.matchAll(/<instanceType>([^<]+)<\/instanceType>/g)].map(m => m[1]);

console.log(`\n📦 Raw XML instance count: ${instanceIds.length}`);
instanceIds.forEach((id, i) => {
  console.log(`  ${i+1}. ${id} — ${types[i] || '?'} — ${states[i] || '?'}`);
});

// Show reservationSet section
const resStart = xml.indexOf('<reservationSet>');
const resEnd   = xml.indexOf('</reservationSet>') + 17;
if (resStart >= 0) {
  console.log('\n📄 reservationSet XML (first 500 chars):');
  console.log(xml.substring(resStart, Math.min(resStart+500, resEnd)));
} else {
  console.log('\n⚠️ No <reservationSet> found in response!');
  console.log('First 500 chars of response:');
  console.log(xml.substring(0, 500));
}
