import { json } from '@sveltejs/kit';
import { getConnector, upsertInfra, saveAssessment, saveAction } from '$lib/memory.js';
import { scanSubscription } from '$lib/connectors/azure.js';
import { listGCEInstances, listGKEClusters, listGCSBuckets, listCloudSQL, listCloudRunServices, listCloudFunctions, listBigQueryDatasets, listServiceAccounts, getProjectInfo } from '$lib/connectors/gcp.js';
import { createHmac, createHash } from 'crypto';

// ── AWS raw XML helpers (same approach as chat-aws) ───
function sign(key, msg) { return createHmac('sha256', key).update(msg).digest(); }
function sha256hex(str) { return createHash('sha256').update(str).digest('hex'); }
function getSignatureKey(sk, ds, r, s) { return sign(sign(sign(sign('AWS4'+sk, ds), r), s), 'aws4_request'); }

function xmlVal(xml, tag) {
  const m = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`));
  return m ? m[1].trim() : '';
}
function xmlAll(xml, tag) {
  const results = []; const rx = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'g'); let m;
  while ((m = rx.exec(xml)) !== null) results.push(m[1].trim());
  return results;
}

async function awsRaw(creds, service, region, method, path, body = '') {
  const r    = region || creds.region || 'us-east-1';
  const host = (service==='iam'||service==='sts') ? `${service}.amazonaws.com` : `${service}.${r}.amazonaws.com`;
  const now=new Date(); const amzDate=now.toISOString().replace(/[:-]|\.\d{3}/g,'').slice(0,15)+'Z'; const dateStamp=amzDate.slice(0,8);
  const payloadHash=sha256hex(body); const canonicalHeaders=`host:${host}\nx-amz-date:${amzDate}\n`; const signedHeaders='host;x-amz-date';
  const canonicalRequest=[method,path,'',canonicalHeaders,signedHeaders,payloadHash].join('\n');
  const credScope=`${dateStamp}/${r}/${service}/aws4_request`;
  const stringToSign=`AWS4-HMAC-SHA256\n${amzDate}\n${credScope}\n${sha256hex(canonicalRequest)}`;
  const sigKey=getSignatureKey(creds.secretAccessKey,dateStamp,r,service);
  const sig=createHmac('sha256',sigKey).update(stringToSign).digest('hex');
  const auth=`AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${credScope}, SignedHeaders=${signedHeaders}, Signature=${sig}`;
  const res=await fetch(`https://${host}${path}`,{method,headers:{'Host':host,'X-Amz-Date':amzDate,'Authorization':auth,'Content-Type':body?'application/x-www-form-urlencoded':'application/json'},body:body||undefined});
  const text=await res.text(); if(!res.ok)throw new Error(`AWS ${service} ${res.status}: ${text.substring(0,200)}`);
  return text;
}

async function scanEC2AllRegions(creds) {
  const regions=[...new Set([creds.region||'us-east-1','us-east-1','us-east-2','us-west-1','us-west-2','ap-south-1','eu-west-1'])];
  const instances=[];
  for (const region of regions) {
    try {
      const xml=await awsRaw(creds,'ec2',region,'POST','/','Action=DescribeInstances&Version=2016-11-15');
      const instSetBlocks=xmlAll(xml,'instancesSet');
      for (const block of instSetBlocks) {
        for (const item of xmlAll(block,'item')) {
          const instanceId=xmlVal(item,'instanceId'); if(!instanceId.startsWith('i-'))continue;
          const stateName=xmlVal(xmlVal(item,'instanceState'),'name');
          const tagSet=xmlVal(item,'tagSet'); let name=instanceId;
          if(tagSet){for(const t of xmlAll(tagSet,'item')){if(xmlVal(t,'key')==='Name'){name=xmlVal(t,'value');break;}}}
          instances.push({instanceId,name,instanceType:xmlVal(item,'instanceType'),state:stateName,status:stateName,privateIp:xmlVal(item,'privateIpAddress'),publicIp:xmlVal(item,'ipAddress'),az:xmlVal(xmlVal(item,'placement'),'availabilityZone'),region,launchTime:xmlVal(item,'launchTime')});
        }
      }
    } catch {}
  }
  const seen=new Set();
  return instances.filter(i=>{if(!i.instanceId||seen.has(i.instanceId))return false;seen.add(i.instanceId);return true;});
}

async function scanS3(creds) {
  try {
    const now=new Date();const amzDate=now.toISOString().replace(/[:-]|\.\d{3}/g,'').slice(0,15)+'Z';const dateStamp=amzDate.slice(0,8);
    const host='s3.amazonaws.com';const payloadHash=sha256hex('');const canonicalHeaders=`host:${host}\nx-amz-date:${amzDate}\n`;const signedHeaders='host;x-amz-date';
    const canonicalRequest=['GET','/','' ,canonicalHeaders,signedHeaders,payloadHash].join('\n');const credScope=`${dateStamp}/us-east-1/s3/aws4_request`;
    const stringToSign=`AWS4-HMAC-SHA256\n${amzDate}\n${credScope}\n${sha256hex(canonicalRequest)}`;
    const sigKey=getSignatureKey(creds.secretAccessKey,dateStamp,'us-east-1','s3');const sig=createHmac('sha256',sigKey).update(stringToSign).digest('hex');
    const auth=`AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${credScope}, SignedHeaders=${signedHeaders}, Signature=${sig}`;
    const res=await fetch(`https://${host}/`,{headers:{'Host':host,'X-Amz-Date':amzDate,'Authorization':auth}});
    const xml=await res.text();
    return [...xml.matchAll(/<Name>([^<]+)<\/Name>/g)].map(m=>m[1]);
  } catch { return []; }
}

async function scanRDS(creds) {
  const regions=[...new Set([creds.region||'us-east-1','us-east-1'])];const all=[];
  for(const r of regions){try{const xml=await awsRaw(creds,'rds',r,'POST','/','Action=DescribeDBInstances&Version=2014-10-31');const ids=[...xml.matchAll(/<DBInstanceIdentifier>([^<]+)<\/DBInstanceIdentifier>/g)].map(m=>m[1]);const engines=[...xml.matchAll(/<Engine>([^<]+)<\/Engine>/g)].map(m=>m[1]);const statuses=[...xml.matchAll(/<DBInstanceStatus>([^<]+)<\/DBInstanceStatus>/g)].map(m=>m[1]);const classes=[...xml.matchAll(/<DBInstanceClass>([^<]+)<\/DBInstanceClass>/g)].map(m=>m[1]);const azs=[...xml.matchAll(/<AvailabilityZone>([^<]+)<\/AvailabilityZone>/g)].map(m=>m[1]);ids.forEach((id,i)=>all.push({id,engine:engines[i]||'',class:classes[i]||'',status:statuses[i]||'',az:azs[i]||'',region:r}));}catch{}}
  return all;
}

async function scanLambda(creds) {
  const regions=[...new Set([creds.region||'us-east-1','us-east-1'])];const all=[];
  for(const r of regions){try{const text=await awsRaw(creds,'lambda',r,'GET','/2015-03-31/functions');const data=JSON.parse(text);for(const f of(data?.Functions||[]))all.push({name:f.FunctionName,runtime:f.Runtime,memory:f.MemorySize+' MB',state:f.State||'Active',region:r});}catch{}}
  return all;
}

async function scanEKS(creds) {
  const regions=[...new Set([creds.region||'us-east-1','us-east-1'])];const all=[];
  for(const r of regions){try{const text=await awsRaw(creds,'eks',r,'GET','/clusters');const data=JSON.parse(text);for(const name of(data?.clusters||[]))all.push({name,region:r});}catch{}}
  return all;
}

async function scanAlarms(creds) {
  const regions=[...new Set([creds.region||'us-east-1','us-east-1'])];const all=[];
  for(const r of regions){try{const xml=await awsRaw(creds,'monitoring',r,'POST','/','Action=DescribeAlarms&Version=2010-08-01');const names=[...xml.matchAll(/<AlarmName>([^<]+)<\/AlarmName>/g)].map(m=>m[1]);const states=[...xml.matchAll(/<StateValue>([^<]+)<\/StateValue>/g)].map(m=>m[1]);names.forEach((n,i)=>all.push({name:n,state:states[i]||'',region:r}));}catch{}}
  return all;
}

export async function POST({ request }) {
  try {
    const { platform, subscriptionId } = await request.json();

    // ══ AZURE ══════════════════════════════════════════
    if (platform === 'azure') {
      const connector = await getConnector('azure');
      if (!connector) return json({ error: 'Azure not connected' }, { status: 400 });
      const creds = JSON.parse(connector.credentials);
      const SUB   = subscriptionId || creds.subscriptionId;
      const scan  = await scanSubscription(creds, SUB);
      const findings = []; let score = 100;
      for (const vm of scan.vms) { await upsertInfra('azure','VM',vm.name,vm.rg,vm.location,vm.size,vm.status,{osType:vm.osType}); if(vm.status?.toLowerCase()!=='running'){findings.push(`⚠️ VM ${vm.name} is ${vm.status}`);score-=5;} }
      for (const rg of scan.resourceGroups) { await upsertInfra('azure','ResourceGroup',rg.name,rg.name,rg.location,'',rg.state,{}); }
      for (const v of scan.vaults)  { await upsertInfra('azure','BackupVault',v.name,v.rg,v.location,'','Active',{}); }
      for (const s of scan.storage) { await upsertInfra('azure','Storage',s.name,'',s.location,s.sku,'Active',{kind:s.kind}); }
      if(findings.length===0)findings.push('✅ All resources healthy');
      const finalScore=Math.max(score,0);
      const summary=`${scan.vms.length} VMs · ${scan.resourceGroups.length} Resource Groups · ${scan.vaults.length} Backup Vaults · ${scan.storage.length} Storage Accounts · Score: ${finalScore}/100`;
      await saveAssessment('azure',summary,findings,finalScore); await saveAction('azure','assessment',`Full Azure scan — Score: ${finalScore}/100`);
      return json({success:true,summary,findings,score:finalScore,stats:{vms:scan.vms.length,rgs:scan.resourceGroups.length,vaults:scan.vaults.length,storage:scan.storage.length}});
    }

    // ══ AWS ════════════════════════════════════════════
    if (platform === 'aws') {
      const connector = await getConnector('aws');
      if (!connector) return json({ error: 'AWS not connected' }, { status: 400 });
      const creds = JSON.parse(connector.credentials);
      const findings = []; let score = 100;

      const [ec2List, bucketNames, dbList, fnList, eksList, alarmList] = await Promise.all([
        scanEC2AllRegions(creds),
        scanS3(creds),
        scanRDS(creds),
        scanLambda(creds),
        scanEKS(creds),
        scanAlarms(creds),
      ]);

      for (const inst of ec2List) {
        await upsertInfra('aws','EC2',inst.name||inst.instanceId,'',inst.az,inst.instanceType,inst.state,{instanceId:inst.instanceId,region:inst.region});
        if(inst.state!=='running'){findings.push(`⚠️ EC2 ${inst.name||inst.instanceId} is ${inst.state}`);score-=5;}
      }
      for (const name of bucketNames) { await upsertInfra('aws','S3Bucket',name,'','global','','Active',{}); }
      for (const db of dbList)        { await upsertInfra('aws','RDS',db.id,'',db.az,db.class,db.status,{engine:db.engine}); if(db.status!=='available'){findings.push(`⚠️ RDS ${db.id} is ${db.status}`);score-=5;} }
      for (const fn of fnList)        { await upsertInfra('aws','Lambda',fn.name,'','',fn.runtime,fn.state||'Active',{}); }
      for (const c of eksList)        { await upsertInfra('aws','EKS',c.name,'',c.region,'','Active',{}); }

      const alarmingCount = alarmList.filter(a=>a.state==='ALARM').length;
      if(alarmingCount>0){findings.push(`🔴 ${alarmingCount} CloudWatch alarm(s) firing`);score-=alarmingCount*3;}
      if(findings.length===0)findings.push('✅ All AWS resources healthy');
      const finalScore=Math.max(score,0);
      const summary=`${ec2List.length} EC2 · ${bucketNames.length} S3 · ${dbList.length} RDS · ${fnList.length} Lambda · ${eksList.length} EKS · Score: ${finalScore}/100`;
      await saveAssessment('aws',summary,findings,finalScore); await saveAction('aws','assessment',`Full AWS scan — Score: ${finalScore}/100`);
      return json({success:true,summary,findings,score:finalScore,stats:{ec2:ec2List.length,s3:bucketNames.length,rds:dbList.length,lambda:fnList.length,eks:eksList.length,alarms:alarmList.length}});
    }

    // ══ GCP ════════════════════════════════════════════
    if (platform === 'gcp') {
      const connector = await getConnector('gcp');
      if (!connector) return json({ error: 'GCP not connected' }, { status: 400 });
      const creds = JSON.parse(connector.credentials);
      const findings = []; let score = 100;
      const [projRes,gceRes,gkeRes,gcsRes,sqlRes,runRes,fnRes,bqRes,saRes] = await Promise.allSettled([getProjectInfo(creds),listGCEInstances(creds),listGKEClusters(creds),listGCSBuckets(creds),listCloudSQL(creds),listCloudRunServices(creds),listCloudFunctions(creds),listBigQueryDatasets(creds),listServiceAccounts(creds)]);
      const get=r=>r.status==='fulfilled'?r.value:{};
      const projectInfo=get(projRes); const instances=get(gceRes).instances||[]; const clusters=get(gkeRes).clusters||[]; const buckets=get(gcsRes).buckets||[]; const sqlList=get(sqlRes).instances||[]; const runServices=get(runRes).services||[]; const functions=get(fnRes).functions||[]; const datasets=get(bqRes).datasets||[];
      for(const inst of instances){await upsertInfra('gcp','ComputeEngine',inst.name,'',inst.zone,inst.machineType,inst.status,{});if(inst.status!=='RUNNING'){findings.push(`⚠️ GCE ${inst.name} is ${inst.status}`);score-=5;}}
      for(const c of clusters){await upsertInfra('gcp','GKE',c.name,'',c.location,'',c.status,{nodeCount:c.nodeCount});if(c.status!=='RUNNING'){findings.push(`⚠️ GKE ${c.name} is ${c.status}`);score-=5;}}
      for(const b of buckets){await upsertInfra('gcp','CloudStorage',b.name,'',b.location,b.storageClass,'Active',{});}
      for(const db of sqlList){await upsertInfra('gcp','CloudSQL',db.name,'',db.region,db.tier,db.state,{engine:db.databaseVersion});if(db.state!=='RUNNABLE'){findings.push(`⚠️ Cloud SQL ${db.name} is ${db.state}`);score-=5;}}
      for(const svc of runServices){await upsertInfra('gcp','CloudRun',svc.name,'',svc.region,'',svc.conditions||'Active',{});}
      for(const fn of functions){await upsertInfra('gcp','CloudFunction',fn.name,'',fn.region,fn.runtime,fn.state,{});}
      if(findings.length===0)findings.push('✅ All GCP resources healthy');
      const finalScore=Math.max(score,0); const projectId=projectInfo?.projectId||'Unknown';
      const summary=`Project: ${projectId} · ${instances.length} Compute · ${clusters.length} GKE · ${buckets.length} Storage · ${sqlList.length} SQL · ${runServices.length} Cloud Run · ${functions.length} Functions · Score: ${finalScore}/100`;
      await saveAssessment('gcp',summary,findings,finalScore); await saveAction('gcp','assessment',`Full GCP scan — Score: ${finalScore}/100`);
      return json({success:true,summary,findings,score:finalScore,stats:{compute:instances.length,gke:clusters.length,storage:buckets.length,sql:sqlList.length,run:runServices.length,functions:functions.length,bigquery:datasets.length}});
    }

    return json({ error:`Platform "${platform}" not supported` }, { status: 400 });
  } catch(e) {
    console.error('Assessment error:', e.message);
    return json({ error: e.message }, { status: 500 });
  }
}
