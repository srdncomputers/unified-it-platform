import { json } from '@sveltejs/kit';
import { getConnector } from '$lib/memory.js';
import { createHmac, createHash } from 'crypto';

function sign(key, msg) { return createHmac('sha256', key).update(msg).digest(); }
function sha256hex(str) { return createHash('sha256').update(str).digest('hex'); }
function getSignatureKey(sk, ds, r, s) {
  return sign(sign(sign(sign('AWS4'+sk, ds), r), s), 'aws4_request');
}

function parseXML(xml) {
  const cleaned = xml.replace(/\s+xmlns(?::\w+)?="[^"]*"/g, '').replace(/\s+xsi:\w+="[^"]*"/g, '');
  const result  = {};
  const rx      = /<(\w+)(?:\s[^>]*)?>(([\s\S]*?))<\/\1>/g;
  let m;
  while ((m = rx.exec(cleaned)) !== null) {
    const tag   = m[1];
    const inner = m[2]?.trim() || '';
    const val   = /<\w/.test(inner) ? parseXML(inner) : inner;
    if (result[tag] !== undefined) {
      if (!Array.isArray(result[tag])) result[tag] = [result[tag]];
      result[tag].push(val);
    } else { result[tag] = val; }
  }
  return result;
}

function toArr(v) {
  if (v === undefined || v === null || v === '') return [];
  return Array.isArray(v) ? v : [v];
}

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
  if (!res.ok) throw new Error(`AWS ${service} ${res.status}: ${text.substring(0,200)}`);
  try { return JSON.parse(text); } catch {}
  return parseXML(text);
}

// ── Debug EC2 endpoint ────────────────────────────────
export async function GET({ url }) {
  try {
    const connector = await getConnector('aws');
    if (!connector) return json({ error: 'AWS not connected' });
    const creds = JSON.parse(connector.credentials);

    // Raw XML approach using regex — same as find-ec2.mjs which works
    const host      = `ec2.us-east-1.amazonaws.com`;
    const now       = new Date();
    const amzDate   = now.toISOString().replace(/[:-]|\.\d{3}/g, '').slice(0, 15) + 'Z';
    const dateStamp = amzDate.slice(0, 8);
    const body      = 'Action=DescribeInstances&Version=2016-11-15';
    const payloadHash      = sha256hex(body);
    const canonicalHeaders = `host:${host}\nx-amz-date:${amzDate}\n`;
    const signedHeaders    = 'host;x-amz-date';
    const canonicalRequest = ['POST', '/', '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
    const credScope        = `${dateStamp}/us-east-1/ec2/aws4_request`;
    const stringToSign     = `AWS4-HMAC-SHA256\n${amzDate}\n${credScope}\n${sha256hex(canonicalRequest)}`;
    const sigKey           = getSignatureKey(creds.secretAccessKey, dateStamp, 'us-east-1', 'ec2');
    const sig              = createHmac('sha256', sigKey).update(stringToSign).digest('hex');
    const auth             = `AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${credScope}, SignedHeaders=${signedHeaders}, Signature=${sig}`;

    const res  = await fetch(`https://${host}/`, {
      method: 'POST',
      headers: { 'Host': host, 'X-Amz-Date': amzDate, 'Authorization': auth, 'Content-Type': 'application/x-www-form-urlencoded' },
      body
    });
    const text = await res.text();

    // Count with raw regex
    const rawIds    = [...text.matchAll(/<instanceId>(i-[a-z0-9]+)<\/instanceId>/g)].map(m => m[1]);
    const rawStates = [...text.matchAll(/<name>(running|stopped|terminated|pending)<\/name>/g)].map(m => m[1]);

    // Parse with xmlns-fixed parser
    const parsed    = parseXML(text);
    const rsvns     = toArr(parsed?.DescribeInstancesResponse?.reservationSet?.item);
    const instances = [];
    for (const rsv of rsvns) {
      for (const i of toArr(rsv?.instancesSet?.item)) {
        const name = toArr(i?.tagSet?.item).find(t => t?.key === 'Name')?.value || i?.instanceId || '';
        instances.push({ instanceId: i?.instanceId, name, type: i?.instanceType, state: i?.instanceState?.name });
      }
    }

    return json({
      httpStatus:    res.status,
      rawRegexCount: rawIds.length,
      rawIds,
      rawStates,
      parsedCount:   instances.length,
      instances,
      // Show first 500 chars of reservationSet for debugging
      reservationSetPreview: text.substring(text.indexOf('<reservationSet'), text.indexOf('<reservationSet') + 500)
    });
  } catch(e) {
    return json({ error: e.message });
  }
}
