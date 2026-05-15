import { json } from '@sveltejs/kit';
import { getConnector, upsertInfra, saveAssessment, saveAction } from '$lib/memory.js';
import { scanSubscription } from '$lib/connectors/azure.js';
import {
  listEC2Instances, listS3Buckets, listVPCs, listRDSInstances,
  listLambdaFunctions, listEKSClusters, listCloudWatchAlarms, listIAMUsers,
  awsRequest
} from '$lib/connectors/aws.js';
import {
  listGCEInstances, listGKEClusters, listGCSBuckets, listCloudSQL,
  listCloudRunServices, listCloudFunctions, listBigQueryDatasets,
  listServiceAccounts, listVPCNetworks, getProjectInfo
} from '$lib/connectors/gcp.js';

// ── Scan ALL enabled AWS regions for EC2 ─────────────
async function scanAllRegionsEC2(creds) {
  const instances = [];
  try {
    // Get list of all enabled regions dynamically
    const body = new URLSearchParams({
      Action: 'DescribeRegions',
      Version: '2016-11-15',
      'Filter.1.Name': 'opt-in-status',
      'Filter.1.Value.1': 'opt-in-not-required',
      'Filter.1.Value.2': 'opted-in'
    }).toString();

    let regions = [];
    try {
      const data = await awsRequest(creds, 'ec2', 'us-east-1', 'POST', '/', {}, body);
      const regionSet = data?.DescribeRegionsResponse?.regionInfo?.item || [];
      const list = Array.isArray(regionSet) ? regionSet : [regionSet];
      regions = list.map(r => r?.regionName).filter(Boolean);
    } catch {
      // Fallback to common regions if DescribeRegions fails
      regions = [
        'us-east-1', 'us-east-2', 'us-west-1', 'us-west-2',
        'ap-south-1', 'ap-southeast-1', 'ap-southeast-2',
        'ap-northeast-1', 'eu-west-1', 'eu-central-1', 'ca-central-1'
      ];
    }

    // Stored region first for speed
    const storedRegion = creds.region || 'us-east-1';
    const orderedRegions = [storedRegion, ...regions.filter(r => r !== storedRegion)];

    for (const region of orderedRegions) {
      try {
        const ec2Body = new URLSearchParams({
          Action: 'DescribeInstances',
          Version: '2016-11-15'
        }).toString();
        const data = await awsRequest(creds, 'ec2', region, 'POST', '/', {}, ec2Body);
        const reservations = data?.DescribeInstancesResponse?.reservationSet?.item || [];
        const items = Array.isArray(reservations) ? reservations : reservations ? [reservations] : [];

        for (const r of items) {
          const inst = r?.instancesSet?.item;
          const instList = Array.isArray(inst) ? inst : inst ? [inst] : [];
          for (const i of instList) {
            const tags    = i?.tagSet?.item || [];
            const tagList = Array.isArray(tags) ? tags : [tags];
            const nameTag = tagList.find(t => t?.key === 'Name');
            instances.push({
              instanceId:   i?.instanceId || '',
              name:         nameTag?.value || i?.instanceId || '',
              instanceType: i?.instanceType || '',
              state:        i?.instanceState?.name || '',
              status:       i?.instanceState?.name || '',
              publicIp:     i?.ipAddress || '',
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

    // Deduplicate
    const seen = new Set();
    return instances.filter(i => {
      if (!i.instanceId || seen.has(i.instanceId)) return false;
      seen.add(i.instanceId); return true;
    });
  } catch(e) {
    console.error('All-region EC2 scan error:', e.message);
    return [];
  }
}

export async function POST({ request }) {
  try {
    const { platform, subscriptionId } = await request.json();

    // ══════════════════════════════════════════════════
    //  AZURE
    // ══════════════════════════════════════════════════
    if (platform === 'azure') {
      const connector = await getConnector('azure');
      if (!connector) return json({ error: 'Azure not connected' }, { status: 400 });
      const creds = JSON.parse(connector.credentials);
      const SUB   = subscriptionId || creds.subscriptionId;

      const scan = await scanSubscription(creds, SUB);
      const findings = [];
      let score = 100;

      for (const vm of scan.vms) {
        await upsertInfra('azure', 'VM', vm.name, vm.rg, vm.location, vm.size, vm.status, { osType: vm.osType });
        if (vm.status?.toLowerCase() !== 'running') { findings.push(`⚠️ VM ${vm.name} is ${vm.status}`); score -= 5; }
      }
      for (const rg of scan.resourceGroups) {
        await upsertInfra('azure', 'ResourceGroup', rg.name, rg.name, rg.location, '', rg.state, {});
      }
      for (const v of scan.vaults) {
        await upsertInfra('azure', 'BackupVault', v.name, v.rg, v.location, '', 'Active', {});
      }
      for (const s of scan.storage) {
        await upsertInfra('azure', 'Storage', s.name, '', s.location, s.sku, 'Active', { kind: s.kind });
      }

      if (findings.length === 0) findings.push('✅ All resources healthy');
      const finalScore = Math.max(score, 0);
      const summary = `${scan.vms.length} VMs · ${scan.resourceGroups.length} Resource Groups · ${scan.vaults.length} Backup Vaults · ${scan.storage.length} Storage Accounts · Score: ${finalScore}/100`;
      await saveAssessment('azure', summary, findings, finalScore);
      await saveAction('azure', 'assessment', `Full Azure scan — Score: ${finalScore}/100`);

      return json({
        success: true, summary, findings, score: finalScore,
        stats: { vms: scan.vms.length, rgs: scan.resourceGroups.length, vaults: scan.vaults.length, storage: scan.storage.length }
      });
    }

    // ══════════════════════════════════════════════════
    //  AWS — full multi-region scan
    // ══════════════════════════════════════════════════
    if (platform === 'aws') {
      const connector = await getConnector('aws');
      if (!connector) return json({ error: 'AWS not connected' }, { status: 400 });
      const creds = JSON.parse(connector.credentials);

      const findings = [];
      let score = 100;

      // Run all scans in parallel — EC2 uses full region scan
      const [ec2Instances, s3Res, rdsRes, lambdaRes, eksRes, alarmsRes, iamRes] = await Promise.allSettled([
        scanAllRegionsEC2(creds),           // ← scans ALL regions
        listS3Buckets(creds),
        listRDSInstances(creds),
        listLambdaFunctions(creds),
        listEKSClusters(creds),
        listCloudWatchAlarms(creds),
        listIAMUsers(creds),
      ]);

      const get = r => r.status === 'fulfilled' ? r.value : {};

      const instances  = ec2Instances.status === 'fulfilled' ? ec2Instances.value : [];
      const buckets    = get(s3Res).buckets       || [];
      const dbList     = get(rdsRes).instances    || [];
      const fnList     = get(lambdaRes).functions || [];
      const eksList    = get(eksRes).clusters     || [];
      const alarmList  = get(alarmsRes).alarms    || [];
      const iamUsers   = get(iamRes).users        || [];

      for (const inst of instances) {
        await upsertInfra('aws', 'EC2', inst.name || inst.instanceId, '', inst.az, inst.instanceType, inst.state, {
          instanceId: inst.instanceId, region: inst.region
        });
        if (inst.state !== 'running') { findings.push(`⚠️ EC2 ${inst.name || inst.instanceId} is ${inst.state}`); score -= 5; }
      }
      for (const b of buckets) {
        await upsertInfra('aws', 'S3Bucket', b.name, '', 'global', '', 'Active', {});
      }
      for (const db of dbList) {
        await upsertInfra('aws', 'RDS', db.id, '', db.az, db.class, db.status, { engine: db.engine });
        if (db.status !== 'available') { findings.push(`⚠️ RDS ${db.id} is ${db.status}`); score -= 5; }
      }
      for (const fn of fnList) {
        await upsertInfra('aws', 'Lambda', fn.name, '', '', fn.runtime, fn.state || 'Active', {});
      }
      for (const cluster of eksList) {
        await upsertInfra('aws', 'EKS', cluster.name, '', cluster.region, '', 'Active', {});
      }

      const alarmingCount = alarmList.filter(a => a.state === 'ALARM').length;
      if (alarmingCount > 0) { findings.push(`🔴 ${alarmingCount} CloudWatch alarm(s) in ALARM state`); score -= alarmingCount * 3; }
      if (findings.length === 0) findings.push('✅ All AWS resources healthy');

      const finalScore = Math.max(score, 0);
      const summary = `${instances.length} EC2 · ${buckets.length} S3 · ${dbList.length} RDS · ${fnList.length} Lambda · ${eksList.length} EKS · ${alarmingCount} Alarms firing · Score: ${finalScore}/100`;
      await saveAssessment('aws', summary, findings, finalScore);
      await saveAction('aws', 'assessment', `Full AWS scan — Score: ${finalScore}/100`);

      return json({
        success: true, summary, findings, score: finalScore,
        stats: {
          ec2: instances.length, s3: buckets.length, rds: dbList.length,
          lambda: fnList.length, eks: eksList.length,
          alarms: alarmList.length, iam: iamUsers.length
        }
      });
    }

    // ══════════════════════════════════════════════════
    //  GCP
    // ══════════════════════════════════════════════════
    if (platform === 'gcp') {
      const connector = await getConnector('gcp');
      if (!connector) return json({ error: 'GCP not connected' }, { status: 400 });
      const creds = JSON.parse(connector.credentials);

      const findings = [];
      let score = 100;

      const [projRes, gceRes, gkeRes, gcsRes, sqlRes, runRes, fnRes, bqRes, saRes, vpcRes] = await Promise.allSettled([
        getProjectInfo(creds), listGCEInstances(creds), listGKEClusters(creds),
        listGCSBuckets(creds), listCloudSQL(creds), listCloudRunServices(creds),
        listCloudFunctions(creds), listBigQueryDatasets(creds),
        listServiceAccounts(creds), listVPCNetworks(creds),
      ]);

      const get = r => r.status === 'fulfilled' ? r.value : {};

      const projectInfo  = get(projRes);
      const instances    = get(gceRes).instances  || [];
      const clusters     = get(gkeRes).clusters   || [];
      const buckets      = get(gcsRes).buckets    || [];
      const sqlList      = get(sqlRes).instances  || [];
      const runServices  = get(runRes).services   || [];
      const functions    = get(fnRes).functions   || [];
      const datasets     = get(bqRes).datasets    || [];
      const serviceAccts = get(saRes).accounts    || [];

      for (const inst of instances) {
        await upsertInfra('gcp', 'ComputeEngine', inst.name, '', inst.zone, inst.machineType, inst.status, {});
        if (inst.status !== 'RUNNING') { findings.push(`⚠️ GCE ${inst.name} is ${inst.status}`); score -= 5; }
      }
      for (const c of clusters) {
        await upsertInfra('gcp', 'GKE', c.name, '', c.location, '', c.status, { nodeCount: c.nodeCount });
        if (c.status !== 'RUNNING') { findings.push(`⚠️ GKE ${c.name} is ${c.status}`); score -= 5; }
      }
      for (const b of buckets) {
        await upsertInfra('gcp', 'CloudStorage', b.name, '', b.location, b.storageClass, 'Active', {});
      }
      for (const db of sqlList) {
        await upsertInfra('gcp', 'CloudSQL', db.name, '', db.region, db.tier, db.state, { engine: db.databaseVersion });
        if (db.state !== 'RUNNABLE') { findings.push(`⚠️ Cloud SQL ${db.name} is ${db.state}`); score -= 5; }
      }
      for (const svc of runServices) {
        await upsertInfra('gcp', 'CloudRun', svc.name, '', svc.region, '', svc.conditions || 'Active', {});
      }
      for (const fn of functions) {
        await upsertInfra('gcp', 'CloudFunction', fn.name, '', fn.region, fn.runtime, fn.state, {});
      }

      if (findings.length === 0) findings.push('✅ All GCP resources healthy');
      const finalScore = Math.max(score, 0);
      const projectId  = projectInfo?.projectId || 'Unknown';
      const summary = `Project: ${projectId} · ${instances.length} Compute · ${clusters.length} GKE · ${buckets.length} Storage · ${sqlList.length} SQL · ${runServices.length} Cloud Run · ${functions.length} Functions · Score: ${finalScore}/100`;
      await saveAssessment('gcp', summary, findings, finalScore);
      await saveAction('gcp', 'assessment', `Full GCP scan — Score: ${finalScore}/100`);

      return json({
        success: true, summary, findings, score: finalScore,
        stats: {
          compute: instances.length, gke: clusters.length, storage: buckets.length,
          sql: sqlList.length, run: runServices.length, functions: functions.length,
          bigquery: datasets.length, serviceAccounts: serviceAccts.length
        }
      });
    }

    return json({ error: `Platform "${platform}" not supported` }, { status: 400 });

  } catch(e) {
    console.error('Assessment error:', e.message);
    return json({ error: e.message }, { status: 500 });
  }
}
