// Test the fixed XML parser against real EC2 response
// Run: node test-parser.mjs

import { createHmac, createHash } from 'crypto';
import { readFileSync } from 'fs';
import initSqlJs from 'sql.js';

const SQL  = await initSqlJs();
const db   = new SQL.Database(readFileSync('./data/platform.db'));
const stmt = db.prepare(`SELECT credentials FROM connectors WHERE platform='aws'`);
stmt.step();
const creds = JSON.parse(stmt.getAsObject().credentials);
stmt.free();

console.log('🔑 Key:', creds.accessKeyId);

function sign(key, msg) { return createHmac('sha256', key).update(msg).digest(); }
function sha256hex(str) { return createHash('sha256').update(str).digest('hex'); }
function getSignatureKey(sk, ds, r, s) {
  return sign(sign(sign(sign('AWS4'+sk, ds), r), s), 'aws4_request');
}

// ── Fixed XML parser (same as updated aws.js) ─────────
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
    } else {
      result[tag] = value;
    }
  }
  return result;
}

function toArray(val) {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

// ── Make real EC2 call ─────────────────────────────────
const region = 'us-east-1';
const host   = `ec2.${region}.amazonaws.com`;
const now    = new Date();
const amzDate   = now.toISOString().replace(/[:-]|\.\d{3}/g,'').slice(0,15)+'Z';
const dateStamp = amzDate.slice(0,8);
const body      = 'Action=DescribeInstances&Version=2016-11-15';
const payloadHash = sha256hex(body);
const canonicalHeaders = `host:${host}\nx-amz-date:${amzDate}\n`;
const signedHeaders    = 'host;x-amz-date';
const canonicalRequest = ['POST','/','' ,canonicalHeaders,signedHeaders,payloadHash].join('\n');
const credScope = `${dateStamp}/${region}/ec2/aws4_request`;
const sts2      = `AWS4-HMAC-SHA256\n${amzDate}\n${credScope}\n${sha256hex(canonicalRequest)}`;
const sigKey    = getSignatureKey(creds.secretAccessKey, dateStamp, region, 'ec2');
const sig       = createHmac('sha256', sigKey).update(sts2).digest('hex');
const auth      = `AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${credScope}, SignedHeaders=${signedHeaders}, Signature=${sig}`;

const res  = await fetch(`https://${host}/`, {
  method: 'POST',
  headers: { 'Host': host, 'X-Amz-Date': amzDate, 'Authorization': auth, 'Content-Type': 'application/x-www-form-urlencoded' },
  body
});

const text = await res.text();
console.log('\n📡 HTTP Status:', res.status);

// Parse with fixed parser
const data = parseXML(text);
const reservations = toArray(data?.DescribeInstancesResponse?.reservationSet?.item);
console.log('📦 Reservations found:', reservations.length);

const instances = [];
for (const r of reservations) {
  const instItems = toArray(r?.instancesSet?.item);
  for (const i of instItems) {
    const tagItems = toArray(i?.tagSet?.item);
    const nameTag  = tagItems.find(t => t?.key === 'Name');
    instances.push({
      id:    i?.instanceId,
      name:  nameTag?.value || i?.instanceId,
      type:  i?.instanceType,
      state: i?.instanceState?.name,
      az:    i?.placement?.availabilityZone,
    });
  }
}

console.log(`\n✅ EC2 Instances found: ${instances.length}`);
instances.forEach((i, n) => {
  console.log(`  ${n+1}. ${i.name} (${i.id}) — ${i.type} — ${i.state} — ${i.az}`);
});
