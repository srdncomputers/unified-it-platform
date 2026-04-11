// Google Cloud Platform Connector
// Uses service account JWT for authentication + GCP REST APIs

import { createSign } from 'crypto';

// ── JWT Auth for Service Account ─────────────────────
let gcpToken = null;
let gcpTokenExpiry = 0;

export async function getGCPToken(creds) {
  if (gcpToken && Date.now() < gcpTokenExpiry) return gcpToken;

  const sa = typeof creds.serviceAccount === 'string'
    ? JSON.parse(creds.serviceAccount)
    : creds.serviceAccount;

  const now   = Math.floor(Date.now() / 1000);
  const claim = {
    iss:   sa.client_email,
    scope: 'https://www.googleapis.com/auth/cloud-platform',
    aud:   'https://oauth2.googleapis.com/token',
    exp:   now + 3600,
    iat:   now
  };

  const header  = Buffer.from(JSON.stringify({ alg:'RS256', typ:'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify(claim)).toString('base64url');
  const toSign  = `${header}.${payload}`;

  const sign = createSign('RSA-SHA256');
  sign.update(toSign);
  const sig = sign.sign(sa.private_key, 'base64url');
  const jwt = `${toSign}.${sig}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method:'POST',
    headers:{'Content-Type':'application/x-www-form-urlencoded'},
    body: new URLSearchParams({ grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion:jwt })
  });
  const data = await res.json();
  if (!data.access_token) throw new Error(data.error_description || 'GCP auth failed');
  gcpToken = data.access_token;
  gcpTokenExpiry = Date.now() + (data.expires_in - 60) * 1000;
  return gcpToken;
}

async function gcpGet(creds, url) {
  const token = await getGCPToken(creds);
  const res = await fetch(url, { headers:{ Authorization:`Bearer ${token}` } });
  if (!res.ok) throw new Error(`GCP ${res.status}: ${url}`);
  return res.json();
}

async function gcpPost(creds, url, body) {
  const token = await getGCPToken(creds);
  const res = await fetch(url, {
    method:'POST',
    headers:{ Authorization:`Bearer ${token}`, 'Content-Type':'application/json' },
    body: JSON.stringify(body)
  });
  return { status:res.status, ok:res.ok, data: await res.json().catch(()=>({})) };
}

function getProject(creds) {
  if (creds.projectId) return creds.projectId;
  const sa = typeof creds.serviceAccount === 'string' ? JSON.parse(creds.serviceAccount) : creds.serviceAccount;
  return sa?.project_id || '';
}

// ── Test connection ───────────────────────────────────
export async function testGCPConnection(creds) {
  try {
    const project = getProject(creds);
    const token = await getGCPToken(creds);
    const res = await fetch(`https://cloudresourcemanager.googleapis.com/v1/projects/${project}`, {
      headers:{ Authorization:`Bearer ${token}` }
    });
    const data = await res.json();
    if (data.error) return { success:false, error:data.error.message };
    return {
      success:     true,
      projectId:   data.projectId,
      projectName: data.name,
      projectNumber: data.projectNumber,
      state:       data.lifecycleState
    };
  } catch(e) {
    return { success:false, error:e.message };
  }
}

// ── Compute Instances ─────────────────────────────────
export async function listGCEInstances(creds) {
  try {
    const project = getProject(creds);
    const data = await gcpGet(creds, `https://compute.googleapis.com/compute/v1/projects/${project}/aggregated/instances`);
    const instances = [];
    for (const [zone, zoneData] of Object.entries(data.items || {})) {
      for (const inst of zoneData.instances || []) {
        instances.push({
          name:        inst.name,
          machineType: inst.machineType?.split('/').pop() || '',
          status:      inst.status,
          zone:        zone.split('/').pop(),
          externalIp:  inst.networkInterfaces?.[0]?.accessConfigs?.[0]?.natIP || '',
          internalIp:  inst.networkInterfaces?.[0]?.networkIP || '',
          createdAt:   inst.creationTimestamp,
        });
      }
    }
    return { instances, total:instances.length };
  } catch(e) { return { error:e.message, instances:[] }; }
}

// ── GKE Clusters ──────────────────────────────────────
export async function listGKEClusters(creds) {
  try {
    const project = getProject(creds);
    const data = await gcpGet(creds, `https://container.googleapis.com/v1/projects/${project}/locations/-/clusters`);
    const clusters = (data.clusters || []).map(c => ({
      name:          c.name,
      location:      c.location,
      status:        c.status,
      nodeCount:     c.currentNodeCount || 0,
      k8sVersion:    c.currentMasterVersion,
      autopilot:     c.autopilot?.enabled ? 'Yes' : 'No',
      createTime:    c.createTime,
    }));
    return { clusters, total:clusters.length };
  } catch(e) { return { error:e.message, clusters:[] }; }
}

// ── Cloud Storage Buckets ─────────────────────────────
export async function listGCSBuckets(creds) {
  try {
    const project = getProject(creds);
    const data = await gcpGet(creds, `https://storage.googleapis.com/storage/v1/b?project=${project}`);
    const buckets = (data.items || []).map(b => ({
      name:        b.name,
      location:    b.location,
      storageClass:b.storageClass,
      created:     b.timeCreated,
    }));
    return { buckets, total:buckets.length };
  } catch(e) { return { error:e.message, buckets:[] }; }
}

// ── Cloud SQL ─────────────────────────────────────────
export async function listCloudSQL(creds) {
  try {
    const project = getProject(creds);
    const data = await gcpGet(creds, `https://sqladmin.googleapis.com/sql/v1beta4/projects/${project}/instances`);
    const instances = (data.items || []).map(i => ({
      name:         i.name,
      databaseVersion: i.databaseVersion,
      state:        i.state,
      tier:         i.settings?.tier,
      region:       i.region,
      ipAddress:    i.ipAddresses?.[0]?.ipAddress || '',
      storageGB:    i.settings?.dataDiskSizeGb,
    }));
    return { instances, total:instances.length };
  } catch(e) { return { error:e.message, instances:[] }; }
}

// ── VPC Networks ──────────────────────────────────────
export async function listVPCNetworks(creds) {
  try {
    const project = getProject(creds);
    const data = await gcpGet(creds, `https://compute.googleapis.com/compute/v1/projects/${project}/global/networks`);
    const networks = (data.items || []).map(n => ({
      name:        n.name,
      autoCreateSubnets: n.autoCreateSubnetworks,
      subnetCount: n.subnetworks?.length || 0,
      routingMode: n.routingConfig?.routingMode,
      created:     n.creationTimestamp,
    }));
    return { networks, total:networks.length };
  } catch(e) { return { error:e.message, networks:[] }; }
}

// ── Cloud Functions ───────────────────────────────────
export async function listCloudFunctions(creds) {
  try {
    const project = getProject(creds);
    const data = await gcpGet(creds, `https://cloudfunctions.googleapis.com/v2/projects/${project}/locations/-/functions`);
    const functions = (data.functions || []).map(f => ({
      name:        f.name?.split('/').pop(),
      state:       f.state,
      runtime:     f.buildConfig?.runtime,
      trigger:     f.eventTrigger?.eventType || 'HTTP',
      region:      f.name?.split('/')[3] || '',
      updateTime:  f.updateTime,
    }));
    return { functions, total:functions.length };
  } catch(e) { return { error:e.message, functions:[] }; }
}

// ── Cloud Run Services ────────────────────────────────
export async function listCloudRunServices(creds) {
  try {
    const project = getProject(creds);
    const data = await gcpGet(creds, `https://run.googleapis.com/v2/projects/${project}/locations/-/services`);
    const services = (data.services || []).map(s => ({
      name:      s.name?.split('/').pop(),
      region:    s.name?.split('/')[3] || '',
      url:       s.urls?.[0] || '',
      creator:   s.creator,
      created:   s.createTime,
      conditions: s.conditions?.find(c=>c.type==='Ready')?.state || 'Unknown'
    }));
    return { services, total:services.length };
  } catch(e) { return { error:e.message, services:[] }; }
}

// ── BigQuery Datasets ─────────────────────────────────
export async function listBigQueryDatasets(creds) {
  try {
    const project = getProject(creds);
    const data = await gcpGet(creds, `https://bigquery.googleapis.com/bigquery/v2/projects/${project}/datasets`);
    const datasets = (data.datasets || []).map(d => ({
      id:       d.datasetReference?.datasetId,
      location: d.location,
    }));
    return { datasets, total:datasets.length };
  } catch(e) { return { error:e.message, datasets:[] }; }
}

// ── Pub/Sub Topics ────────────────────────────────────
export async function listPubSubTopics(creds) {
  try {
    const project = getProject(creds);
    const data = await gcpGet(creds, `https://pubsub.googleapis.com/v1/projects/${project}/topics`);
    const topics = (data.topics || []).map(t => ({
      name:      t.name?.split('/').pop(),
      fullName:  t.name,
      kmsKey:    t.kmsKeyName ? 'Yes' : 'No',
    }));
    return { topics, total:topics.length };
  } catch(e) { return { error:e.message, topics:[] }; }
}

// ── Firestore ─────────────────────────────────────────
export async function listFirestoreDatabases(creds) {
  try {
    const project = getProject(creds);
    const data = await gcpGet(creds, `https://firestore.googleapis.com/v1/projects/${project}/databases`);
    const databases = (data.databases || []).map(d => ({
      name:     d.name?.split('/').pop(),
      type:     d.type,
      location: d.locationId,
      state:    d.state,
    }));
    return { databases, total:databases.length };
  } catch(e) { return { error:e.message, databases:[] }; }
}

// ── IAM Service Accounts ──────────────────────────────
export async function listServiceAccounts(creds) {
  try {
    const project = getProject(creds);
    const data = await gcpGet(creds, `https://iam.googleapis.com/v1/projects/${project}/serviceAccounts`);
    const accounts = (data.accounts || []).map(a => ({
      name:        a.name?.split('/').pop(),
      email:       a.email,
      displayName: a.displayName,
      disabled:    a.disabled || false,
    }));
    return { accounts, total:accounts.length };
  } catch(e) { return { error:e.message, accounts:[] }; }
}

// ── Load Balancers ────────────────────────────────────
export async function listLoadBalancers(creds) {
  try {
    const project = getProject(creds);
    const data = await gcpGet(creds, `https://compute.googleapis.com/compute/v1/projects/${project}/global/forwardingRules`);
    const lbs = (data.items || []).map(lb => ({
      name:       lb.name,
      ipAddress:  lb.IPAddress,
      protocol:   lb.IPProtocol,
      portRange:  lb.portRange,
      created:    lb.creationTimestamp,
    }));
    return { loadBalancers:lbs, total:lbs.length };
  } catch(e) { return { error:e.message, loadBalancers:[] }; }
}

// ── Billing / Cost ────────────────────────────────────
export async function getBillingInfo(creds) {
  try {
    const project = getProject(creds);
    const data = await gcpGet(creds, `https://cloudbilling.googleapis.com/v1/projects/${project}/billingInfo`);
    return {
      billingAccountName: data.billingAccountName,
      billingEnabled:     data.billingEnabled,
      projectId:          data.projectId,
      note:               'For detailed cost breakdown, use Cloud Billing API or Billing Console'
    };
  } catch(e) { return { error:e.message }; }
}

// ── Project Info ──────────────────────────────────────
export async function getProjectInfo(creds) {
  try {
    const project = getProject(creds);
    const data = await gcpGet(creds, `https://cloudresourcemanager.googleapis.com/v1/projects/${project}`);
    return {
      projectId:     data.projectId,
      name:          data.name,
      projectNumber: data.projectNumber,
      state:         data.lifecycleState,
      created:       data.createTime,
      labels:        data.labels || {}
    };
  } catch(e) { return { error:e.message }; }
}
