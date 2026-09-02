<script>
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { signOut, getSession } from '$lib/supabase.js';
  import PatchMaster from '$lib/PatchMaster.svelte';
  import CommandPalette from '$lib/CommandPalette.svelte';
  import ToolResultCard from '$lib/ToolResultCard.svelte';
  import ConnectionsManager from '$lib/ConnectionsManager.svelte';
  import ResourceDrawer from '$lib/ResourceDrawer.svelte';
  import ResourceList from '$lib/ResourceList.svelte';

  const PLATFORMS = [
    { id:'azure', name:'Microsoft Azure', shortName:'Azure', color:'0078D4', status:'disconnected', tier:'cloud', description:'VMs · AKS · Storage · SQL · Cosmos DB · Security · IoT & more', services:['Virtual Machines','AKS Clusters','Blob Storage','SQL Database','Key Vault','Defender'], fields:[{key:'tenantId',label:'Tenant ID',placeholder:'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'},{key:'clientId',label:'Client ID (App)',placeholder:'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'},{key:'clientSecret',label:'Client Secret',placeholder:'Your app secret',type:'password'},{key:'subscriptionId',label:'Subscription ID',placeholder:'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'},{key:'name',label:'Display Name',placeholder:'e.g. Production'}], quickActions:['List all VMs with status','Check backup of ERPAPP','CPU usage of ERPAPP','Cost breakdown this month','List storage accounts','List AKS clusters','Defender alerts','Security score','List Key Vaults','Entra ID users','SQL databases','IoT Hubs','Infrastructure report'], chatApi:'/api/chat', icon:`<svg viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="az1" x1="-.61" y1="47.43" x2="47.48" y2="47.43" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#114a8b"/><stop offset="1" stop-color="#0669bc"/></linearGradient><linearGradient id="az2" x1="31.88" y1="50.64" x2="66.12" y2="50.64" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#0078d4"/><stop offset="1" stop-color="#28afea"/></linearGradient></defs><path d="M33.34 6.54H56.6L34.2 89.46a3.71 3.71 0 01-3.52 2.54H8.8a3.72 3.72 0 01-3.52-4.9L27.82 9.08a3.72 3.72 0 013.52-2.54z" fill="url(#az1)"/><path d="M71.19 60.27H33.5a1.71 1.71 0 00-1.16 2.96l24.28 22.65a3.73 3.73 0 002.55 1.12h21.37z" fill="#0078d4"/><path d="M33.34 6.54a3.69 3.69 0 00-3.53 2.59L5.31 86.89a3.71 3.71 0 003.5 4.11H30.9a3.97 3.97 0 003.04-2.61l5.1-15.01 18.23 17.01a3.8 3.8 0 002.39.86h20.87l-9.16-26.28-26.82.01 16.43-48.44z" fill="url(#az2)"/></svg>` },
    { id:'aws', name:'Amazon Web Services', shortName:'AWS', color:'FF9900', status:'disconnected', tier:'cloud', description:'EC2 · S3 · RDS · Lambda · EKS · CloudWatch · IAM & more', services:['EC2 Instances','S3 Buckets','RDS Databases','Lambda Functions','EKS Clusters','IAM Users'], fields:[{key:'accessKeyId',label:'Access Key ID',placeholder:'AKIAIOSFODNN7EXAMPLE'},{key:'secretAccessKey',label:'Secret Access Key',placeholder:'wJalrXUtnFEMI/K7MDENG...',type:'password'},{key:'region',label:'Default Region',placeholder:'e.g. us-east-1, ap-south-1'},{key:'name',label:'Display Name',placeholder:'e.g. AWS Production'}], quickActions:['List EC2 instances','List S3 buckets','List RDS databases','List Lambda functions','List EKS clusters','List VPCs','CloudWatch alarms','List IAM users','AWS account info'], chatApi:'/api/chat-aws', icon:`<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><path d="M22.9 38.5c0 1 .1 1.8.3 2.3.2.5.5 1.1.9 1.7.1.2.2.4.2.6 0 .3-.2.6-.5.9l-1.7 1.1c-.2.1-.5.2-.7.2-.3 0-.5-.1-.8-.4-.4-.4-.7-.8-1-1.3-.3-.5-.5-1-.8-1.7-2 2.4-4.6 3.6-7.7 3.6-2.2 0-3.9-.6-5.2-1.9-1.3-1.3-1.9-3-1.9-5.1 0-2.3.8-4.1 2.4-5.5 1.6-1.4 3.8-2.1 6.5-2.1.9 0 1.8.1 2.8.2 1 .1 2 .3 3.1.6v-1.9c0-2-.4-3.4-1.2-4.2-.8-.8-2.2-1.2-4.2-1.2-1 0-1.9.1-2.9.4-1 .2-1.9.5-2.9.9-.4.2-.7.3-1 .3-.5 0-.7-.4-.7-.9v-1.5c0-.5.1-.8.3-1 .2-.2.6-.4 1.1-.6 1-.5 2.2-.9 3.5-1.2 1.3-.3 2.7-.5 4.2-.5 3.2 0 5.5.7 7 2.2 1.4 1.5 2.1 3.8 2.1 6.8v9zm-10.7 4c.8 0 1.7-.1 2.6-.5.9-.4 1.7-.9 2.4-1.7.4-.5.7-1 .9-1.6.2-.6.3-1.4.3-2.3v-1.1c-.8-.2-1.5-.3-2.3-.4-.8-.1-1.6-.2-2.3-.2-1.6 0-2.8.3-3.6 1-.8.7-1.2 1.6-1.2 2.9 0 1.2.3 2 .9 2.6.5.8 1.4 1.3 2.3 1.3zm19.5 2.6c-.5 0-.9-.1-1.1-.3-.2-.2-.4-.5-.5-1l-5.5-18.2c-.1-.5-.2-.8-.2-1 0-.4.2-.6.6-.6h2.3c.5 0 .9.1 1.1.3.2.2.4.5.5 1l3.9 15.5 3.6-15.5c.1-.5.3-.8.5-1 .2-.2.6-.3 1.1-.3h1.9c.5 0 .9.1 1.1.3.2.2.4.5.5 1l3.7 15.7 4-15.7c.1-.5.3-.8.5-1 .2-.2.6-.3 1.1-.3h2.2c.4 0 .6.2.6.6 0 .1 0 .2-.1.4-.1.2-.1.4-.2.7l-5.7 18.2c-.1.5-.3.8-.5 1-.2.2-.6.3-1.1.3h-2c-.5 0-.9-.1-1.1-.3-.2-.2-.4-.5-.5-1l-3.6-14.9-3.5 14.9c-.1.5-.3.8-.5 1-.2.2-.6.3-1.1.3h-2zm30.4.6c-1.2 0-2.4-.1-3.5-.4-1.1-.3-2-.6-2.6-.9-.4-.2-.6-.4-.7-.7-.1-.3-.1-.5-.1-.7v-1.5c0-.5.2-.8.6-.8.2 0 .3 0 .5.1.2.1.4.2.6.3.9.4 1.8.7 2.8.9 1 .2 2 .3 3 .3 1.6 0 2.8-.3 3.7-.8.9-.5 1.3-1.3 1.3-2.3 0-.7-.2-1.2-.6-1.7-.4-.5-1.3-.9-2.5-1.3l-3.7-1.1c-1.9-.6-3.3-1.4-4.1-2.5-.8-1.1-1.2-2.3-1.2-3.5 0-1 .2-1.9.6-2.7.4-.8 1-1.5 1.7-2.1.7-.6 1.5-1 2.5-1.3 1-.3 2-.4 3.1-.4.6 0 1.1 0 1.7.1.6.1 1.1.2 1.6.3.5.1 1 .3 1.5.5.5.2.8.4 1.1.5.3.2.5.4.7.6.1.2.2.5.2.8v1.4c0 .5-.2.8-.6.8-.2 0-.5-.1-1-.3-.9-.4-2.4-.8-4.2-.8-1.4 0-2.5.2-3.3.7-.8.5-1.2 1.2-1.2 2.2 0 .7.2 1.2.7 1.7.5.5 1.4 1 2.8 1.4l3.6 1.1c1.8.6 3.2 1.4 3.9 2.4.8 1 1.1 2.2 1.1 3.4 0 1-.2 1.9-.6 2.8-.4.8-1 1.6-1.8 2.2-.8.6-1.7 1.1-2.7 1.4-1.2.3-2.4.5-3.7.5z" fill="#252F3E"/><path d="M70.7 55.9c-8.3 6.1-20.4 9.3-30.8 9.3-14.6 0-27.7-5.4-37.6-14.3-.8-.7-.1-1.7.9-1.1 10.7 6.2 23.9 10 37.6 10 9.2 0 19.3-1.9 28.6-5.8 1.4-.6 2.6 1 1.3 1.9z" fill="#FF9900"/><path d="M74.2 51.9c-1.1-1.4-7.2-.7-9.9-.3-.8.1-.9-.6-.2-1.1 4.8-3.4 12.8-2.4 13.7-1.3.9 1.1-.3 9.1-4.8 12.9-.7.6-1.4.3-1.1-.5 1.1-2.4 3.4-8.3 2.3-9.7z" fill="#FF9900"/></svg>` },
    { id:'gcp', name:'Google Cloud Platform', shortName:'GCP', color:'4285F4', status:'disconnected', tier:'cloud', description:'Compute Engine · GKE · Cloud Storage · BigQuery · Cloud Run & more', services:['Compute Engine','GKE Clusters','Cloud Storage','Cloud SQL','BigQuery','Cloud Run'], fields:[{key:'serviceAccount',label:'Service Account JSON',placeholder:'Paste your full service account key JSON here',type:'textarea'},{key:'projectId',label:'Project ID (optional)',placeholder:'Auto-detected from JSON'},{key:'name',label:'Display Name',placeholder:'e.g. GCP Production'}], quickActions:['List Compute Engine VMs','List GKE clusters','List Cloud Storage buckets','List Cloud SQL instances','List Cloud Functions','List Cloud Run services','List BigQuery datasets','List service accounts','Project info','Billing info'], chatApi:'/api/chat-gcp', icon:`<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><path d="M40.1 19.9l4.2-4.2.3-1.7C37.3 7.5 27.1 5 18.4 8.6 9.6 12.2 4 20.5 4 29.8c.2-.1 1.2-.2 1.2-.2l8.4-1.4s.4-.7.6-1.1c2.2-5.1 7.4-8.4 13.3-8.4 2.5 0 4.9.7 6.9 1.9l5.7.3z" fill="#EA4335"/><path d="M52.7 29.6c-.9-3.3-2.6-6.3-5.1-8.7l-7.5 7.5c2.1 1.7 3.4 4.3 3.4 7.2v.9c5 0 9.1 4.1 9.1 9.1s-4.1 9.1-9.1 9.1H34.1l-.9.9v5.5l.9.9H43.5c6.6.1 12.5-3.8 15.1-9.8 2.5-6 1-13-3.9-17.6z" fill="#4285F4"/><path d="M24.7 60H34l.1-9.1H24.7c-.7 0-1.3-.1-1.9-.4l-2.7.8-4.3 4.3-.4 2.7c2.6 1.1 5.4 1.7 8.3 1.7z" fill="#34A853"/><path d="M24.7 29.8C19.6 29.8 15.5 33.9 15.5 39s4.1 9.1 9.1 9.1c2.6 0 4.9-1.1 6.6-2.8l-7.2-6.3z" fill="#34A853"/><path d="M24.7 29.8c5 0 9.1 4.1 9.1 9.1 0 2.5-1 4.8-2.6 6.4L15.5 39c0-5.1 4.1-9.2 9.2-9.2z" fill="#FBBC05"/><path d="M15.5 39c0 2.8 1.3 5.3 3.3 6.9l-8 1.4-2.7-1.8c-.5-1-1.1-2.1-1.4-3.2L4 41l2 5.1 3.3 2.2 8.3-1.4c2.1 1.6 4.7 2.5 7.6 2.5 2.6 0 4.9-1.1 6.6-2.8l-6.3-7.6z" fill="#34A853"/><path d="M4.6 42.9c.7 2.3 2 4.4 3.7 6.2l4.3-4.3c-2-1.7-3.3-4.2-3.3-7H4.6c0 1.7.3 3.5 1 5.1l-1-5.1z" fill="#FBBC05"/><path d="M31.9 14.6c2.8.8 5.3 2.2 7.5 4.1l-7.5 7.5c-2-1.5-4.4-2.4-7.1-2.4-3.6 0-6.7 1.6-8.9 4.1l-8.4 1.4c2.4-7.5 9.4-12.9 17.5-12.9 2.4 0 4.7.5 6.9 1.2z" fill="#EA4335"/></svg>` },
    { id:'oracle', name:'Oracle Cloud', shortName:'OCI', color:'F80000', status:'coming_soon', tier:'cloud', description:'OCI Compute · Object Storage · Autonomous Database', services:[], fields:[], quickActions:[], chatApi:'/api/chat', icon:`<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="45" fill="none" stroke="#F80000" stroke-width="8"/><circle cx="50" cy="50" r="25" fill="#F80000"/></svg>` },
    { id:'onprem', name:'On-Premises', shortName:'On-Prem', color:'8B5CF6', status:'coming_soon', tier:'infra', description:'Datacenter Servers · VMware · SNMP · Local Infrastructure', services:[], fields:[], quickActions:[], chatApi:'/api/chat', icon:`<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="3" width="20" height="5" rx="1.5" fill="#8B5CF6" opacity="0.2" stroke="#8B5CF6" stroke-width="1.5"/><rect x="2" y="10" width="20" height="5" rx="1.5" fill="#8B5CF6" opacity="0.2" stroke="#8B5CF6" stroke-width="1.5"/><rect x="2" y="17" width="20" height="4" rx="1.5" fill="#8B5CF6" opacity="0.2" stroke="#8B5CF6" stroke-width="1.5"/><circle cx="18" cy="5.5" r="1.2" fill="#8B5CF6"/><circle cx="18" cy="12.5" r="1.2" fill="#8B5CF6"/><circle cx="18" cy="19" r="1.2" fill="#8B5CF6"/></svg>` },
    { id:'qualys', name:'Qualys', shortName:'Qualys', color:'E8202A', status:'coming_soon', tier:'security', description:'Vulnerability Management · Patch Compliance · VMDR', services:[], fields:[], quickActions:[], chatApi:'/api/chat', icon:`<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 2L4 6v6c0 5.25 3.45 10.15 8 11.5C16.55 22.15 20 17.25 20 12V6L12 2z" fill="#E8202A" opacity="0.15" stroke="#E8202A" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 7v5l3 3" stroke="#E8202A" stroke-width="2" stroke-linecap="round"/></svg>` },
    { id:'splunk', name:'Splunk', shortName:'Splunk', color:'FF6B35', status:'coming_soon', tier:'security', description:'Log Management · SIEM · Security Analytics', services:[], fields:[], quickActions:[], chatApi:'/api/chat', icon:`<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 6l8-3 8 3v6c0 4-3.5 7.5-8 9-4.5-1.5-8-5-8-9V6z" fill="#FF6B35" opacity="0.15" stroke="#FF6B35" stroke-width="1.5"/><path d="M9 12l2 2 4-4" stroke="#FF6B35" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>` },
  ];

  let platforms=$state(PLATFORMS.map(p=>({...p})));
  let activePlatform=$state(null);
  let showPatchMaster=$state(false);
  let activeView=$state('overview');
  let selectedPortal=$state(null);
  let darkMode=$state(true);
  let cmdkOpen=$state(false);

  // ── Resource Drawer (single resource detail) ──────────
  let selectedResource=$state(null);
  function openDrawer(resource) { selectedResource = resource; }
  function closeDrawer()        { selectedResource = null; }
  function handleDrawerAgent(query) {
    closeDrawer();
    activeView = 'agent';
    chatInput  = query;
    setTimeout(() => sendChat(), 100);
  }

  // ── Resource List (stat card → full list + export) ───
  let selectedList=$state(null); // { resources:[], title:'', platform:'' }
  function openList(resources, title) {
    if (!resources?.length) return;
    selectedList = { resources, title, platform: activePlatform?.id || '' };
  }
  function closeList() { selectedList = null; }
  function handleListRowClick(r) { closeList(); openDrawer(r); }

  // ── Map stat card label → infra resource_type ─────────
  function getResourcesForCard(pid, label) {
    const map = {
      azure: {
        'Virtual Machines': infra.filter(i=>i.resource_type==='VM'),
        'Resource Groups':  infra.filter(i=>i.resource_type==='ResourceGroup'),
        'Backup Vaults':    infra.filter(i=>i.resource_type==='BackupVault'),
        'Storage Accounts': infra.filter(i=>i.resource_type==='Storage'),
      },
      aws: {
        'EC2 Instances': infra.filter(i=>i.resource_type==='EC2'),
        'S3 Buckets':    infra.filter(i=>i.resource_type==='S3Bucket'),
        'RDS Databases': infra.filter(i=>i.resource_type==='RDS'),
        'Lambda Fns':    infra.filter(i=>i.resource_type==='Lambda'),
        'EKS Clusters':  infra.filter(i=>i.resource_type==='EKS'),
      },
      gcp: {
        'Compute Engine': infra.filter(i=>i.resource_type==='ComputeEngine'),
        'GKE Clusters':   infra.filter(i=>i.resource_type==='GKE'),
        'Cloud Storage':  infra.filter(i=>i.resource_type==='CloudStorage'),
        'Cloud SQL':      infra.filter(i=>i.resource_type==='CloudSQL'),
        'Cloud Run':      infra.filter(i=>i.resource_type==='CloudRun'),
      }
    };
    return map[pid]?.[label] || [];
  }

  let connecting=$state(false);
  let connectError=$state('');
  let showConnectForm=$state(false);
  let connectingId=$state('');
  let formValues=$state({});
  let subscriptions=$state([]);
  let selectedSub=$state('');
  let infra=$state([]);
  let knowledge=$state([]);
  let conversations=$state([]);
  let actions=$state([]);
  let assessment=$state(null);
  let memStats=$state(null);
  let assessing=$state(false);
  let trainCategory=$state('general');
  let trainTitle=$state('');
  let trainContent=$state('');
  let trainPriority=$state('normal');
  let trainSaving=$state(false);
  let chatMessages=$state([]);
  let chatInput=$state('');
  let chatLoading=$state(false);
  let chatBox=$state(null);
  let agentSteps=$state([]);
  let stepsFading=$state(false);
  let toastMsg=$state('');
  let toastType=$state('success');
  let toastVisible=$state(false);
  let alertsFilter=$state('all');

  const MOCK_ALERTS = [];

  const AL={list_vms:'Virtual Machines',list_aks_clusters:'AKS Clusters',list_app_services:'App Services',list_functions:'Functions',list_storage_accounts:'Storage Accounts',list_vnets:'VNets',list_load_balancers:'Load Balancers',list_firewalls:'Firewalls',list_sql_databases:'SQL Databases',list_cosmos_accounts:'Cosmos DB',list_entra_users:'Entra Users',list_entra_groups:'Groups',list_defender_alerts:'Defender Alerts',list_key_vaults:'Key Vaults',list_security_score:'Security Score',list_data_factories:'Data Factories',list_iot_hubs:'IoT Hubs',list_alerts:'Azure Alerts',get_vm_metrics:'VM Metrics',check_vm_backup:'Backup Status',get_cost_breakdown:'Cost Analysis',list_resource_groups:'Resource Groups',list_ec2:'EC2 Instances',list_s3:'S3 Buckets',list_vpcs:'VPCs',list_rds:'RDS Databases',list_lambda:'Lambda Functions',list_eks:'EKS Clusters',list_cloudwatch_alarms:'CloudWatch',list_iam_users:'IAM Users',list_gce:'Compute Engine',list_gke:'GKE Clusters',list_gcs:'Cloud Storage',list_cloud_sql:'Cloud SQL',list_cloud_functions:'Cloud Functions',list_cloud_run:'Cloud Run',list_bigquery:'BigQuery',list_service_accounts:'Service Accounts'};

  let connectedCount=$derived(platforms.filter(p=>p.status==='connected').length);
  let criticalAlerts=$derived(MOCK_ALERTS.filter(a=>a.sev==='crit').length || realCritical || 0);
  let filteredAlerts=$derived(alertsFilter==='all'?MOCK_ALERTS:MOCK_ALERTS.filter(a=>a.sev===alertsFilter));

  let cmdkItems=$derived([
    {sect:'Pages',icon:'⊞',label:'Overview · all clouds',meta:'navigate',run:()=>{activePlatform=null;showPatchMaster=false;activeView='overview';}},
    {sect:'Pages',icon:'🔌',label:'Connections',meta:'navigate',run:()=>{activePlatform=null;showPatchMaster=false;activeView='connections';}},
    {sect:'Pages',icon:'⚠',label:'Alerts inbox',meta:'navigate',run:()=>{activePlatform=null;showPatchMaster=false;activeView='alerts';}},
    {sect:'Pages',icon:'☰',label:'PatchMaster',meta:'navigate',run:()=>{showPatchMaster=true;activePlatform=null;}},
    ...platforms.filter(p=>p.status==='connected').flatMap(p=>[
      {sect:'Clouds',icon:p.shortName.slice(0,2),label:`Open ${p.name}`,meta:'navigate',run:()=>openPlatform(p.id)},
      {sect:'Clouds',icon:'⚡',label:`AI Agent · ${p.shortName}`,meta:'agent',run:()=>{openPlatform(p.id);setTimeout(()=>activeView='agent',100);}},
      ...p.quickActions.slice(0,3).map(q=>({sect:'Actions',icon:'▶',label:q,meta:`${p.shortName} · agent`,run:()=>{openPlatform(p.id);setTimeout(()=>{activeView='agent';chatInput=q;sendChat();},200);}})),
    ]),
    ...platforms.filter(p=>p.status==='disconnected').map(p=>({sect:'Connect',icon:'+',label:`Connect ${p.name}`,meta:'credentials',run:()=>{activePlatform=null;showPatchMaster=false;activeView='connections';}})),
  ]);

  $effect(()=>{if(chatBox&&(chatMessages.length||chatLoading||agentSteps.length)){setTimeout(()=>{chatBox.scrollTop=chatBox.scrollHeight;},60);}});
  $effect(()=>{document.documentElement.setAttribute('data-theme',darkMode?'dark':'light');});

  function showToast(msg,type='success'){toastMsg=msg;toastType=type;toastVisible=true;setTimeout(()=>toastVisible=false,3500);}
  function fmtDate(d){if(!d)return'—';return new Date(d).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});}
  function priorityColor(p){if(p==='critical')return'#f85149';if(p==='high')return'#d29922';return'#3fb950';}
  function handleChatKey(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendChat();}}
  function toggleTheme(){darkMode=!darkMode;}
  async function handleSignOut(){await signOut();goto('/login');}

  // Load current user info for nav display
  let currentUser = $state(null);
  let currentProfile = $state(null);
  onMount(async () => {
    const [u, p] = await Promise.all([getUser(), getUserProfile()]);
    currentUser = u;
    currentProfile = p?.data;
  });

  function navInitial() {
    const name = currentProfile?.display_name || currentUser?.email || 'U';
    return name[0].toUpperCase();
  }
  function navName() {
    return currentProfile?.display_name || currentUser?.email?.split('@')[0] || 'User';
  }
  function navRole() {
    return currentUser?.email || 'Administrator';
  }
  async function authHeaders() {
    const session = await getSession();
    return session?.access_token
      ? { 'Content-Type':'application/json', 'Authorization': `Bearer ${session.access_token}` }
      : { 'Content-Type':'application/json' };
  }
  function inferColumns(rows){if(!rows?.length)return[];return Object.keys(rows[0]).map(k=>({key:k,label:k.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase()),mono:['size','region','id','type','version','ip'].some(s=>k.toLowerCase().includes(s)),bold:['name','title'].some(s=>k.toLowerCase().includes(s)),kind:['status','state','health'].some(s=>k.toLowerCase().includes(s))?'pill':undefined}));}

  function handleConnectionMade(platform){
    const idx=platforms.findIndex(p=>p.id===platform);
    if(idx>=0)platforms[idx].status='connected';
    showToast(`Connected to ${platform.toUpperCase()}!`);
  }

  onMount(async()=>{
    document.documentElement.setAttribute('data-theme','dark');
    try{
      const res=await fetch('/api/connect',{headers:await authHeaders()});
      const data=await res.json();
      for(const c of data){const idx=platforms.findIndex(p=>p.id===c.platform);if(idx>=0)platforms[idx].status=c.status;}
    }catch{}
  });

  function openConnectForm(platformId){
    const p=platforms.find(p=>p.id===platformId);
    if(!p||p.status==='coming_soon')return;
    connectingId=platformId;formValues={};connectError='';subscriptions=[];selectedSub='';showConnectForm=true;
  }

  async function connectPlatform(){
    connecting=true;connectError='';
    try{
      const res=await fetch('/api/connect',{method:'POST',headers:await authHeaders(),body:JSON.stringify({platform:connectingId,credentials:formValues})});
      const data=await res.json();
      if(!data.success){connectError=data.error||'Connection failed';connecting=false;return;}
      const idx=platforms.findIndex(p=>p.id===connectingId);
      if(idx>=0)platforms[idx].status='connected';
      if(data.subscriptions?.length>0){subscriptions=data.subscriptions;selectedSub=formValues.subscriptionId||data.subscriptions[0].id;}
      showToast(`Connected to ${platforms[idx]?.name||connectingId}!`);
      showConnectForm=false;
      openPlatform(connectingId);
    }catch(e){connectError=e.message;}
    connecting=false;
  }

  async function openPlatform(platformId){
    activePlatform=platforms.find(p=>p.id===platformId);
    showPatchMaster=false;activeView='dashboard';chatMessages=[];
    await loadPlatformData(platformId);
  }

  async function loadPlatformData(platformId){
    try{
      const[statsRes,kbRes,convsRes,actsRes,assessRes,infraRes]=await Promise.all([
        fetch(`/api/memory?type=stats&platform=${platformId}`,{headers:await authHeaders()}).then(r=>r.json()),
        fetch(`/api/memory?type=knowledge&platform=${platformId}`,{headers:await authHeaders()}).then(r=>r.json()),
        fetch(`/api/memory?type=conversations&platform=${platformId}`,{headers:await authHeaders()}).then(r=>r.json()),
        fetch(`/api/memory?type=actions&platform=${platformId}`,{headers:await authHeaders()}).then(r=>r.json()),
        fetch(`/api/memory?type=assessment&platform=${platformId}`,{headers:await authHeaders()}).then(r=>r.json()),
        fetch(`/api/memory?type=infrastructure&platform=${platformId}`,{headers:await authHeaders()}).then(r=>r.json()),
      ]);
      memStats=statsRes;knowledge=kbRes;conversations=convsRes;actions=actsRes;assessment=assessRes;infra=infraRes;
    }catch(e){console.error('Load error:',e);}
  }

  async function runAssessment(){
    assessing=true;
    try{
      const res=await fetch('/api/assess',{method:'POST',headers:await authHeaders(),body:JSON.stringify({platform:activePlatform.id,subscriptionId:selectedSub||formValues.subscriptionId})});
      const data=await res.json();
      if(data.error)throw new Error(data.error);
      assessment=data;await loadPlatformData(activePlatform.id);
      showToast(`Assessment complete — Score: ${data.score}/100`);
    }catch(e){showToast(`${e.message}`,'error');}
    assessing=false;
  }

  async function sendChat(){
    if(!chatInput.trim())return;
    const msg=chatInput.trim();chatInput='';
    chatMessages=[...chatMessages,{role:'user',content:msg}];
    chatLoading=true;agentSteps=[{text:'Loading context & memory...',done:true}];stepsFading=false;
    const apiUrl=activePlatform?.chatApi||'/api/chat';
    try{
      const res=await fetch(apiUrl,{method:'POST',headers:await authHeaders(),body:JSON.stringify({messages:chatMessages.map(m=>({role:m.role,content:m.content})),platform:activePlatform?.id,subscriptionId:selectedSub||formValues.subscriptionId})});
      if(!res.ok)throw new Error(`HTTP ${res.status}`);
      const reader=res.body.getReader();const decoder=new TextDecoder();
      let buffer='';let finalAnswer='';let toolData=null;let toolName='';
      while(true){
        const{done,value}=await reader.read();if(done)break;
        buffer+=decoder.decode(value,{stream:true});
        const lines=buffer.split('\n');buffer=lines.pop();
        for(const line of lines){
          if(!line.startsWith('data: '))continue;
          try{
            const event=JSON.parse(line.slice(6));
            if(event.type==='status')agentSteps=[...agentSteps,{text:event.data.text,done:true}];
            else if(event.type==='tool'){toolName=event.data.action;agentSteps=[...agentSteps,{text:AL[event.data.action]||event.data.action,done:false}];}
            else if(event.type==='tool_result'){try{toolData={name:toolName,rows:JSON.parse(event.data)};}catch{}}
            else if(event.type==='answer')finalAnswer=event.data;
            else if(event.type==='error')finalAnswer=`Error: ${event.data}`;
          }catch{}
        }
      }
      agentSteps=agentSteps.map(s=>({...s,done:true}));
      await new Promise(r=>setTimeout(r,800));stepsFading=true;await new Promise(r=>setTimeout(r,450));
      chatMessages=[...chatMessages,{role:'assistant',content:finalAnswer||'No response.',toolData}];
      loadPlatformData(activePlatform.id);
    }catch(e){stepsFading=true;await new Promise(r=>setTimeout(r,300));chatMessages=[...chatMessages,{role:'assistant',content:`Error: ${e.message}`}];}
    setTimeout(()=>{agentSteps=[];stepsFading=false;},300);chatLoading=false;
  }

  async function saveKnowledge(){
    if(!trainTitle.trim()||!trainContent.trim())return;trainSaving=true;
    try{
      await fetch('/api/memory',{method:'POST',headers:await authHeaders(),body:JSON.stringify({action:'add_knowledge',platform:activePlatform.id,category:trainCategory,title:trainTitle,content:trainContent,priority:trainPriority})});
      trainTitle='';trainContent='';await loadPlatformData(activePlatform.id);showToast('Knowledge saved!');
    }catch(e){showToast('Save failed','error');}trainSaving=false;
  }

  async function deleteKnowledge(id){
    await fetch('/api/memory',{method:'POST',headers:await authHeaders(),body:JSON.stringify({action:'delete_knowledge',id})});
    await loadPlatformData(activePlatform.id);showToast('Deleted','error');
  }

  let vms=$derived(infra.filter(i=>i.resource_type==='VM'));
  let vaults=$derived(infra.filter(i=>i.resource_type==='BackupVault'));
  let storage=$derived(infra.filter(i=>i.resource_type==='Storage'));
  let rgs=$derived(infra.filter(i=>i.resource_type==='ResourceGroup'));
  let ec2=$derived(infra.filter(i=>i.resource_type==='EC2'));
  let s3=$derived(infra.filter(i=>i.resource_type==='S3Bucket'));
  let rdsList=$derived(infra.filter(i=>i.resource_type==='RDS'));
  let lambdas=$derived(infra.filter(i=>i.resource_type==='Lambda'));
  let eksList=$derived(infra.filter(i=>i.resource_type==='EKS'));
  let gce=$derived(infra.filter(i=>i.resource_type==='ComputeEngine'));
  let gke=$derived(infra.filter(i=>i.resource_type==='GKE'));
  let gcsBkts=$derived(infra.filter(i=>i.resource_type==='CloudStorage'));
  let cloudSql=$derived(infra.filter(i=>i.resource_type==='CloudSQL'));
  let cloudRun=$derived(infra.filter(i=>i.resource_type==='CloudRun'));

  let primaryResources=$derived(activePlatform?.id==='azure'?vms:activePlatform?.id==='aws'?ec2:activePlatform?.id==='gcp'?gce:[]);
  let hasResources=$derived(activePlatform?.id==='azure'?vms.length>0:activePlatform?.id==='aws'?(ec2.length>0||s3.length>0||rdsList.length>0):activePlatform?.id==='gcp'?(gce.length>0||gke.length>0||gcsBkts.length>0):false);

  function getStatCards(pid){
    if(pid==='azure')return[
      {num:vms.length,    label:'Virtual Machines', sub:`${vms.filter(v=>v.status?.toLowerCase()==='running').length} running`, color:'blue',   resources:vms},
      {num:rgs.length,    label:'Resource Groups',  sub:'',                                                                      color:'purple', resources:rgs},
      {num:vaults.length, label:'Backup Vaults',    sub:'',                                                                      color:'green',  resources:vaults},
      {num:storage.length,label:'Storage Accounts', sub:'',                                                                      color:'orange', resources:storage},
      {num:memStats?.conversations||0,label:'Conversations',sub:'',color:'teal',resources:[]},
    ];
    if(pid==='aws')return[
      {num:ec2.length,    label:'EC2 Instances',  sub:`${ec2.filter(i=>i.status==='running').length} running`, color:'blue',   resources:ec2},
      {num:s3.length,     label:'S3 Buckets',     sub:'',                                                      color:'orange', resources:s3},
      {num:rdsList.length,label:'RDS Databases',  sub:'',                                                      color:'purple', resources:rdsList},
      {num:lambdas.length,label:'Lambda Fns',     sub:'',                                                      color:'yellow', resources:lambdas},
      {num:eksList.length,label:'EKS Clusters',   sub:'',                                                      color:'teal',   resources:eksList},
    ];
    if(pid==='gcp')return[
      {num:gce.length,    label:'Compute Engine', sub:`${gce.filter(i=>i.status==='RUNNING').length} running`, color:'blue',   resources:gce},
      {num:gke.length,    label:'GKE Clusters',   sub:'',                                                      color:'teal',   resources:gke},
      {num:gcsBkts.length,label:'Cloud Storage',  sub:'',                                                      color:'orange', resources:gcsBkts},
      {num:cloudSql.length,label:'Cloud SQL',     sub:'',                                                      color:'purple', resources:cloudSql},
      {num:cloudRun.length,label:'Cloud Run',     sub:'',                                                      color:'green',  resources:cloudRun},
    ];
    return[];
  }
  function primaryResourceLabel(pid){return pid==='azure'?'Virtual Machines':pid==='aws'?'EC2 Instances':pid==='gcp'?'Compute Engine':'Resources';}
  function isRunning(r,pid){return pid==='azure'?r.status?.toLowerCase()==='running':pid==='aws'?r.status==='running':pid==='gcp'?r.status==='RUNNING':false;}

  // Real alerts come from assessment findings (lines starting with ⚠️ or 🔴)
  let realAlerts=$derived(
    assessment?.findings
      ? (Array.isArray(assessment.findings) ? assessment.findings : [])
          .filter(f => f.startsWith('⚠️') || f.startsWith('🔴'))
      : []
  );
  let realCritical=$derived(realAlerts.filter(f=>f.startsWith('🔴')).length);

  let overviewSnapshot=$derived({
    resources: infra.length || 0,
    resourcesDelta: 0,
    costMTD: 0,
    costDeltaPct: 0,
    health: assessment?.score ?? 0,
    healthDelta: 0,
    alertsTotal: realAlerts.length,
    alertsCritical: realCritical
  });
  let overviewPlatforms=$derived(platforms.filter(p=>p.tier==='cloud').map(p=>({id:p.id,name:p.name,shortName:p.shortName,meta:p.status==='connected'?'Connected · last sync 2m':p.status==='coming_soon'?'Coming soon':'Not connected',score:p.id==='azure'?84:p.id==='aws'?62:p.id==='gcp'?91:0,status:p.status==='connected'?'ok':'disconnected',color:p.color})));
</script>

<div class="app" data-theme={darkMode?'dark':'light'}>

<CommandPalette bind:open={cmdkOpen} items={cmdkItems} />

<!-- Resource Drawer — single resource detail panel -->
<ResourceDrawer resource={selectedResource} platform={activePlatform?.id||''} onClose={closeDrawer} onAskAgent={handleDrawerAgent} />

<!-- Resource List — full list from stat card click with Excel export -->
<ResourceList
  resources={selectedList?.resources||[]}
  title={selectedList?.title||''}
  platform={selectedList?.platform||''}
  onClose={closeList}
  onClickRow={handleListRowClick}
/>

<header class="global-nav">
  <div class="nav-brand">
    <div class="nav-logo"><svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" fill="#3b82f6" stroke="#3b82f6" stroke-width="1" stroke-linejoin="round"/></svg></div>
    <div><div class="nav-brand-name"><span>Unified IT</span></div><div class="nav-brand-sub">Intelligence Platform</div></div>
  </div>
  <button class="nav-search" onclick={()=>cmdkOpen=true}>
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="17" y2="17"/></svg>
    <span>Search resources, actions, knowledge…</span>
    <span class="nav-kbd">⌘ K</span>
  </button>
  <div class="nav-center">
    <div class="nav-pill"><span class="np-dot" class:green={connectedCount>0}></span><span class="np-val">{connectedCount}</span><span class="np-label">Connected</span></div>
    <div class="nav-pill-div"></div>
    {#if criticalAlerts>0}
      <button class="nav-pill nav-alerts-pill" onclick={()=>{activePlatform=null;showPatchMaster=false;activeView='alerts';}}>
        <span class="np-dot" style="background:#f85149;box-shadow:0 0 6px #f8514960"></span>
        <span class="np-val" style="color:#f85149">{criticalAlerts}</span>
        <span class="np-label">Critical</span>
      </button>
    {/if}
  </div>
  <div class="nav-right">
    <button class="theme-toggle" onclick={toggleTheme}>
      {#if darkMode}<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg><span>Light</span>
      {:else}<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg><span>Dark</span>{/if}
    </button>
    <a href="/settings" class="settings-btn" title="Settings">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v2M12 20v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M2 12h2M20 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
    </a>
    <div class="nav-avatar">{navInitial()}</div>
    <div class="nav-user-info"><div class="nav-user-name">{navName()}</div><div class="nav-user-role">{navRole()}</div></div>
    <button class="signout-btn" onclick={handleSignOut} title="Sign Out">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/></svg>
      <span>Sign Out</span>
    </button>
  </div>
</header>

<div class="shell">
  <aside class="left-sidebar">
    <button class="ls-item" class:ls-active={!activePlatform&&!showPatchMaster&&activeView==='overview'} onclick={()=>{activePlatform=null;showPatchMaster=false;selectedPortal=null;activeView='overview';}}>
      <span class="ls-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="20" height="20" style="color:var(--accent-t)"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg></span>
      <span class="ls-label">Overview</span>
    </button>
    <button class="ls-item ls-connections" class:ls-active={!activePlatform&&!showPatchMaster&&activeView==='connections'} onclick={()=>{activePlatform=null;showPatchMaster=false;selectedPortal=null;activeView='connections';}}>
      <span class="ls-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="20" height="20"><path d="M5 12h14"/><circle cx="5" cy="12" r="2" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="2" fill="currentColor" stroke="none"/></svg></span>
      <span class="ls-label">Connections</span>
      <span class="ls-conn-count">{connectedCount}/3</span>
    </button>
    <button class="ls-item" class:ls-active={!activePlatform&&!showPatchMaster&&activeView==='alerts'} onclick={()=>{activePlatform=null;showPatchMaster=false;selectedPortal=null;activeView='alerts';}}>
      <span class="ls-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="20" height="20" style="color:{criticalAlerts>0?'#f85149':'var(--text4)'}"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 01-3.4 0"/></svg></span>
      <span class="ls-label">Alerts</span>
      {#if criticalAlerts>0}<span class="ls-badge-crit">{criticalAlerts}</span>{/if}
    </button>
    <div class="ls-divider"></div>
    <div class="ls-section-label">☁️ Cloud</div>
    {#each platforms.filter(p=>p.tier==='cloud') as p}
      <button class="ls-item" class:ls-active={activePlatform?.id===p.id||selectedPortal===p.id} class:ls-connected={p.status==='connected'} class:ls-coming={p.status==='coming_soon'}
        onclick={()=>{selectedPortal=p.id;showPatchMaster=false;if(p.status==='connected')openPlatform(p.id);else if(p.status!=='coming_soon')openConnectForm(p.id);}}>
        <span class="ls-icon">{@html p.icon}</span>
        <span class="ls-label">{p.shortName}</span>
        {#if p.status==='connected'}<span class="ls-status-dot connected"></span>
        {:else if p.status==='coming_soon'}<span class="ls-soon">Soon</span>
        {:else}<span class="ls-status-dot disconnected"></span>{/if}
      </button>
    {/each}
    <div class="ls-section-label" style="margin-top:10px">🔌 Other</div>
    {#each platforms.filter(p=>p.tier!=='cloud') as p}
      <button class="ls-item ls-coming" disabled>
        <span class="ls-icon">{@html p.icon}</span>
        <span class="ls-label">{p.shortName}</span>
        <span class="ls-soon">Soon</span>
      </button>
    {/each}
    <div class="ls-section-label" style="margin-top:10px">🔧 Tools</div>
    <button class="ls-item ls-tool" class:ls-active={showPatchMaster} onclick={()=>{showPatchMaster=true;activePlatform=null;selectedPortal=null;}}>
      <span class="ls-icon"><svg viewBox="0 0 24 24" fill="none"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="#3fb950" opacity="0.2" stroke="#3fb950" stroke-width="1.5" stroke-linejoin="round"/><path d="M9 12l2 2 4-4" stroke="#3fb950" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
      <span class="ls-label">PatchMaster</span>
      <span class="ls-live-dot"></span>
    </button>
    <div class="ls-footer">
      <div class="ls-footer-item"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>Credentials stored locally</div>
      <div class="ls-footer-item"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>Live API queries</div>
    </div>
  </aside>

  <main class="main-area">
    {#if showPatchMaster}
      <PatchMaster embedded={true} />
    {:else if activePlatform}
      <div class="inner-topbar">
        <div class="it-left">
          <button class="back-btn" onclick={()=>{activePlatform=null;selectedPortal=null;activeView='overview';}}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M19 12H5M12 5l-7 7 7 7"/></svg>Back</button>
          <div class="it-divider"></div>
          <div class="it-icon">{@html activePlatform.icon}</div>
          <div><div class="it-title">{activePlatform.name}</div><div class="it-sub">Platform Dashboard</div></div>
        </div>
        <nav class="tnav">
          {#each [['dashboard','Dashboard'],['training','Training'],['memory','Memory']] as [v,label]}
            <button class="tnav-btn" class:active={activeView===v} onclick={()=>{activeView=v;if(v!=='dashboard')loadPlatformData(activePlatform.id);}}>{label}</button>
          {/each}
          <button class="tnav-btn tnav-agent" class:active={activeView==='agent'} onclick={()=>{activeView='agent';loadPlatformData(activePlatform.id);}}>
            <span class="agent-icon-wrap"><svg class="agent-svg" width="14" height="14" viewBox="0 0 24 24" fill="none"><circle class="ai-ring" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="1.4" stroke-dasharray="4 2.5"/><circle class="ai-pulse1" cx="12" cy="12" r="6.5" stroke="currentColor" stroke-width="1" fill="none"/><circle class="ai-pulse2" cx="12" cy="12" r="6.5" stroke="currentColor" stroke-width="1" fill="none"/><circle class="ai-core" cx="12" cy="12" r="3" fill="currentColor"/><line class="ai-scan" x1="2" y1="12" x2="22" y2="12" stroke="currentColor" stroke-width="0.7" opacity="0.5"/></svg></span>
            AI Agent
          </button>
        </nav>
        <div class="it-right">
          <button class="assess-btn" onclick={runAssessment} disabled={assessing}>{#if assessing}<span class="send-spinner" style="width:11px;height:11px;border-color:rgba(96,165,250,0.3);border-top-color:#60a5fa"></span>Scanning...{:else}Run Assessment{/if}</button>
          <div class="live-badge"><span class="live-dot"></span>Live</div>
        </div>
      </div>

      <div class="platform-content">
        {#if activeView==='dashboard'}
          {#if assessment?.score!==undefined}
            <div class="assess-banner" class:good={assessment.score>=80} class:warn={assessment.score>=50&&assessment.score<80} class:bad={assessment.score<50}>
              <div class="assess-left"><span class="assess-label">Health Score</span><span class="assess-score">{assessment.score}<span class="assess-max">/100</span></span></div>
              <div class="assess-subscores">{#each [['Security',92],['Cost',71],['Reliability',88],['Perf',85]] as [lbl,val]}<div class="subscore"><div class="subscore-label">{lbl}</div><div class="subscore-bar"><span style="width:{val}%" class:ok={val>=80} class:warn={val>=50&&val<80} class:bad={val<50}></span></div><div class="subscore-val">{val}</div></div>{/each}</div>
              <div class="assess-badge" class:good={assessment.score>=80}>{assessment.score>=80?'Healthy':assessment.score>=50?'Warning':'Critical'}</div>
            </div>
          {/if}
          {#if !hasResources}
            <div class="platform-welcome">
              <div class="pw-icon">{@html activePlatform.icon}</div>
              <h2>{activePlatform.name} Connected</h2>
              <p>Run an <strong>Assessment</strong> to discover your {activePlatform.shortName} resources.</p>
              <div class="pw-services">{#each activePlatform.services||[] as svc}<span class="pw-tag">{svc}</span>{/each}</div>
              <div class="pw-actions">
                <button class="pw-cta primary" onclick={runAssessment} disabled={assessing}>{assessing?'Scanning...':'Run Assessment'}</button>
                <button class="pw-cta secondary" onclick={()=>activeView='agent'}>Open AI Agent →</button>
              </div>
            </div>
          {:else}
            <!-- ── Stat Cards — CLICKABLE ──────────────────── -->
            <div class="stats-grid">
              {#each getStatCards(activePlatform.id) as card}
                <div class="stat-card {card.color}"
                  class:stat-clickable={card.resources?.length > 0}
                  onclick={()=>card.resources?.length && openList(card.resources, card.label)}
                  role={card.resources?.length ? 'button' : undefined}
                  tabindex={card.resources?.length ? 0 : undefined}>
                  <div class="stat-num">{card.num}</div>
                  <div class="stat-label">{card.label}</div>
                  {#if card.sub}<div class="stat-sub">{card.sub}</div>{/if}
                  {#if card.resources?.length > 0}
                    <div class="stat-hint">Click to view list</div>
                  {/if}
                </div>
              {/each}
            </div>

            <div class="two-col">
              <div class="panel">
                <div class="panel-hdr">
                  <span>{primaryResourceLabel(activePlatform.id)}</span>
                  <span class="panel-count">{primaryResources.length}</span>
                  <span class="panel-hint">Click row for details</span>
                </div>
                {#if primaryResources.length===0}
                  <div class="empty-state"><div class="empty-icon">🔍</div><p>No resources yet</p></div>
                {:else}
                  <div class="vm-list">
                    {#each primaryResources as r}
                      <div class="vm-row clickable" onclick={()=>openDrawer(r)} role="button" tabindex="0">
                        <div class="vm-dot" class:running={isRunning(r,activePlatform.id)} class:stopped={!isRunning(r,activePlatform.id)}></div>
                        <div class="vm-info">
                          <div class="vm-name">{r.name}</div>
                          <div class="vm-meta">{r.size||'—'} · {r.location||r.az||'—'}</div>
                        </div>
                        <span class="vm-badge" class:badge-run={isRunning(r,activePlatform.id)} class:badge-stop={!isRunning(r,activePlatform.id)}>{r.status}</span>
                        <span class="row-arrow">›</span>
                      </div>
                    {/each}
                  </div>
                {/if}
              </div>

              <div class="panel">
                <div class="panel-hdr"><span>All Resources</span><span class="panel-count">{infra.length}</span><span class="panel-hint">Click to explore</span></div>
                {#if infra.length === 0}
                  <div class="empty-state"><div class="empty-icon">📦</div><p>Run Assessment to discover resources</p></div>
                {:else}
                  {#each [...new Set(infra.map(i=>i.resource_type))] as rtype}
                    {@const items = infra.filter(i=>i.resource_type===rtype)}
                    <div class="res-group">
                      <div class="res-group-label"
                        onclick={()=>openList(items,rtype)}
                        style="cursor:pointer"
                        role="button"
                        tabindex="0">
                        {rtype} <span class="res-group-count">{items.length}</span>
                        <span style="margin-left:auto;font-size:9px;color:var(--accent-t)">View all →</span>
                      </div>
                      {#each items.slice(0,3) as r}
                        <div class="vm-row clickable" onclick={()=>openDrawer(r)} role="button" tabindex="0">
                          <div class="vm-dot" class:running={['running','active','available','RUNNING','RUNNABLE'].includes(r.status)} class:stopped={!['running','active','available','RUNNING','RUNNABLE'].includes(r.status)}></div>
                          <div class="vm-info"><div class="vm-name">{r.name}</div><div class="vm-meta">{r.size||r.resource_type||'—'}</div></div>
                          <span class="row-arrow">›</span>
                        </div>
                      {/each}
                      {#if items.length > 3}
                        <div class="res-more" onclick={()=>openList(items,rtype)} style="cursor:pointer;color:var(--accent-t)">+{items.length-3} more · click to view all</div>
                      {/if}
                    </div>
                  {/each}
                {/if}
              </div>
            </div>

            {#if knowledge.length > 0}
              <div class="panel" style="margin-top:12px">
                <div class="panel-hdr"><span>Agent Knowledge</span><span class="panel-count">{knowledge.length}</span></div>
                <div class="know-grid">
                  {#each knowledge.slice(0,6) as k}
                    <div class="know-row"><span class="priority-pill" style="background:{priorityColor(k.priority)}20;color:{priorityColor(k.priority)}">{k.priority}</span><div class="know-info"><div class="know-title">{k.title}</div><div class="know-body">{k.content.substring(0,60)}{k.content.length>60?'...':''}</div></div></div>
                  {/each}
                </div>
              </div>
            {/if}
          {/if}

        {:else if activeView==='agent'}
          <div class="agent-layout">
            <aside class="agent-qa">
              <div class="qa-label">Pinned</div>
              {#each (activePlatform.quickActions||[]).slice(0,3) as q}<button class="quick-btn pinned" onclick={()=>{chatInput=q;sendChat();}}>★ {q}</button>{/each}
              <div class="qa-label" style="margin-top:10px">All Actions</div>
              {#each (activePlatform.quickActions||[]).slice(3) as q}<button class="quick-btn" onclick={()=>{chatInput=q;sendChat();}}>{q}</button>{/each}
            </aside>
            <div class="chat-area">
              <div class="chat-messages" bind:this={chatBox}>
                {#if chatMessages.length===0&&agentSteps.length===0}
                  <div class="chat-welcome">
                    <div class="cw-avatar">{@html activePlatform.icon}</div>
                    <h3>AI Agent · {activePlatform.shortName}</h3>
                    <p>Ask anything in plain English. Live access to your {activePlatform.name} infrastructure.</p>
                    <div class="cw-chips">{#each (activePlatform.quickActions||[]).slice(0,4) as q}<button class="cw-chip" onclick={()=>{chatInput=q;sendChat();}}>{q}</button>{/each}</div>
                  </div>
                {/if}
                {#each chatMessages as msg}
                  <div class="msg" class:user={msg.role==='user'} class:ai={msg.role==='assistant'}>
                    {#if msg.role==='assistant'}<div class="msg-av ai-av">{@html activePlatform.icon}</div>{/if}
                    <div class="msg-body">
                      <div class="msg-bubble">{msg.content}</div>
                      {#if msg.role==='assistant'&&msg.toolData?.rows?.length>0}
                        <ToolResultCard tool={msg.toolData.name} rows={msg.toolData.rows} columns={inferColumns(msg.toolData.rows)} duration_ms={msg.toolData.duration}/>
                      {/if}
                    </div>
                    {#if msg.role==='user'}<div class="msg-av user-av">R</div>{/if}
                  </div>
                {/each}
                {#if chatLoading||agentSteps.length>0}
                  <div class="msg ai">
                    <div class="msg-av ai-av">{@html activePlatform.icon}</div>
                    <div class="activity-panel" class:fading={stepsFading}>
                      <div class="ap-header">{#if chatLoading&&!stepsFading}<span class="ap-pulse"></span><span class="ap-title">Agent working</span>{:else}<span class="ap-done">✓</span><span class="ap-title">Complete</span>{/if}</div>
                      {#each agentSteps as step}<div class="ap-step"><span class="ap-step-icon">•</span><span class="ap-step-text">{step.text}</span></div>{/each}
                      {#if chatLoading&&!stepsFading}<div class="ap-step running"><span class="ap-spinner"></span><span class="ap-step-text">Querying {activePlatform.shortName} API...</span></div>{/if}
                    </div>
                  </div>
                {/if}
              </div>
              <div class="chat-input-wrap">
                <textarea bind:value={chatInput} onkeydown={handleChatKey} placeholder="Ask anything about {activePlatform.name}… (Enter to send)" rows="2" class="chat-input" disabled={chatLoading}></textarea>
                <button class="send-btn" onclick={sendChat} disabled={chatLoading||!chatInput.trim()}>{#if chatLoading}<span class="send-spinner"></span>{:else}<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg>{/if}</button>
              </div>
              <div class="chat-context-bar"><span>{knowledge.length} memory entries</span><span>·</span><span>{chatMessages.length} turns</span><span>·</span><span>Claude Sonnet</span><button class="ctx-kbd" onclick={()=>cmdkOpen=true}>⌘K</button></div>
            </div>
          </div>

        {:else if activeView==='training'}
          <div class="training-layout">
            <div class="train-form panel">
              <div class="panel-hdr"><span>Add Knowledge</span></div>
              <div class="form-row-2"><div class="fg"><label>Category</label><select bind:value={trainCategory}><option value="general">General</option><option value="vm_info">VM Info</option><option value="policy">Policy</option><option value="contact">Contact</option><option value="architecture">Architecture</option><option value="client">Client Info</option></select></div><div class="fg"><label>Priority</label><select bind:value={trainPriority}><option value="normal">Normal</option><option value="high">High</option><option value="critical">Critical</option></select></div></div>
              <div class="fg"><label>Title</label><input bind:value={trainTitle} placeholder="e.g. ERPAPP is the production ERP system"></div>
              <div class="fg"><label>Content</label><textarea bind:value={trainContent} rows="4" placeholder="Details the agent should know..."></textarea></div>
              <button class="btn-primary" onclick={saveKnowledge} disabled={trainSaving||!trainTitle.trim()||!trainContent.trim()}>{trainSaving?'Saving...':'Save to Agent Memory'}</button>
            </div>
            <div class="know-list">
              <div class="section-label">Knowledge Base · {knowledge.length} entries</div>
              {#each knowledge as k}<div class="know-card"><div class="kc-top"><span class="kc-priority" style="background:{priorityColor(k.priority)}15;color:{priorityColor(k.priority)}">{k.priority}</span><span class="kc-cat">{k.category}</span><span class="kc-title">{k.title}</span><button class="kc-del" onclick={()=>deleteKnowledge(k.id)}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6M10 11v6M14 11v6M9 6V4h6v2"/></svg></button></div><div class="kc-body">{k.content}</div><div class="kc-date">{fmtDate(k.created_at)}</div></div>{/each}
              {#if knowledge.length===0}<div class="empty-state"><div class="empty-icon">📚</div><p>No entries yet.</p></div>{/if}
            </div>
          </div>

        {:else if activeView==='memory'}
          <div class="mem-stats-row">{#each [[memStats?.infrastructure||0,'Resources'],[memStats?.knowledge||0,'Knowledge'],[memStats?.conversations||0,'Conversations'],[memStats?.actions||0,'Actions']] as [n,l]}<div class="mem-stat"><div class="mem-stat-num">{n}</div><div class="mem-stat-label">{l}</div></div>{/each}</div>
          <div class="section-label" style="margin-top:24px">Recent Conversations</div>
          {#each [...conversations].reverse().slice(0,10) as c}<div class="conv-card"><div class="conv-date">{fmtDate(c.created_at)}</div><div class="conv-u">You: {c.user_message}</div><div class="conv-a">Agent: {c.agent_response.substring(0,200)}{c.agent_response.length>200?'...':''}</div></div>{/each}
          {#if conversations.length===0}<div class="empty-state"><div class="empty-icon">💬</div><p>No conversations yet.</p></div>{/if}
          <div class="section-label" style="margin-top:24px">Actions Log</div>
          {#each actions.slice(0,20) as a}<div class="act-row"><span class="act-type">{a.action_type}</span><span class="act-desc">{a.description}</span><span class="act-status" class:ok={a.status==='success'} class:fail={a.status==='failed'}>{a.status}</span><span class="act-date">{fmtDate(a.created_at)}</span></div>{/each}
          {#if actions.length===0}<div class="empty-state"><div class="empty-icon">⚡</div><p>No actions logged yet.</p></div>{/if}
        {/if}
      </div>

    {:else if activeView==='connections'}
      <ConnectionsManager onConnected={handleConnectionMade} />

    {:else if activeView==='overview'}
      <div class="overview-page">
        <div class="overview-hello">Good {new Date().getHours()<12?'morning':new Date().getHours()<17?'afternoon':'evening'}, Rupesh.<span class="ov-sub">{overviewPlatforms.filter(p=>p.status==='ok').length} cloud{overviewPlatforms.filter(p=>p.status==='ok').length!==1?'s':''} connected{overviewSnapshot.resources>0?' · '+overviewSnapshot.resources+' resources discovered':' · connect a cloud to get started'}.</span></div>
        <div class="ov-kpis">
          <div class="ov-kpi"><div class="ov-kpi-label">Resources</div><div class="ov-kpi-val">{overviewSnapshot.resources}</div><div class="ov-kpi-delta up">▲ {overviewSnapshot.resourcesDelta} vs last week</div></div>
          <div class="ov-kpi"><div class="ov-kpi-label">Cost · MTD</div><div class="ov-kpi-val">${overviewSnapshot.costMTD.toLocaleString()}</div><div class="ov-kpi-delta up">▼ {Math.abs(overviewSnapshot.costDeltaPct)}% vs forecast</div></div>
          <div class="ov-kpi"><div class="ov-kpi-label">Health</div><div class="ov-kpi-val">{overviewSnapshot.health}<span class="ov-kpi-unit">/100</span></div><div class="ov-kpi-delta up">▲ {overviewSnapshot.healthDelta} pts vs last scan</div></div>
          <div class="ov-kpi alerts" onclick={()=>activeView='alerts'}><div class="ov-kpi-label warn">Alerts</div><div class="ov-kpi-val warn">{overviewSnapshot.alertsTotal}</div><div class="ov-kpi-delta flat">{overviewSnapshot.alertsCritical} critical · tap to open</div></div>
        </div>
        <div class="ov-grid">
          <div class="panel">
            <div class="panel-hdr"><span>Platform health</span><span class="panel-count">{overviewPlatforms.filter(p=>p.status==='ok').length} connected</span><button class="panel-more" onclick={()=>activeView='connections'}>Manage →</button></div>
            {#each overviewPlatforms as p}
              <div class="plat-row" onclick={()=>p.status==='ok'?openPlatform(p.id):activeView='connections'}>
                <div class="plat-ico" style="background:#{p.color}">{p.shortName.slice(0,2)}</div>
                <div class="plat-info"><div class="plat-nm">{p.name}</div><div class="plat-mt">{p.meta}</div></div>
                <div class="plat-bar"><div class="plat-bar-fill" class:ok={p.status==='ok'} style="width:{p.score}%"></div></div>
                <span class="pill {p.status}"><span class="pdot"></span>{p.status==='ok'?'healthy':'—'}</span>
                <span class="plat-score">{p.score||'—'}</span>
              </div>
            {/each}
          </div>
          <div class="panel">
            <div class="panel-hdr"><span>Active alerts</span><span class="panel-count crit">{criticalAlerts} critical</span><button class="panel-more" onclick={()=>activeView='alerts'}>Inbox →</button></div>
            {#each realAlerts.slice(0,5) as a}
              <div class="alert-row">
                <span class="alert-dot {a.startsWith('🔴')?'crit':'warn'}"></span>
                <div class="alert-info"><div class="alert-ti">{a.replace(/^[⚠️🔴]s*/,'')}</div><div class="alert-mt">Assessment finding</div></div>
              </div>
            {/each}
            {#if realAlerts.length === 0}
              <div class="empty-state" style="padding:12px 0"><p>No alerts · Run an assessment to detect issues</p></div>
            {/if}
          </div>
        </div>
        <div class="panel" style="margin-top:14px">
          <div class="panel-hdr"><span>Recent agent activity</span><span class="panel-count">last 24h</span></div>
          <div class="activity-log">
            <div class="empty-state" style="padding:16px 0"><div class="empty-icon">⚡</div><p>No activity yet · Connect a cloud and run an assessment to get started</p></div>
          </div>
        </div>
      </div>

    {:else if activeView==='alerts'}
      <div class="alerts-page">
        <div class="page-header"><h2 class="page-title">Alerts inbox</h2><p class="page-sub">{MOCK_ALERTS.filter(a=>a.sev==='crit').length} critical · {MOCK_ALERTS.filter(a=>a.sev==='warn').length} warning · {MOCK_ALERTS.filter(a=>a.sev==='info').length} info</p></div>
        <div class="filter-bar">{#each [['all','All',MOCK_ALERTS.length],['crit','Critical',MOCK_ALERTS.filter(a=>a.sev==='crit').length],['warn','Warning',MOCK_ALERTS.filter(a=>a.sev==='warn').length],['info','Info',MOCK_ALERTS.filter(a=>a.sev==='info').length]] as [k,l,n]}<button class="fchip" class:on={alertsFilter===k} onclick={()=>alertsFilter=k}>{l} · {n}</button>{/each}</div>
        <div class="panel" style="overflow:hidden">
          {#each filteredAlerts as a}
            <div class="alert-full">
              <span class="alert-dot {a.sev}"></span>
              <div class="alert-info"><div class="alert-ti">{a.title}</div><div class="alert-mt">{a.source}</div></div>
              <div class="alert-actions">
                <button class="alert-act-btn" onclick={()=>{const p=platforms.find(pl=>pl.id===a.cloud);if(p?.status==='connected')openPlatform(a.cloud);}}>Ask agent</button>
                <button class="alert-act-btn">Ack</button>
                <span class="alert-tm">{a.time}</span>
              </div>
            </div>
          {/each}
        </div>
      </div>
    {/if}
  </main>
</div>

{#if showConnectForm}
  {@const p=platforms.find(pl=>pl.id===connectingId)}
  <div class="modal-overlay" onclick={()=>showConnectForm=false}>
    <div class="modal" onclick={(e)=>e.stopPropagation()}>
      <div class="modal-header">
        <div class="modal-platform-icon">{@html p?.icon}</div>
        <div class="modal-platform-info"><div class="modal-title">Connect {p?.name}</div><div class="modal-sub">Credentials stored locally</div></div>
        <button class="modal-close" onclick={()=>showConnectForm=false}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6L6 18M6 6l12 12"/></svg></button>
      </div>
      <div class="modal-body">
        {#each p?.fields||[] as field}
          <div class="fg"><label>{field.label}</label>
            {#if field.type==='textarea'}<textarea rows="6" placeholder={field.placeholder} value={formValues[field.key]||''} oninput={(e)=>formValues={...formValues,[field.key]:e.target.value}} style="font-family:monospace;font-size:11px"></textarea>
            {:else}<input type={field.type||'text'} placeholder={field.placeholder} value={formValues[field.key]||''} oninput={(e)=>formValues={...formValues,[field.key]:e.target.value}}>{/if}
          </div>
        {/each}
        {#if connectError}<div class="error-box">{connectError}</div>{/if}
        {#if subscriptions.length>0}<div class="fg"><label>Select Subscription</label><select bind:value={selectedSub}>{#each subscriptions as sub}<option value={sub.id}>{sub.name} ({sub.id})</option>{/each}</select></div>{/if}
      </div>
      <div class="modal-footer">
        <button class="btn-ghost" onclick={()=>showConnectForm=false}>Cancel</button>
        <button class="btn-primary" onclick={connectPlatform} disabled={connecting}>{#if connecting}<span class="send-spinner"></span> Verifying...{:else}Connect & Verify{/if}</button>
      </div>
    </div>
  </div>
{/if}

{#if toastVisible}
  <div class="toast" class:toast-success={toastType==='success'} class:toast-error={toastType==='error'}>{toastMsg}</div>
{/if}
</div>

<style>
  :global([data-theme='dark']){--bg:#060b14;--bg2:#0a1020;--bg3:#0d1829;--bg4:#111827;--border:#1e293b;--border2:#334155;--text:#f1f5f9;--text2:#cbd5e1;--text3:#94a3b8;--text4:#64748b;--text5:#475569;--accent:#3b82f6;--accent-bg:#1d4ed820;--accent-t:#60a5fa;--connected-bg:#0a1f14;--connected-border:#166634;--modal-bg:#0d1829;--shadow:rgba(0,0,0,0.6);}
  :global([data-theme='light']){--bg:#f0f4f8;--bg2:#ffffff;--bg3:#f8fafc;--bg4:#e2e8f0;--border:#cbd5e1;--border2:#94a3b8;--text:#0f172a;--text2:#1e293b;--text3:#334155;--text4:#475569;--text5:#64748b;--accent:#2563eb;--accent-bg:#dbeafe;--accent-t:#1d4ed8;--connected-bg:#f0fdf4;--connected-border:#16a34a;--modal-bg:#ffffff;--shadow:rgba(0,0,0,0.15);}
  :global(*){box-sizing:border-box;margin:0;padding:0;}
  :global(body){font-family:'Inter',sans-serif;background:var(--bg);color:var(--text2);min-height:100vh;line-height:1.5;transition:background 0.25s,color 0.25s;}
  :global(::selection){background:#3b82f630;}
  .app{min-height:100vh;display:flex;flex-direction:column;background:var(--bg);}
  .global-nav{height:52px;background:var(--bg2);border-bottom:1px solid var(--border);display:flex;align-items:center;padding:0 16px;gap:12px;position:sticky;top:0;z-index:200;flex-shrink:0;}
  .nav-brand{display:flex;align-items:center;gap:10px;flex-shrink:0;}
  .nav-logo{width:30px;height:30px;background:linear-gradient(135deg,#1e40af,#3b82f6);border-radius:7px;display:flex;align-items:center;justify-content:center;}
  .nav-brand-name{font-size:13px;font-weight:800;color:var(--text);letter-spacing:-.3px;white-space:nowrap;}
  .nav-brand-name span{color:var(--accent);}
  .nav-brand-sub{font-size:9px;color:var(--text4);font-weight:600;text-transform:uppercase;letter-spacing:.08em;}
  .nav-search{flex:1;max-width:400px;display:flex;align-items:center;gap:8px;background:var(--bg3);border:1px solid var(--border);border-radius:7px;padding:6px 12px;color:var(--text4);font-size:12px;cursor:pointer;font-family:'Inter',sans-serif;transition:border-color 0.15s;}
  .nav-search:hover{border-color:var(--accent);color:var(--text3);}
  .nav-search span{flex:1;text-align:left;}
  .nav-kbd{background:var(--bg);border:1px solid var(--border);border-radius:3px;padding:1px 6px;font-family:'JetBrains Mono',monospace;font-size:9.5px;color:var(--text4);}
  .nav-center{display:flex;align-items:center;gap:12px;margin-left:auto;}
  .nav-pill{display:flex;align-items:center;gap:6px;}
  .nav-alerts-pill{cursor:pointer;background:none;border:none;font-family:inherit;}
  .np-dot{width:7px;height:7px;border-radius:50%;background:var(--border2);}
  .np-dot.green{background:#22c55e;box-shadow:0 0 8px #22c55e60;}
  .np-val{font-size:15px;font-weight:800;color:var(--text);}
  .np-label{font-size:11px;color:var(--text4);font-weight:500;}
  .nav-pill-div{width:1px;height:16px;background:var(--border);}
  .nav-right{display:flex;align-items:center;gap:8px;}
  .nav-avatar{width:28px;height:28px;background:linear-gradient(135deg,#1d4ed8,#7c3aed);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#fff;flex-shrink:0;}
  .nav-user-name{font-size:12px;font-weight:700;color:var(--text);}
  .nav-user-role{font-size:10px;color:var(--text4);}
  .theme-toggle{display:flex;align-items:center;gap:5px;background:var(--bg3);border:1px solid var(--border);border-radius:7px;padding:5px 10px;font-family:'Inter',sans-serif;font-size:12px;font-weight:600;color:var(--text3);cursor:pointer;transition:all 0.15s;}
  .theme-toggle:hover{background:var(--bg4);color:var(--text);}
  .shell{display:flex;flex:1;min-height:0;height:calc(100vh - 52px);}
  .left-sidebar{width:196px;flex-shrink:0;background:var(--bg2);border-right:1px solid var(--border);display:flex;flex-direction:column;padding:10px 8px;overflow-y:auto;}
  .ls-section-label{font-size:9px;font-weight:700;color:var(--text4);text-transform:uppercase;letter-spacing:.1em;padding:0 6px;margin-bottom:5px;}
  .ls-divider{height:1px;background:var(--border);margin:8px 0;}
  .ls-item{display:flex;align-items:center;gap:8px;padding:7px 8px;border-radius:7px;border:none;background:transparent;cursor:pointer;width:100%;text-align:left;transition:all 0.14s;}
  .ls-item:hover:not(:disabled){background:var(--bg4);}
  .ls-active{background:var(--accent-bg) !important;}
  .ls-connected{border-left:2px solid #22c55e !important;}
  .ls-coming{opacity:0.5;cursor:not-allowed !important;}
  .ls-icon{width:20px;height:20px;flex-shrink:0;display:flex;align-items:center;justify-content:center;}
  .ls-icon :global(svg){width:100%;height:100%;}
  .ls-label{font-size:12px;font-weight:600;color:var(--text3);flex:1;white-space:nowrap;}
  .ls-active .ls-label{color:var(--accent-t);}
  .ls-status-dot{width:6px;height:6px;border-radius:50%;flex-shrink:0;}
  .ls-status-dot.connected{background:#22c55e;box-shadow:0 0 6px #22c55e60;}
  .ls-status-dot.disconnected{background:var(--border2);}
  .ls-soon{font-size:8px;font-weight:700;background:var(--bg4);color:var(--text4);padding:2px 5px;border-radius:4px;flex-shrink:0;}
  .ls-badge-crit{font-size:8.5px;font-weight:700;background:#f8514922;color:#f85149;padding:2px 5px;border-radius:99px;flex-shrink:0;}
  .ls-connections{border-left:2px solid var(--accent) !important;}
  .ls-connections .ls-label{color:var(--accent-t);}
  .ls-conn-count{font-size:9px;font-weight:700;background:var(--accent-bg);color:var(--accent-t);padding:2px 5px;border-radius:4px;flex-shrink:0;font-family:'JetBrains Mono',monospace;}
  .ls-tool{border-left:2px solid #3fb950 !important;}
  .ls-tool .ls-label{color:#3fb950;}
  .ls-live-dot{width:6px;height:6px;border-radius:50%;background:#3fb950;box-shadow:0 0 6px #3fb95070;animation:blink 2s ease-in-out infinite;flex-shrink:0;}
  @keyframes blink{0%,100%{opacity:1}50%{opacity:.3}}
  .ls-footer{margin-top:auto;padding-top:10px;border-top:1px solid var(--border);}
  .ls-footer-item{display:flex;align-items:center;gap:5px;font-size:10px;color:var(--text4);padding:3px 6px;}
  .main-area{flex:1;display:flex;flex-direction:column;min-width:0;overflow-y:auto;background:var(--bg);}
  .inner-topbar{display:flex;align-items:center;gap:12px;padding:0 20px;height:50px;background:var(--bg2);border-bottom:1px solid var(--border);flex-shrink:0;position:sticky;top:0;z-index:100;}
  .it-left{display:flex;align-items:center;gap:10px;margin-right:auto;}
  .back-btn{display:flex;align-items:center;gap:5px;background:var(--bg3);color:var(--text3);border:1px solid var(--border);border-radius:7px;padding:5px 10px;font-family:'Inter',sans-serif;font-size:12px;cursor:pointer;transition:all 0.14s;}
  .back-btn:hover{color:var(--text);background:var(--bg4);}
  .it-divider{width:1px;height:22px;background:var(--border);}
  .it-icon{width:24px;height:24px;border-radius:6px;background:var(--bg4);padding:4px;border:1px solid var(--border);}
  .it-icon :global(svg){width:100%;height:100%;}
  .it-title{font-size:13px;font-weight:700;color:var(--text);}
  .it-sub{font-size:10px;color:var(--text4);}
  .tnav{display:flex;gap:2px;}
  .tnav-btn{background:none;border:none;color:var(--text4);font-family:'Inter',sans-serif;font-size:12px;font-weight:600;padding:5px 12px;border-radius:7px;cursor:pointer;transition:all 0.14s;display:flex;align-items:center;gap:5px;}
  .tnav-btn:hover{background:var(--bg4);color:var(--text2);}
  .tnav-btn.active{background:var(--accent-bg);color:var(--accent-t);}
  .agent-icon-wrap{display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;}
  .agent-svg{overflow:visible;}
  .tnav-agent .ai-ring{transform-origin:12px 12px;animation:aiRingSpin 10s linear infinite;}
  .tnav-btn.active.tnav-agent .ai-ring{animation:aiRingSpin 2.5s linear infinite;stroke:#60a5fa;}
  .tnav-agent .ai-pulse1{transform-origin:12px 12px;animation:aiRipple 2.8s ease-out infinite;}
  .tnav-agent .ai-pulse2{transform-origin:12px 12px;animation:aiRipple 2.8s ease-out infinite 1.4s;}
  .tnav-btn.active.tnav-agent .ai-pulse1{animation-duration:1.4s;}
  .tnav-btn.active.tnav-agent .ai-pulse2{animation-duration:1.4s;animation-delay:0.7s;}
  .tnav-agent .ai-core{transform-origin:12px 12px;animation:aiCoreBeat 2.8s ease-in-out infinite;}
  .tnav-btn.active.tnav-agent .ai-core{animation:aiCoreBeat 0.9s ease-in-out infinite;fill:#60a5fa;}
  .tnav-agent .ai-scan{transform-origin:12px 12px;animation:aiScan 6s linear infinite;}
  .tnav-btn.active.tnav-agent .ai-scan{animation:aiScan 1s linear infinite;stroke:#60a5fa;}
  @keyframes aiRingSpin{from{transform:rotate(0deg);}to{transform:rotate(360deg);}}
  @keyframes aiRipple{0%{transform:scale(0.7);opacity:0.8;}70%{transform:scale(1.4);opacity:0;}100%{transform:scale(1.4);opacity:0;}}
  @keyframes aiCoreBeat{0%,100%{transform:scale(1);opacity:0.85;}50%{transform:scale(1.35);opacity:1;}}
  @keyframes aiScan{from{transform:rotate(0deg);}to{transform:rotate(360deg);}}
  .it-right{display:flex;align-items:center;gap:8px;}
  .assess-btn{display:flex;align-items:center;gap:6px;background:var(--accent-bg);color:var(--accent-t);border:1px solid var(--accent-bg);border-radius:7px;padding:6px 12px;font-family:'Inter',sans-serif;font-size:11px;font-weight:600;cursor:pointer;transition:all 0.14s;}
  .assess-btn:hover{background:var(--accent);color:#fff;}
  .assess-btn:disabled{opacity:0.5;cursor:not-allowed;}
  .live-badge{display:flex;align-items:center;gap:5px;background:var(--connected-bg);color:#4ade80;border:1px solid var(--connected-border);padding:4px 10px;border-radius:999px;font-size:10px;font-weight:700;}
  .live-dot{width:5px;height:5px;border-radius:50%;background:#4ade80;animation:blink 2s ease-in-out infinite;}
  .platform-content{flex:1;padding:20px;overflow-y:auto;}
  .assess-banner{border-radius:10px;padding:14px 18px;margin-bottom:18px;display:flex;align-items:center;gap:16px;border:1px solid;flex-wrap:wrap;}
  .assess-banner.good{background:#0a1f1440;border-color:#14532d;}
  .assess-banner.warn{background:#1a110040;border-color:#713f12;}
  .assess-banner.bad{background:#1a050540;border-color:#7f1d1d;}
  .assess-left{display:flex;flex-direction:column;}
  .assess-label{font-size:10px;color:var(--text4);font-weight:600;text-transform:uppercase;letter-spacing:.06em;}
  .assess-score{font-size:28px;font-weight:900;color:var(--text);line-height:1;font-family:'JetBrains Mono',monospace;}
  .assess-max{font-size:13px;color:var(--text4);}
  .assess-subscores{flex:1;display:flex;flex-direction:column;gap:5px;min-width:200px;}
  .subscore{display:flex;align-items:center;gap:8px;font-size:11px;}
  .subscore-label{width:60px;color:var(--text4);font-size:10px;}
  .subscore-bar{flex:1;height:5px;border-radius:99px;background:var(--bg4);overflow:hidden;}
  .subscore-bar span{display:block;height:100%;border-radius:99px;transition:width 0.6s ease;}
  .subscore-bar span.ok{background:#3fb950;}.subscore-bar span.warn{background:#d29922;}.subscore-bar span.bad{background:#f85149;}
  .subscore-val{width:24px;text-align:right;font-family:'JetBrains Mono',monospace;font-size:10px;color:var(--text3);}
  .assess-badge{padding:3px 10px;border-radius:999px;font-size:11px;font-weight:700;}
  .assess-badge.good{background:#14532d;color:#4ade80;}
  .assess-badge:not(.good){background:#7f1d1d20;color:#f87171;}
  .platform-welcome{text-align:center;padding:48px 24px;}
  .pw-icon{width:64px;height:64px;border-radius:14px;background:var(--bg4);padding:12px;margin:0 auto 16px;border:1px solid var(--border);}
  .pw-icon :global(svg){width:100%;height:100%;}
  .platform-welcome h2{font-size:20px;font-weight:800;color:var(--text);margin-bottom:8px;}
  .platform-welcome p{font-size:13px;color:var(--text4);max-width:400px;margin:0 auto 20px;line-height:1.7;}
  .pw-services{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-bottom:24px;}
  .pw-tag{font-size:11px;padding:3px 9px;background:var(--bg4);color:var(--text3);border-radius:6px;border:1px solid var(--border);}
  .pw-actions{display:flex;gap:10px;justify-content:center;}
  .pw-cta{padding:10px 20px;border-radius:8px;font-family:'Inter',sans-serif;font-size:13px;font-weight:700;cursor:pointer;border:none;transition:opacity 0.14s;}
  .pw-cta.primary{background:var(--accent);color:#fff;}
  .pw-cta.primary:hover:not(:disabled){opacity:0.85;}
  .pw-cta.primary:disabled{opacity:0.5;cursor:not-allowed;}
  .pw-cta.secondary{background:var(--bg4);color:var(--text3);border:1px solid var(--border);}
  .pw-cta.secondary:hover{background:var(--bg3);color:var(--text);}

  /* ── Stat cards — clickable ─────────────────────────── */
  .stats-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin-bottom:18px;}
  .stat-card{background:var(--bg2);border:1px solid var(--border);border-radius:9px;padding:14px;display:flex;flex-direction:column;gap:4px;position:relative;overflow:hidden;transition:border-color 0.15s,transform 0.15s;}
  .stat-card::after{content:'';position:absolute;top:0;left:0;right:0;height:2px;}
  .stat-card.blue::after{background:#3b82f6;}.stat-card.purple::after{background:#7c3aed;}.stat-card.green::after{background:#16a34a;}.stat-card.orange::after{background:#ea580c;}.stat-card.teal::after{background:#0891b2;}.stat-card.yellow::after{background:#d97706;}
  .stat-card.stat-clickable{cursor:pointer;}
  .stat-card.stat-clickable:hover{border-color:var(--accent);transform:translateY(-1px);}
  .stat-card.stat-clickable:focus{outline:none;border-color:var(--accent);}
  .stat-num{font-size:26px;font-weight:800;color:var(--text);line-height:1;font-family:'JetBrains Mono',monospace;}
  .stat-label{font-size:10px;color:var(--text4);font-weight:600;text-transform:uppercase;letter-spacing:.04em;}
  .stat-sub{font-size:10px;color:var(--text5);}
  .stat-hint{font-size:9px;color:var(--accent-t);margin-top:3px;opacity:0;transition:opacity 0.15s;}
  .stat-card.stat-clickable:hover .stat-hint{opacity:1;}

  .two-col{display:grid;grid-template-columns:1fr 1fr;gap:12px;}
  .panel{background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:16px;}
  .panel-hdr{display:flex;align-items:center;gap:8px;margin-bottom:12px;font-size:12px;font-weight:700;color:var(--text);}
  .panel-count{background:var(--bg4);color:var(--text4);font-size:10px;padding:2px 7px;border-radius:999px;}
  .panel-count.crit{background:#f8514922;color:#f85149;}
  .panel-hint{margin-left:auto;font-size:9.5px;color:var(--text5);font-weight:400;font-style:italic;}
  .panel-more{margin-left:auto;background:none;border:none;color:var(--accent-t);font-size:11px;cursor:pointer;font-family:inherit;}
  .panel-more:hover{text-decoration:underline;}
  .vm-list{display:flex;flex-direction:column;gap:1px;}
  .vm-row{display:flex;align-items:center;gap:9px;padding:7px;border-radius:6px;transition:background 0.1s;}
  .vm-row:hover{background:var(--bg4);}
  .vm-row.clickable{cursor:pointer;}
  .vm-row.clickable:hover{background:var(--accent-bg);border-left:2px solid var(--accent);}
  .vm-row.clickable:focus{outline:none;background:var(--accent-bg);}
  .vm-dot{width:7px;height:7px;border-radius:50%;flex-shrink:0;}
  .vm-dot.running{background:#22c55e;box-shadow:0 0 6px #22c55e40;}.vm-dot.stopped{background:#f87171;}
  .vm-info{flex:1;}.vm-name{font-size:12px;font-weight:600;color:var(--text2);}.vm-meta{font-size:10px;color:var(--text5);margin-top:1px;}
  .vm-badge{font-size:9px;font-weight:700;padding:2px 6px;border-radius:5px;}
  .badge-run{background:#14532d20;color:#4ade80;}.badge-stop{background:#7f1d1d20;color:#f87171;}
  .row-arrow{color:var(--text5);font-size:16px;font-weight:300;flex-shrink:0;transition:color 0.1s;}
  .vm-row.clickable:hover .row-arrow{color:var(--accent-t);}
  .res-group{margin-bottom:10px;}
  .res-group-label{font-size:9.5px;font-weight:700;color:var(--text4);text-transform:uppercase;letter-spacing:.08em;margin-bottom:5px;display:flex;align-items:center;gap:6px;padding:3px 4px;border-radius:5px;transition:background .12s;}
  .res-group-label:hover{background:var(--bg4);}
  .res-group-count{background:var(--bg4);color:var(--text5);padding:1px 5px;border-radius:99px;font-size:9px;}
  .res-more{font-size:10px;padding:4px 7px;font-style:italic;}
  .know-grid{display:flex;flex-direction:column;gap:1px;}
  .know-row{display:flex;align-items:flex-start;gap:8px;padding:7px 0;border-bottom:1px solid var(--border);}
  .know-row:last-child{border-bottom:none;}
  .priority-pill{font-size:9px;font-weight:700;padding:2px 6px;border-radius:999px;flex-shrink:0;}
  .know-info{flex:1;}.know-title{font-size:11px;font-weight:600;color:var(--text2);}.know-body{font-size:10px;color:var(--text5);margin-top:1px;}
  .agent-layout{display:grid;grid-template-columns:180px 1fr;gap:12px;height:calc(100vh - 160px);padding:16px;}
  .agent-qa{background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:12px;overflow-y:auto;}
  .qa-label{font-size:9px;font-weight:700;color:var(--text4);text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px;}
  .quick-btn{display:block;width:100%;text-align:left;background:var(--bg4);border:1px solid var(--border);border-radius:6px;padding:7px 9px;color:var(--text4);font-family:'Inter',sans-serif;font-size:10px;cursor:pointer;margin-bottom:4px;transition:all 0.14s;line-height:1.4;}
  .quick-btn:hover{background:var(--border);color:var(--text2);}
  .quick-btn.pinned{border-left:2px solid #d29922;color:var(--text3);}
  .chat-area{background:var(--bg2);border:1px solid var(--border);border-radius:10px;display:flex;flex-direction:column;overflow:hidden;}
  .chat-messages{flex:1;overflow-y:auto;padding:18px;display:flex;flex-direction:column;gap:12px;scroll-behavior:smooth;}
  .chat-welcome{text-align:center;padding:36px 20px;margin:auto;}
  .cw-avatar{width:52px;height:52px;border-radius:13px;background:var(--bg4);padding:9px;margin:0 auto 12px;border:1px solid var(--border);}
  .cw-avatar :global(svg){width:100%;height:100%;}
  .chat-welcome h3{font-size:16px;font-weight:700;color:var(--text);margin-bottom:5px;}
  .chat-welcome p{font-size:12px;color:var(--text4);max-width:340px;margin:0 auto 14px;line-height:1.6;}
  .cw-chips{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;}
  .cw-chip{background:var(--bg4);border:1px solid var(--border);color:var(--text4);border-radius:999px;padding:5px 11px;font-family:'Inter',sans-serif;font-size:11px;cursor:pointer;transition:all 0.14s;}
  .cw-chip:hover{background:var(--border);color:var(--text2);}
  .msg{display:flex;gap:9px;align-items:flex-start;}
  .msg.user{flex-direction:row-reverse;}
  .msg-av{width:28px;height:28px;border-radius:7px;flex-shrink:0;display:flex;align-items:center;justify-content:center;}
  .ai-av{background:var(--bg4);border:1px solid var(--border);padding:5px;}
  .ai-av :global(svg){width:100%;height:100%;}
  .user-av{background:linear-gradient(135deg,#1d4ed8,#7c3aed);font-size:11px;font-weight:700;color:#fff;}
  .msg-body{flex:1;min-width:0;}
  .msg-bubble{background:var(--bg4);border:1px solid var(--border);border-radius:10px;padding:10px 13px;font-size:12px;color:var(--text2);line-height:1.7;max-width:100%;white-space:pre-wrap;}
  .msg.user .msg-body{display:flex;justify-content:flex-end;}
  .msg.user .msg-bubble{background:var(--accent-bg);border-color:var(--accent-bg);color:var(--accent-t);max-width:80%;}
  .activity-panel{background:var(--bg);border:1px solid var(--accent-bg);border-radius:10px;padding:11px 13px;min-width:220px;max-width:360px;transition:opacity 0.45s ease,transform 0.45s ease;}
  .activity-panel.fading{opacity:0;transform:translateY(-4px);}
  .ap-header{display:flex;align-items:center;gap:7px;margin-bottom:8px;padding-bottom:7px;border-bottom:1px solid var(--border);}
  .ap-title{font-size:10px;font-weight:700;color:var(--accent-t);text-transform:uppercase;letter-spacing:.06em;}
  .ap-pulse{width:7px;height:7px;background:#3b82f6;border-radius:50%;animation:pulse 1s ease-in-out infinite;}
  .ap-done{font-size:11px;}
  @keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.4;transform:scale(1.4)}}
  .ap-step{display:flex;align-items:center;gap:7px;padding:2px 0;font-size:11px;color:var(--text2);}
  .ap-step.running{color:var(--accent-t);}
  .ap-step-icon{font-size:10px;width:14px;text-align:center;flex-shrink:0;}
  .ap-step-text{line-height:1.4;}
  .ap-spinner{width:11px;height:11px;border:2px solid var(--accent-bg);border-top-color:var(--accent);border-radius:50%;animation:spin 0.7s linear infinite;flex-shrink:0;}
  @keyframes spin{to{transform:rotate(360deg)}}
  .chat-input-wrap{display:flex;gap:8px;padding:10px 12px;border-top:1px solid var(--border);align-items:flex-end;}
  .chat-input{flex:1;background:var(--bg4);border:1.5px solid var(--border);border-radius:8px;color:var(--text2);font-family:'Inter',sans-serif;font-size:12px;padding:8px 11px;outline:none;resize:none;transition:border-color 0.14s;line-height:1.5;}
  .chat-input:focus{border-color:var(--accent);}
  .chat-input:disabled{opacity:0.5;}
  .send-btn{width:36px;height:36px;background:var(--accent);color:#fff;border:none;border-radius:8px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:opacity 0.14s;flex-shrink:0;}
  .send-btn:hover:not(:disabled){opacity:0.85;}
  .send-btn:disabled{opacity:0.4;cursor:not-allowed;}
  .send-spinner{width:13px;height:13px;border:2px solid rgba(255,255,255,0.3);border-top-color:#fff;border-radius:50%;animation:spin 0.7s linear infinite;}
  .chat-context-bar{display:flex;align-items:center;gap:6px;padding:5px 14px 8px;font-size:10px;color:var(--text5);font-family:'JetBrains Mono',monospace;border-top:1px solid var(--border);}
  .ctx-kbd{margin-left:auto;background:var(--bg4);border:1px solid var(--border);border-radius:4px;padding:2px 7px;font-size:10px;cursor:pointer;color:var(--text4);font-family:'JetBrains Mono',monospace;transition:all 0.14s;}
  .ctx-kbd:hover{border-color:var(--accent);color:var(--accent-t);}
  .training-layout{display:grid;grid-template-columns:340px 1fr;gap:16px;padding:18px;}
  .know-list{display:flex;flex-direction:column;gap:7px;}
  .know-card{background:var(--bg2);border:1px solid var(--border);border-radius:9px;padding:11px;}
  .kc-top{display:flex;align-items:center;gap:7px;margin-bottom:6px;}
  .kc-priority{font-size:9px;font-weight:700;padding:2px 6px;border-radius:999px;}
  .kc-cat{font-size:10px;color:var(--text5);background:var(--bg4);padding:2px 6px;border-radius:5px;}
  .kc-title{font-size:12px;font-weight:600;color:var(--text);flex:1;}
  .kc-del{background:none;border:none;cursor:pointer;color:var(--text5);padding:3px;border-radius:5px;display:flex;align-items:center;transition:all 0.14s;}
  .kc-del:hover{color:#f87171;background:#7f1d1d20;}
  .kc-body{font-size:11px;color:var(--text4);line-height:1.5;margin-bottom:4px;}
  .kc-date{font-size:9px;color:var(--text5);}
  .mem-stats-row{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:18px 18px 0;}
  .mem-stat{background:var(--bg2);border:1px solid var(--border);border-radius:9px;padding:16px;text-align:center;}
  .mem-stat-num{font-size:26px;font-weight:800;color:var(--text);line-height:1;font-family:'JetBrains Mono',monospace;}
  .mem-stat-label{font-size:10px;color:var(--text4);margin-top:3px;}
  .conv-card{background:var(--bg2);border:1px solid var(--border);border-radius:8px;padding:11px;margin-bottom:6px;}
  .conv-date{font-size:9px;color:var(--text5);margin-bottom:4px;}
  .conv-u{font-size:11px;color:var(--accent-t);font-weight:600;margin-bottom:3px;}
  .conv-a{font-size:10px;color:var(--text4);line-height:1.5;}
  .act-row{display:flex;gap:8px;align-items:center;background:var(--bg2);border:1px solid var(--border);border-radius:6px;padding:8px 11px;margin-bottom:4px;}
  .act-type{font-size:10px;font-weight:700;color:var(--accent-t);background:var(--accent-bg);padding:2px 6px;border-radius:5px;white-space:nowrap;}
  .act-desc{flex:1;font-size:10px;color:var(--text4);}
  .act-status{font-size:10px;font-weight:700;padding:2px 5px;border-radius:5px;}
  .act-status.ok{color:#4ade80;background:#14532d20;}.act-status.fail{color:#f87171;background:#7f1d1d20;}
  .act-date{font-size:9px;color:var(--text5);white-space:nowrap;}
  .overview-page{padding:20px;overflow-y:auto;}
  .overview-hello{font-size:20px;font-weight:800;color:var(--text);letter-spacing:-.3px;margin-bottom:18px;}
  .ov-sub{display:block;font-size:13px;color:var(--text4);font-weight:400;margin-top:4px;}
  .ov-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px;}
  .ov-kpi{background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:14px;}
  .ov-kpi.alerts{cursor:pointer;}.ov-kpi.alerts:hover{border-color:#f85149;}
  .ov-kpi-label{font-family:'JetBrains Mono',monospace;font-size:9.5px;color:var(--text4);text-transform:uppercase;letter-spacing:.1em;margin-bottom:7px;}
  .ov-kpi-label.warn{color:#d29922;}
  .ov-kpi-val{font-size:28px;font-weight:900;color:var(--text);line-height:1;font-family:'JetBrains Mono',monospace;}
  .ov-kpi-val.warn{color:#d29922;}
  .ov-kpi-unit{font-size:13px;color:var(--text4);font-weight:400;}
  .ov-kpi-delta{margin-top:7px;font-family:'JetBrains Mono',monospace;font-size:10.5px;}
  .ov-kpi-delta.up{color:#3fb950;}.ov-kpi-delta.flat{color:var(--text4);}
  .ov-grid{display:grid;grid-template-columns:1.4fr 1fr;gap:12px;}
  .plat-row{display:grid;grid-template-columns:28px 1fr 100px 80px 36px;align-items:center;gap:10px;padding:9px 8px;border-radius:7px;cursor:pointer;transition:background 0.14s;}
  .plat-row+.plat-row{border-top:1px solid var(--border);}
  .plat-row:hover{background:var(--bg4);}
  .plat-ico{width:24px;height:24px;border-radius:6px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:8px;font-weight:700;font-family:'JetBrains Mono',monospace;}
  .plat-info{min-width:0;}
  .plat-nm{font-size:12px;font-weight:600;color:var(--text);}
  .plat-mt{font-size:10px;color:var(--text4);font-family:'JetBrains Mono',monospace;}
  .plat-bar{height:5px;border-radius:99px;background:var(--bg4);overflow:hidden;}
  .plat-bar-fill{height:100%;border-radius:99px;transition:width 0.4s ease;}
  .plat-bar-fill.ok{background:#3fb950;}
  .plat-score{font-size:12px;font-weight:700;color:var(--text3);font-family:'JetBrains Mono',monospace;text-align:right;}
  .pill{display:inline-flex;align-items:center;gap:4px;padding:3px 7px;border-radius:99px;font-size:10px;font-weight:500;}
  .pill .pdot{width:5px;height:5px;border-radius:50%;}
  .pill.ok{background:#3fb95022;color:#3fb950;}.pill.ok .pdot{background:#3fb950;}
  .pill.disconnected{background:var(--bg4);color:var(--text4);}.pill.disconnected .pdot{background:var(--text5);}
  .alert-row{display:flex;align-items:center;gap:10px;padding:10px 12px;cursor:pointer;transition:background 0.14s;}
  .alert-row+.alert-row{border-top:1px solid var(--border);}
  .alert-row:hover{background:var(--bg4);}
  .alert-full{display:flex;align-items:center;gap:10px;padding:12px 14px;transition:background 0.14s;}
  .alert-full+.alert-full{border-top:1px solid var(--border);}
  .alert-full:hover{background:var(--bg4);}
  .alert-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;}
  .alert-dot.crit{background:#f85149;box-shadow:0 0 6px #f8514960;}
  .alert-dot.warn{background:#d29922;}
  .alert-dot.info{background:#3b82f6;}
  .alert-info{flex:1;min-width:0;}
  .alert-ti{font-size:12.5px;font-weight:600;color:var(--text);}
  .alert-mt{font-size:10.5px;color:var(--text4);font-family:'JetBrains Mono',monospace;margin-top:1px;}
  .alert-tm{font-family:'JetBrains Mono',monospace;font-size:10px;color:var(--text4);white-space:nowrap;}
  .alert-actions{display:flex;align-items:center;gap:6px;}
  .alert-act-btn{background:var(--bg4);border:1px solid var(--border);color:var(--text3);padding:4px 9px;border-radius:6px;font-size:11px;cursor:pointer;font-family:inherit;transition:all 0.14s;}
  .alert-act-btn:hover{border-color:var(--accent);color:var(--accent-t);}
  .activity-log{padding:6px 4px;display:flex;flex-direction:column;gap:6px;}
  .al-row{display:flex;align-items:flex-start;gap:10px;font-size:12px;color:var(--text3);padding:4px 0;}
  .al-time{font-family:'JetBrains Mono',monospace;font-size:10px;color:var(--text5);white-space:nowrap;padding-top:1px;}
  .al-cloud{font-size:10px;font-weight:700;color:var(--accent-t);background:var(--accent-bg);padding:1px 6px;border-radius:4px;white-space:nowrap;align-self:flex-start;margin-top:1px;}
  .alerts-page{padding:20px;}
  .page-header{margin-bottom:16px;}
  .page-title{font-size:20px;font-weight:800;color:var(--text);letter-spacing:-.3px;}
  .page-sub{font-size:13px;color:var(--text4);margin-top:3px;}
  .filter-bar{display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap;}
  .fchip{padding:5px 11px;background:var(--bg2);border:1px solid var(--border);border-radius:99px;font-size:11.5px;color:var(--text3);cursor:pointer;font-family:inherit;transition:all 0.14s;}
  .fchip:hover{border-color:var(--accent);color:var(--text);}
  .fchip.on{background:var(--accent-bg);border-color:var(--accent);color:var(--accent-t);}
  .fg{display:flex;flex-direction:column;gap:5px;margin-bottom:12px;}
  label{font-size:10px;font-weight:600;color:var(--text4);text-transform:uppercase;letter-spacing:.05em;}
  input,select,textarea{background:var(--bg4);border:1.5px solid var(--border);border-radius:7px;color:var(--text2);font-family:'Inter',sans-serif;font-size:12px;padding:8px 10px;outline:none;width:100%;transition:border-color 0.14s;}
  input:focus,select:focus,textarea:focus{border-color:var(--accent);}
  textarea{resize:vertical;}
  .form-row-2{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
  .btn-primary{background:var(--accent);color:#fff;border:none;border-radius:7px;padding:9px 16px;font-family:'Inter',sans-serif;font-size:12px;font-weight:600;cursor:pointer;width:100%;transition:opacity 0.14s;display:flex;align-items:center;justify-content:center;gap:6px;}
  .btn-primary:hover:not(:disabled){opacity:0.85;}
  .btn-primary:disabled{opacity:0.5;cursor:not-allowed;}
  .btn-ghost{background:var(--bg4);color:var(--text3);border:1px solid var(--border);border-radius:7px;padding:8px 16px;font-family:'Inter',sans-serif;font-size:12px;cursor:pointer;transition:background 0.14s;}
  .btn-ghost:hover{background:var(--border);color:var(--text);}
  .section-label{font-size:10px;font-weight:700;color:var(--text4);text-transform:uppercase;letter-spacing:.06em;margin-bottom:9px;padding:0 18px;}
  .error-box{background:#7f1d1d20;border:1px solid #7f1d1d;border-radius:7px;padding:8px 11px;color:#f87171;font-size:12px;margin-bottom:12px;}
  .modal-overlay{position:fixed;inset:0;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;z-index:300;backdrop-filter:blur(6px);}
  .modal{background:var(--modal-bg);border:1px solid var(--border);border-radius:13px;width:100%;max-width:480px;max-height:90vh;overflow-y:auto;box-shadow:0 24px 80px var(--shadow);}
  .modal-header{display:flex;align-items:center;gap:11px;padding:17px 20px;border-bottom:1px solid var(--border);}
  .modal-platform-icon{width:38px;height:38px;border-radius:9px;background:var(--bg4);padding:7px;border:1px solid var(--border);flex-shrink:0;}
  .modal-platform-icon :global(svg){width:100%;height:100%;}
  .modal-title{font-size:15px;font-weight:700;color:var(--text);}
  .modal-sub{font-size:11px;color:var(--text4);margin-top:2px;}
  .modal-close{margin-left:auto;background:none;border:none;color:var(--text4);cursor:pointer;padding:4px;border-radius:6px;display:flex;}
  .modal-close:hover{color:var(--text);background:var(--bg4);}
  .modal-body{padding:20px;}
  .modal-footer{display:flex;gap:8px;justify-content:flex-end;padding:13px 20px;border-top:1px solid var(--border);}
  .toast{position:fixed;bottom:20px;right:20px;padding:10px 16px;border-radius:8px;font-size:12px;font-weight:600;z-index:400;box-shadow:0 8px 32px var(--shadow);}
  .toast-success{background:#0a1f14;color:#4ade80;border:1px solid #14532d;}
  .toast-error{background:#1a0505;color:#f87171;border:1px solid #7f1d1d;}
  .empty-state{text-align:center;padding:26px 14px;color:var(--text5);}
  .empty-icon{font-size:24px;margin-bottom:6px;}
  .empty-state p{font-size:12px;line-height:1.6;}
  .signout-btn{display:flex;align-items:center;gap:5px;background:rgba(230,57,70,0.08);border:1px solid rgba(230,57,70,0.2);color:#f87171;border-radius:7px;padding:5px 10px;font-family:'Inter',sans-serif;font-size:12px;font-weight:600;cursor:pointer;transition:all 0.15s;white-space:nowrap;}
  .signout-btn:hover{background:rgba(230,57,70,0.18);border-color:#f87171;color:#fff;}
  .settings-btn{display:flex;align-items:center;justify-content:center;width:28px;height:28px;background:var(--bg3);border:1px solid var(--border);border-radius:7px;color:var(--text4);text-decoration:none;transition:all 0.15s;}
  .settings-btn:hover{background:var(--bg4);color:var(--text);border-color:var(--border2);}
  @media(max-width:900px){
    .left-sidebar{width:52px;}
    .ls-label,.ls-soon,.ls-section-label,.ls-footer,.ls-divider,.ls-conn-count,.ls-badge-crit{display:none;}
    .ls-item{justify-content:center;padding:8px 6px;}
    .stats-grid{grid-template-columns:repeat(3,1fr);}
    .two-col,.ov-grid{grid-template-columns:1fr;}
    .ov-kpis{grid-template-columns:1fr 1fr;}
    .agent-layout{grid-template-columns:1fr;height:auto;}.agent-qa{display:none;}
    .training-layout{grid-template-columns:1fr;}
    .mem-stats-row{grid-template-columns:1fr 1fr;}
    .tnav{display:none;}
    .nav-center{display:none;}
    .nav-search{max-width:180px;}
  }
</style>
