<script>
  import { onMount } from 'svelte';
  import PatchMaster from '$lib/PatchMaster.svelte';

  const PLATFORMS = [
    {
      id:'azure', name:'Microsoft Azure', shortName:'Azure', color:'0078D4',
      status:'disconnected', tier:'cloud',
      description:'VMs · AKS · Storage · SQL · Cosmos DB · Security · IoT & more',
      services:['Virtual Machines','AKS Clusters','Blob Storage','SQL Database','Key Vault','Defender'],
      fields:[
        {key:'tenantId',      label:'Tenant ID',        placeholder:'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'},
        {key:'clientId',      label:'Client ID (App)',   placeholder:'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'},
        {key:'clientSecret',  label:'Client Secret',     placeholder:'Your app secret', type:'password'},
        {key:'subscriptionId',label:'Subscription ID',   placeholder:'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'},
        {key:'name',          label:'Display Name',      placeholder:'e.g. credentinfotech Production'},
      ],
      quickActions:['List all VMs with status','Check backup of ERPAPP','CPU usage of ERPAPP','Cost breakdown this month','List storage accounts','List AKS clusters','Defender alerts','Security score','List Key Vaults','Entra ID users','SQL databases','IoT Hubs','Infrastructure report'],
      chatApi:'/api/chat',
      icon:`<svg viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="az1" x1="-.61" y1="47.43" x2="47.48" y2="47.43" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#114a8b"/><stop offset="1" stop-color="#0669bc"/></linearGradient><linearGradient id="az2" x1="31.88" y1="50.64" x2="66.12" y2="50.64" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#0078d4"/><stop offset="1" stop-color="#28afea"/></linearGradient></defs><path d="M33.34 6.54H56.6L34.2 89.46a3.71 3.71 0 01-3.52 2.54H8.8a3.72 3.72 0 01-3.52-4.9L27.82 9.08a3.72 3.72 0 013.52-2.54z" fill="url(#az1)"/><path d="M71.19 60.27H33.5a1.71 1.71 0 00-1.16 2.96l24.28 22.65a3.73 3.73 0 002.55 1.12h21.37z" fill="#0078d4"/><path d="M33.34 6.54a3.69 3.69 0 00-3.53 2.59L5.31 86.89a3.71 3.71 0 003.5 4.11H30.9a3.97 3.97 0 003.04-2.61l5.1-15.01 18.23 17.01a3.8 3.8 0 002.39.86h20.87l-9.16-26.28-26.82.01 16.43-48.44z" fill="url(#az2)"/></svg>`
    },
    {
      id:'aws', name:'Amazon Web Services', shortName:'AWS', color:'FF9900',
      status:'disconnected', tier:'cloud',
      description:'EC2 · S3 · RDS · Lambda · EKS · CloudWatch · IAM & more',
      services:['EC2 Instances','S3 Buckets','RDS Databases','Lambda Functions','EKS Clusters','IAM Users'],
      fields:[
        {key:'accessKeyId',    label:'Access Key ID',     placeholder:'AKIAIOSFODNN7EXAMPLE'},
        {key:'secretAccessKey',label:'Secret Access Key', placeholder:'wJalrXUtnFEMI/K7MDENG...', type:'password'},
        {key:'region',         label:'Default Region',    placeholder:'e.g. us-east-1, ap-south-1'},
        {key:'name',           label:'Display Name',      placeholder:'e.g. SRDN AWS Production'},
      ],
      quickActions:['List EC2 instances','List S3 buckets','List RDS databases','List Lambda functions','List EKS clusters','List VPCs','CloudWatch alarms','List IAM users','AWS account info'],
      chatApi:'/api/chat-aws',
      icon:`<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><path d="M22.9 38.5c0 1 .1 1.8.3 2.3.2.5.5 1.1.9 1.7.1.2.2.4.2.6 0 .3-.2.6-.5.9l-1.7 1.1c-.2.1-.5.2-.7.2-.3 0-.5-.1-.8-.4-.4-.4-.7-.8-1-1.3-.3-.5-.5-1-.8-1.7-2 2.4-4.6 3.6-7.7 3.6-2.2 0-3.9-.6-5.2-1.9-1.3-1.3-1.9-3-1.9-5.1 0-2.3.8-4.1 2.4-5.5 1.6-1.4 3.8-2.1 6.5-2.1.9 0 1.8.1 2.8.2 1 .1 2 .3 3.1.6v-1.9c0-2-.4-3.4-1.2-4.2-.8-.8-2.2-1.2-4.2-1.2-1 0-1.9.1-2.9.4-1 .2-1.9.5-2.9.9-.4.2-.7.3-1 .3-.5 0-.7-.4-.7-.9v-1.5c0-.5.1-.8.3-1 .2-.2.6-.4 1.1-.6 1-.5 2.2-.9 3.5-1.2 1.3-.3 2.7-.5 4.2-.5 3.2 0 5.5.7 7 2.2 1.4 1.5 2.1 3.8 2.1 6.8v9zm-10.7 4c.8 0 1.7-.1 2.6-.5.9-.4 1.7-.9 2.4-1.7.4-.5.7-1 .9-1.6.2-.6.3-1.4.3-2.3v-1.1c-.8-.2-1.5-.3-2.3-.4-.8-.1-1.6-.2-2.3-.2-1.6 0-2.8.3-3.6 1-.8.7-1.2 1.6-1.2 2.9 0 1.2.3 2 .9 2.6.5.8 1.4 1.3 2.3 1.3zm19.5 2.6c-.5 0-.9-.1-1.1-.3-.2-.2-.4-.5-.5-1l-5.5-18.2c-.1-.5-.2-.8-.2-1 0-.4.2-.6.6-.6h2.3c.5 0 .9.1 1.1.3.2.2.4.5.5 1l3.9 15.5 3.6-15.5c.1-.5.3-.8.5-1 .2-.2.6-.3 1.1-.3h1.9c.5 0 .9.1 1.1.3.2.2.4.5.5 1l3.7 15.7 4-15.7c.1-.5.3-.8.5-1 .2-.2.6-.3 1.1-.3h2.2c.4 0 .6.2.6.6 0 .1 0 .2-.1.4-.1.2-.1.4-.2.7l-5.7 18.2c-.1.5-.3.8-.5 1-.2.2-.6.3-1.1.3h-2c-.5 0-.9-.1-1.1-.3-.2-.2-.4-.5-.5-1l-3.6-14.9-3.5 14.9c-.1.5-.3.8-.5 1-.2.2-.6.3-1.1.3h-2zm30.4.6c-1.2 0-2.4-.1-3.5-.4-1.1-.3-2-.6-2.6-.9-.4-.2-.6-.4-.7-.7-.1-.3-.1-.5-.1-.7v-1.5c0-.5.2-.8.6-.8.2 0 .3 0 .5.1.2.1.4.2.6.3.9.4 1.8.7 2.8.9 1 .2 2 .3 3 .3 1.6 0 2.8-.3 3.7-.8.9-.5 1.3-1.3 1.3-2.3 0-.7-.2-1.2-.6-1.7-.4-.5-1.3-.9-2.5-1.3l-3.7-1.1c-1.9-.6-3.3-1.4-4.1-2.5-.8-1.1-1.2-2.3-1.2-3.5 0-1 .2-1.9.6-2.7.4-.8 1-1.5 1.7-2.1.7-.6 1.5-1 2.5-1.3 1-.3 2-.4 3.1-.4.6 0 1.1 0 1.7.1.6.1 1.1.2 1.6.3.5.1 1 .3 1.5.5.5.2.8.4 1.1.5.3.2.5.4.7.6.1.2.2.5.2.8v1.4c0 .5-.2.8-.6.8-.2 0-.5-.1-1-.3-.9-.4-2.4-.8-4.2-.8-1.4 0-2.5.2-3.3.7-.8.5-1.2 1.2-1.2 2.2 0 .7.2 1.2.7 1.7.5.5 1.4 1 2.8 1.4l3.6 1.1c1.8.6 3.2 1.4 3.9 2.4.8 1 1.1 2.2 1.1 3.4 0 1-.2 1.9-.6 2.8-.4.8-1 1.6-1.8 2.2-.8.6-1.7 1.1-2.7 1.4-1.2.3-2.4.5-3.7.5z" fill="#252F3E"/><path d="M70.7 55.9c-8.3 6.1-20.4 9.3-30.8 9.3-14.6 0-27.7-5.4-37.6-14.3-.8-.7-.1-1.7.9-1.1 10.7 6.2 23.9 10 37.6 10 9.2 0 19.3-1.9 28.6-5.8 1.4-.6 2.6 1 1.3 1.9z" fill="#FF9900"/><path d="M74.2 51.9c-1.1-1.4-7.2-.7-9.9-.3-.8.1-.9-.6-.2-1.1 4.8-3.4 12.8-2.4 13.7-1.3.9 1.1-.3 9.1-4.8 12.9-.7.6-1.4.3-1.1-.5 1.1-2.4 3.4-8.3 2.3-9.7z" fill="#FF9900"/></svg>`
    },
    {
      id:'gcp', name:'Google Cloud Platform', shortName:'GCP', color:'4285F4',
      status:'disconnected', tier:'cloud',
      description:'Compute Engine · GKE · Cloud Storage · BigQuery · Cloud Run & more',
      services:['Compute Engine','GKE Clusters','Cloud Storage','Cloud SQL','BigQuery','Cloud Run'],
      fields:[
        {key:'serviceAccount',label:'Service Account JSON',placeholder:'Paste your full service account key JSON here', type:'textarea'},
        {key:'projectId',     label:'Project ID (optional)',placeholder:'Auto-detected from JSON'},
        {key:'name',          label:'Display Name',         placeholder:'e.g. SRDN GCP Production'},
      ],
      quickActions:['List Compute Engine VMs','List GKE clusters','List Cloud Storage buckets','List Cloud SQL instances','List Cloud Functions','List Cloud Run services','List BigQuery datasets','List service accounts','Project info','Billing info'],
      chatApi:'/api/chat-gcp',
      icon:`<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><path d="M40.1 19.9l4.2-4.2.3-1.7C37.3 7.5 27.1 5 18.4 8.6 9.6 12.2 4 20.5 4 29.8c.2-.1 1.2-.2 1.2-.2l8.4-1.4s.4-.7.6-1.1c2.2-5.1 7.4-8.4 13.3-8.4 2.5 0 4.9.7 6.9 1.9l5.7.3z" fill="#EA4335"/><path d="M52.7 29.6c-.9-3.3-2.6-6.3-5.1-8.7l-7.5 7.5c2.1 1.7 3.4 4.3 3.4 7.2v.9c5 0 9.1 4.1 9.1 9.1s-4.1 9.1-9.1 9.1H34.1l-.9.9v5.5l.9.9H43.5c6.6.1 12.5-3.8 15.1-9.8 2.5-6 1-13-3.9-17.6z" fill="#4285F4"/><path d="M24.7 60H34l.1-9.1H24.7c-.7 0-1.3-.1-1.9-.4l-2.7.8-4.3 4.3-.4 2.7c2.6 1.1 5.4 1.7 8.3 1.7z" fill="#34A853"/><path d="M24.7 29.8C19.6 29.8 15.5 33.9 15.5 39s4.1 9.1 9.1 9.1c2.6 0 4.9-1.1 6.6-2.8l-7.2-6.3z" fill="#34A853"/><path d="M24.7 29.8c5 0 9.1 4.1 9.1 9.1 0 2.5-1 4.8-2.6 6.4L15.5 39c0-5.1 4.1-9.2 9.2-9.2z" fill="#FBBC05"/><path d="M15.5 39c0 2.8 1.3 5.3 3.3 6.9l-8 1.4-2.7-1.8c-.5-1-1.1-2.1-1.4-3.2L4 41l2 5.1 3.3 2.2 8.3-1.4c2.1 1.6 4.7 2.5 7.6 2.5 2.6 0 4.9-1.1 6.6-2.8l-6.3-7.6z" fill="#34A853"/><path d="M4.6 42.9c.7 2.3 2 4.4 3.7 6.2l4.3-4.3c-2-1.7-3.3-4.2-3.3-7H4.6c0 1.7.3 3.5 1 5.1l-1-5.1z" fill="#FBBC05"/><path d="M31.9 14.6c2.8.8 5.3 2.2 7.5 4.1l-7.5 7.5c-2-1.5-4.4-2.4-7.1-2.4-3.6 0-6.7 1.6-8.9 4.1l-8.4 1.4c2.4-7.5 9.4-12.9 17.5-12.9 2.4 0 4.7.5 6.9 1.2z" fill="#EA4335"/></svg>`
    },
    {
      id:'oracle', name:'Oracle Cloud', shortName:'OCI', color:'F80000',
      status:'coming_soon', tier:'cloud',
      description:'OCI Compute · Object Storage · Autonomous Database',
      services:[], fields:[], quickActions:[], chatApi:'/api/chat',
      icon:`<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="45" fill="none" stroke="#F80000" stroke-width="8"/><circle cx="50" cy="50" r="25" fill="#F80000"/></svg>`
    },
    {
      id:'onprem', name:'On-Premises', shortName:'On-Prem', color:'8B5CF6',
      status:'coming_soon', tier:'infra',
      description:'Datacenter Servers · VMware · SNMP · Local Infrastructure',
      services:[], fields:[], quickActions:[], chatApi:'/api/chat',
      icon:`<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="3" width="20" height="5" rx="1.5" fill="#8B5CF6" opacity="0.2" stroke="#8B5CF6" stroke-width="1.5"/><rect x="2" y="10" width="20" height="5" rx="1.5" fill="#8B5CF6" opacity="0.2" stroke="#8B5CF6" stroke-width="1.5"/><rect x="2" y="17" width="20" height="4" rx="1.5" fill="#8B5CF6" opacity="0.2" stroke="#8B5CF6" stroke-width="1.5"/><circle cx="18" cy="5.5" r="1.2" fill="#8B5CF6"/><circle cx="18" cy="12.5" r="1.2" fill="#8B5CF6"/><circle cx="18" cy="19" r="1.2" fill="#8B5CF6"/></svg>`
    },
    {
      id:'qualys', name:'Qualys', shortName:'Qualys', color:'E8202A',
      status:'coming_soon', tier:'security',
      description:'Vulnerability Management · Patch Compliance · VMDR',
      services:[], fields:[], quickActions:[], chatApi:'/api/chat',
      icon:`<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 2L4 6v6c0 5.25 3.45 10.15 8 11.5C16.55 22.15 20 17.25 20 12V6L12 2z" fill="#E8202A" opacity="0.15" stroke="#E8202A" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 7v5l3 3" stroke="#E8202A" stroke-width="2" stroke-linecap="round"/></svg>`
    },
    {
      id:'splunk', name:'Splunk', shortName:'Splunk', color:'FF6B35',
      status:'coming_soon', tier:'security',
      description:'Log Management · SIEM · Security Analytics',
      services:[], fields:[], quickActions:[], chatApi:'/api/chat',
      icon:`<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 6l8-3 8 3v6c0 4-3.5 7.5-8 9-4.5-1.5-8-5-8-9V6z" fill="#FF6B35" opacity="0.15" stroke="#FF6B35" stroke-width="1.5"/><path d="M9 12l2 2 4-4" stroke="#FF6B35" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    },
  ];

  let platforms       = $state(PLATFORMS.map(p=>({...p})));
  let activePlatform  = $state(null);
  let showPatchMaster = $state(false);   // ← NEW: inline PatchMaster state
  let activeView      = $state('dashboard');
  let selectedPortal  = $state(null);
  let darkMode        = $state(true);
  let currentPath     = $state('/');

  let connecting     = $state(false);
  let connectError   = $state('');
  let showConnectForm= $state(false);
  let connectingId   = $state('');
  let formValues     = $state({});
  let subscriptions  = $state([]);
  let selectedSub    = $state('');
  let infra          = $state([]);
  let knowledge      = $state([]);
  let conversations  = $state([]);
  let actions        = $state([]);
  let assessment     = $state(null);
  let memStats       = $state(null);
  let assessing      = $state(false);
  let trainCategory  = $state('general');
  let trainTitle     = $state('');
  let trainContent   = $state('');
  let trainPriority  = $state('normal');
  let trainSaving    = $state(false);
  let chatMessages   = $state([]);
  let chatInput      = $state('');
  let chatLoading    = $state(false);
  let chatBox        = $state(null);
  let agentSteps     = $state([]);
  let stepsFading    = $state(false);
  let toastMsg       = $state('');
  let toastType      = $state('success');
  let toastVisible   = $state(false);

  const ACTION_LABELS = {
    list_vms:'💻 Virtual Machines', list_aks_clusters:'☸️ AKS Clusters',
    list_app_services:'🌐 App Services', list_functions:'⚡ Functions',
    list_storage_accounts:'💾 Storage Accounts', list_vnets:'🌐 VNets',
    list_load_balancers:'⚖️ Load Balancers', list_firewalls:'🔥 Firewalls',
    list_sql_databases:'🗄️ SQL Databases', list_cosmos_accounts:'🌀 Cosmos DB',
    list_entra_users:'👥 Entra Users', list_entra_groups:'👥 Groups',
    list_defender_alerts:'🛡️ Defender Alerts', list_key_vaults:'🔑 Key Vaults',
    list_security_score:'📊 Security Score', list_data_factories:'🔗 Data Factories',
    list_iot_hubs:'📡 IoT Hubs', list_alerts:'🔔 Azure Alerts',
    get_vm_metrics:'📈 VM Metrics', check_vm_backup:'🔒 Backup Status',
    get_cost_breakdown:'💰 Cost Analysis', list_resource_groups:'📦 Resource Groups',
    list_ec2:'🖥️ EC2 Instances', list_s3:'💾 S3 Buckets',
    list_vpcs:'🌐 VPCs', list_rds:'🗄️ RDS Databases',
    list_lambda:'⚡ Lambda Functions', list_eks:'☸️ EKS Clusters',
    list_cloudwatch_alarms:'🔔 CloudWatch', list_iam_users:'👥 IAM Users',
    list_gce:'🖥️ Compute Engine', list_gke:'☸️ GKE Clusters',
    list_gcs:'💾 Cloud Storage', list_cloud_sql:'🗄️ Cloud SQL',
    list_cloud_functions:'⚡ Cloud Functions', list_cloud_run:'🏃 Cloud Run',
    list_bigquery:'📊 BigQuery', list_service_accounts:'🔐 Service Accounts',
  };

  let connectedCount = $derived(platforms.filter(p=>p.status==='connected').length);

  $effect(() => {
    if (chatBox && (chatMessages.length || chatLoading || agentSteps.length)) {
      setTimeout(()=>{ chatBox.scrollTop = chatBox.scrollHeight; }, 60);
    }
  });
  $effect(() => {
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
  });

  function showToast(msg, type='success') { toastMsg=msg; toastType=type; toastVisible=true; setTimeout(()=>toastVisible=false,3500); }
  function fmtDate(d) { if(!d) return '—'; return new Date(d).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}); }
  function priorityColor(p) { if(p==='critical') return '#f85149'; if(p==='high') return '#d29922'; return '#3fb950'; }
  function handleChatKey(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendChat();}}
  function toggleTheme() { darkMode = !darkMode; }

  onMount(async () => {
    document.documentElement.setAttribute('data-theme', 'dark');
    currentPath = window.location.pathname;
    try {
      const res = await fetch('/api/connect');
      const data = await res.json();
      for (const c of data) {
        const idx = platforms.findIndex(p=>p.id===c.platform);
        if (idx>=0) platforms[idx].status = c.status;
      }
    } catch {}
  });

  function openConnectForm(platformId) {
    const p = platforms.find(p=>p.id===platformId);
    if (!p || p.status==='coming_soon') return;
    connectingId=platformId; formValues={}; connectError=''; subscriptions=[]; selectedSub=''; showConnectForm=true;
  }

  async function connectPlatform() {
    connecting=true; connectError='';
    try {
      const res = await fetch('/api/connect', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({platform:connectingId, credentials:formValues})
      });
      const data = await res.json();
      if (!data.success) { connectError=data.error||'Connection failed'; connecting=false; return; }
      const idx = platforms.findIndex(p=>p.id===connectingId);
      if (idx>=0) platforms[idx].status='connected';
      if (data.subscriptions?.length>0) { subscriptions=data.subscriptions; selectedSub=formValues.subscriptionId||data.subscriptions[0].id; }
      showToast(`✅ Connected to ${platforms[idx]?.name||connectingId}!`);
      showConnectForm=false;
      openPlatform(connectingId);
    } catch(e) { connectError=e.message; }
    connecting=false;
  }

  async function openPlatform(platformId) {
    activePlatform=platforms.find(p=>p.id===platformId);
    showPatchMaster=false;
    activeView='dashboard'; chatMessages=[];
    await loadPlatformData(platformId);
  }

  async function loadPlatformData(platformId) {
    try {
      const [statsRes,kbRes,convsRes,actsRes,assessRes,infraRes] = await Promise.all([
        fetch(`/api/memory?type=stats&platform=${platformId}`).then(r=>r.json()),
        fetch(`/api/memory?type=knowledge&platform=${platformId}`).then(r=>r.json()),
        fetch(`/api/memory?type=conversations&platform=${platformId}`).then(r=>r.json()),
        fetch(`/api/memory?type=actions&platform=${platformId}`).then(r=>r.json()),
        fetch(`/api/memory?type=assessment&platform=${platformId}`).then(r=>r.json()),
        fetch(`/api/memory?type=infrastructure&platform=${platformId}`).then(r=>r.json()),
      ]);
      memStats=statsRes; knowledge=kbRes; conversations=convsRes; actions=actsRes; assessment=assessRes; infra=infraRes;
    } catch(e) { console.error('Load error:',e); }
  }

  async function runAssessment() {
    assessing=true;
    try {
      const res = await fetch('/api/assess',{
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({platform:activePlatform.id, subscriptionId:selectedSub||formValues.subscriptionId})
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      assessment=data; await loadPlatformData(activePlatform.id);
      showToast(`✅ Assessment complete — Score: ${data.score}/100`);
    } catch(e) { showToast(`❌ ${e.message}`,'error'); }
    assessing=false;
  }

  async function sendChat() {
    if (!chatInput.trim()) return;
    const msg = chatInput.trim(); chatInput='';
    chatMessages=[...chatMessages,{role:'user',content:msg}];
    chatLoading=true; agentSteps=[{icon:'🧠',text:'Loading context & memory...',done:true}]; stepsFading=false;
    const apiUrl = activePlatform?.chatApi || '/api/chat';
    try {
      const res = await fetch(apiUrl, {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({ messages:chatMessages.map(m=>({role:m.role,content:m.content})), platform:activePlatform?.id, subscriptionId:selectedSub||formValues.subscriptionId })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const reader = res.body.getReader(); const decoder = new TextDecoder();
      let buffer=''; let finalAnswer='';
      while (true) {
        const {done,value} = await reader.read(); if (done) break;
        buffer += decoder.decode(value,{stream:true});
        const lines = buffer.split('\n'); buffer = lines.pop();
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const event = JSON.parse(line.slice(6));
            if (event.type==='status') agentSteps=[...agentSteps,{icon:event.data.icon,text:event.data.text,done:true}];
            else if (event.type==='tool') agentSteps=[...agentSteps,{icon:'⚡',text:ACTION_LABELS[event.data.action]||`🔧 ${event.data.action}`,done:false}];
            else if (event.type==='answer') finalAnswer=event.data;
            else if (event.type==='error') finalAnswer=`❌ Error: ${event.data}`;
          } catch {}
        }
      }
      agentSteps=agentSteps.map(s=>({...s,done:true}));
      await new Promise(r=>setTimeout(r,800)); stepsFading=true; await new Promise(r=>setTimeout(r,450));
      chatMessages=[...chatMessages,{role:'assistant',content:finalAnswer||'No response.'}];
      loadPlatformData(activePlatform.id);
    } catch(e) {
      stepsFading=true; await new Promise(r=>setTimeout(r,300));
      chatMessages=[...chatMessages,{role:'assistant',content:`❌ Error: ${e.message}`}];
    }
    setTimeout(()=>{agentSteps=[];stepsFading=false;},300); chatLoading=false;
  }

  async function saveKnowledge() {
    if(!trainTitle.trim()||!trainContent.trim()) return; trainSaving=true;
    try {
      await fetch('/api/memory',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'add_knowledge',platform:activePlatform.id,category:trainCategory,title:trainTitle,content:trainContent,priority:trainPriority})});
      trainTitle=''; trainContent=''; await loadPlatformData(activePlatform.id); showToast('✅ Knowledge saved!');
    } catch(e){showToast('❌ Save failed','error');} trainSaving=false;
  }

  async function deleteKnowledge(id) {
    await fetch('/api/memory',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'delete_knowledge',id})});
    await loadPlatformData(activePlatform.id); showToast('🗑️ Deleted','error');
  }

  // Azure
  let vms     = $derived(infra.filter(i=>i.resource_type==='VM'));
  let vaults  = $derived(infra.filter(i=>i.resource_type==='BackupVault'));
  let storage = $derived(infra.filter(i=>i.resource_type==='Storage'));
  let rgs     = $derived(infra.filter(i=>i.resource_type==='ResourceGroup'));
  // AWS
  let ec2     = $derived(infra.filter(i=>i.resource_type==='EC2'));
  let s3      = $derived(infra.filter(i=>i.resource_type==='S3Bucket'));
  let rdsList = $derived(infra.filter(i=>i.resource_type==='RDS'));
  let lambdas = $derived(infra.filter(i=>i.resource_type==='Lambda'));
  let eksList = $derived(infra.filter(i=>i.resource_type==='EKS'));
  // GCP
  let gce     = $derived(infra.filter(i=>i.resource_type==='ComputeEngine'));
  let gke     = $derived(infra.filter(i=>i.resource_type==='GKE'));
  let gcsBkts = $derived(infra.filter(i=>i.resource_type==='CloudStorage'));
  let cloudSql= $derived(infra.filter(i=>i.resource_type==='CloudSQL'));
  let cloudRun= $derived(infra.filter(i=>i.resource_type==='CloudRun'));

  let primaryResources = $derived(
    activePlatform?.id === 'azure' ? vms :
    activePlatform?.id === 'aws'   ? ec2 :
    activePlatform?.id === 'gcp'   ? gce : []
  );
  let hasResources = $derived(
    activePlatform?.id === 'azure' ? vms.length > 0 :
    activePlatform?.id === 'aws'   ? (ec2.length > 0 || s3.length > 0 || rdsList.length > 0) :
    activePlatform?.id === 'gcp'   ? (gce.length > 0 || gke.length > 0 || gcsBkts.length > 0) :
    false
  );

  function getStatCards(pid) {
    if (pid === 'azure') return [
      {icon:'💻', num:vms.length,     label:'Virtual Machines', sub:`${vms.filter(v=>v.status?.toLowerCase()==='running').length} running`, color:'blue'},
      {icon:'📦', num:rgs.length,     label:'Resource Groups',  sub:'', color:'purple'},
      {icon:'🔒', num:vaults.length,  label:'Backup Vaults',    sub:'', color:'green'},
      {icon:'💾', num:storage.length, label:'Storage Accounts', sub:'', color:'orange'},
      {icon:'💬', num:memStats?.conversations||0, label:'Conversations', sub:'', color:'teal'},
    ];
    if (pid === 'aws') return [
      {icon:'🖥️',  num:ec2.length,     label:'EC2 Instances',  sub:`${ec2.filter(i=>i.status==='running').length} running`, color:'blue'},
      {icon:'💾',  num:s3.length,      label:'S3 Buckets',     sub:'', color:'orange'},
      {icon:'🗄️',  num:rdsList.length, label:'RDS Databases',  sub:'', color:'purple'},
      {icon:'⚡',  num:lambdas.length, label:'Lambda Fns',     sub:'', color:'yellow'},
      {icon:'☸️',  num:eksList.length, label:'EKS Clusters',   sub:'', color:'teal'},
    ];
    if (pid === 'gcp') return [
      {icon:'🖥️',  num:gce.length,     label:'Compute Engine', sub:`${gce.filter(i=>i.status==='RUNNING').length} running`, color:'blue'},
      {icon:'☸️',  num:gke.length,     label:'GKE Clusters',   sub:'', color:'teal'},
      {icon:'💾',  num:gcsBkts.length, label:'Cloud Storage',  sub:'', color:'orange'},
      {icon:'🗄️',  num:cloudSql.length,label:'Cloud SQL',      sub:'', color:'purple'},
      {icon:'🏃',  num:cloudRun.length, label:'Cloud Run',     sub:'', color:'green'},
    ];
    return [];
  }

  function primaryResourceLabel(pid) {
    if (pid === 'azure') return '💻 Virtual Machines';
    if (pid === 'aws')   return '🖥️ EC2 Instances';
    if (pid === 'gcp')   return '🖥️ Compute Engine';
    return '📦 Resources';
  }

  function isRunning(r, pid) {
    if (pid === 'azure') return r.status?.toLowerCase() === 'running';
    if (pid === 'aws')   return r.status === 'running';
    if (pid === 'gcp')   return r.status === 'RUNNING';
    return false;
  }
</script>

<div class="app" data-theme={darkMode?'dark':'light'}>

<!-- ══ GLOBAL TOP NAV ══════════════════════════════════════ -->
<header class="global-nav">
  <div class="nav-brand">
    <div class="nav-logo">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" fill="#3b82f6" stroke="#3b82f6" stroke-width="1" stroke-linejoin="round"/></svg>
    </div>
    <div>
      <div class="nav-brand-name">SRDN <span>Unified IT</span></div>
      <div class="nav-brand-sub">Intelligence Platform</div>
    </div>
  </div>
  <div class="nav-center">
    <div class="nav-pill">
      <span class="np-dot" class:green={connectedCount>0}></span>
      <span class="np-val">{connectedCount}</span>
      <span class="np-label">Connected</span>
    </div>
    <div class="nav-pill-div"></div>
    <div class="nav-pill">
      <span class="np-badge">Claude Sonnet</span>
      <span class="np-label">AI Engine</span>
    </div>
  </div>
  <div class="nav-right">
    <button class="theme-toggle" onclick={toggleTheme}>
      {#if darkMode}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
        <span>Light</span>
      {:else}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
        <span>Dark</span>
      {/if}
    </button>
    <div class="nav-avatar">R</div>
    <div class="nav-user-info">
      <div class="nav-user-name">Rupesh Sinha</div>
      <div class="nav-user-role">Administrator</div>
    </div>
  </div>
</header>

<div class="shell">
  <!-- ══ LEFT SIDEBAR ════════════════════════════════════ -->
  <aside class="left-sidebar">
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

    <div class="ls-section-label" style="margin-top:16px">🔌 Other</div>
    {#each platforms.filter(p=>p.tier!=='cloud') as p}
      <button class="ls-item ls-coming" disabled>
        <span class="ls-icon">{@html p.icon}</span>
        <span class="ls-label">{p.shortName}</span>
        <span class="ls-soon">Soon</span>
      </button>
    {/each}

    <!-- ── TOOLS ──────────────────────────────────────── -->
    <div class="ls-section-label" style="margin-top:16px">🔧 Tools</div>
    <button class="ls-item ls-tool" class:ls-active={showPatchMaster}
      onclick={() => { showPatchMaster=true; activePlatform=null; selectedPortal=null; }}>
      <span class="ls-icon">
        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="#3fb950" opacity="0.2" stroke="#3fb950" stroke-width="1.5" stroke-linejoin="round"/>
          <path d="M9 12l2 2 4-4" stroke="#3fb950" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </span>
      <span class="ls-label">PatchMaster</span>
      <span class="ls-live-dot"></span>
    </button>

    <div class="ls-footer">
      <div class="ls-footer-item"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>Credentials stored locally</div>
      <div class="ls-footer-item"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>Live API queries</div>
    </div>
  </aside>

  <!-- ══ MAIN AREA ════════════════════════════════════════ -->
  <main class="main-area">

    <!-- ─── PATCHMASTER INLINE ───────────────────────────── -->
    {#if showPatchMaster}
      <PatchMaster embedded={true} />

    {:else if activePlatform}
      <!-- ─── INNER TOPBAR ─────────────────────────────── -->
      <div class="inner-topbar">
        <div class="it-left">
          <button class="back-btn" onclick={()=>{activePlatform=null;selectedPortal=null;}}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M19 12H5M12 5l-7 7 7 7"/></svg>
            Back
          </button>
          <div class="it-divider"></div>
          <div class="it-icon">{@html activePlatform.icon}</div>
          <div>
            <div class="it-title">{activePlatform.name}</div>
            <div class="it-sub">Platform Dashboard</div>
          </div>
        </div>
        <nav class="tnav">
          {#each [['dashboard','📊','Dashboard'],['training','🧠','Training'],['memory','💾','Memory']] as [v,ic,label]}
            <button class="tnav-btn" class:active={activeView===v} onclick={()=>{activeView=v;if(v!=='dashboard')loadPlatformData(activePlatform.id);}}>
              <span>{ic}</span>{label}
            </button>
          {/each}
          <button class="tnav-btn tnav-agent" class:active={activeView==='agent'} onclick={()=>{activeView='agent';loadPlatformData(activePlatform.id);}}>
            <span class="agent-icon-wrap">
              <svg class="agent-svg" width="14" height="14" viewBox="0 0 24 24" fill="none">
                <circle class="ai-ring" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="1.4" stroke-dasharray="4 2.5"/>
                <circle class="ai-pulse1" cx="12" cy="12" r="6.5" stroke="currentColor" stroke-width="1" fill="none"/>
                <circle class="ai-pulse2" cx="12" cy="12" r="6.5" stroke="currentColor" stroke-width="1" fill="none"/>
                <circle class="ai-core" cx="12" cy="12" r="3" fill="currentColor"/>
                <line class="ai-scan" x1="2" y1="12" x2="22" y2="12" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
                <circle cx="12" cy="2" r="1.1" fill="currentColor" opacity="0.6"/>
                <circle cx="12" cy="22" r="1.1" fill="currentColor" opacity="0.6"/>
                <circle cx="2" cy="12" r="1.1" fill="currentColor" opacity="0.6"/>
                <circle cx="22" cy="12" r="1.1" fill="currentColor" opacity="0.6"/>
              </svg>
            </span>
            AI Agent
          </button>
        </nav>
        <div class="it-right">
          <button class="assess-btn" onclick={runAssessment} disabled={assessing}>
            {#if assessing}
              <span class="send-spinner" style="width:11px;height:11px;border-color:rgba(96,165,250,0.3);border-top-color:#60a5fa"></span>
              Scanning...
            {:else}
              🔍 Run Assessment
            {/if}
          </button>
          <div class="live-badge"><span class="live-dot"></span>Live</div>
        </div>
      </div>

      <!-- ─── PLATFORM CONTENT ──────────────────────────── -->
      <div class="platform-content">
        {#if activeView==='dashboard'}
          {#if assessment?.score !== undefined}
            <div class="assess-banner" class:good={assessment.score>=80} class:warn={assessment.score>=50&&assessment.score<80} class:bad={assessment.score<50}>
              <div class="assess-left">
                <span class="assess-label">Health Score</span>
                <span class="assess-score">{assessment.score}<span class="assess-max">/100</span></span>
              </div>
              <div class="assess-finding">{JSON.parse(assessment.findings||'[]')[0]||'All systems healthy'}</div>
              <div class="assess-badge" class:good={assessment.score>=80}>
                {assessment.score>=80?'Healthy':assessment.score>=50?'Warning':'Critical'}
              </div>
            </div>
          {/if}

          {#if !hasResources}
            <div class="platform-welcome">
              <div class="pw-icon">{@html activePlatform.icon}</div>
              <h2>{activePlatform.name} Connected</h2>
              <p>Run an <strong>Assessment</strong> to discover and inventory all your {activePlatform.shortName} resources. Then use the AI Agent to query them in plain English.</p>
              <div class="pw-services">
                {#each activePlatform.services||[] as svc}<span class="pw-tag">{svc}</span>{/each}
              </div>
              <div class="pw-actions">
                <button class="pw-cta primary" onclick={runAssessment} disabled={assessing}>
                  {assessing ? '⏳ Scanning...' : '🔍 Run Assessment'}
                </button>
                <button class="pw-cta secondary" onclick={()=>activeView='agent'}>Open AI Agent →</button>
              </div>
            </div>
          {:else}
            <div class="stats-grid">
              {#each getStatCards(activePlatform.id) as card}
                <div class="stat-card {card.color}">
                  <div class="stat-icon">{card.icon}</div>
                  <div class="stat-body">
                    <div class="stat-num">{card.num}</div>
                    <div class="stat-label">{card.label}</div>
                  </div>
                  {#if card.sub}<div class="stat-sub">{card.sub}</div>{/if}
                </div>
              {/each}
            </div>

            <div class="two-col">
              <div class="panel">
                <div class="panel-hdr">
                  <span>{primaryResourceLabel(activePlatform.id)}</span>
                  <span class="panel-count">{primaryResources.length}</span>
                </div>
                {#if primaryResources.length===0}
                  <div class="empty-state"><div class="empty-icon">🔍</div><p>No resources discovered yet</p></div>
                {:else}
                  <div class="vm-list">
                    {#each primaryResources as r}
                      <div class="vm-row">
                        <div class="vm-dot" class:running={isRunning(r, activePlatform.id)} class:stopped={!isRunning(r, activePlatform.id)}></div>
                        <div class="vm-info">
                          <div class="vm-name">{r.name}</div>
                          <div class="vm-meta">{r.size||'—'} · {r.location||'—'}</div>
                        </div>
                        <span class="vm-badge" class:badge-run={isRunning(r, activePlatform.id)} class:badge-stop={!isRunning(r, activePlatform.id)}>{r.status}</span>
                      </div>
                    {/each}
                  </div>
                {/if}
              </div>
              <div class="panel">
                <div class="panel-hdr"><span>🧠 Agent Knowledge</span><span class="panel-count">{knowledge.length}</span></div>
                {#if knowledge.length===0}
                  <div class="empty-state"><div class="empty-icon">📚</div><p>Go to Training to teach the agent about your infrastructure</p></div>
                {:else}
                  {#each knowledge.slice(0,6) as k}
                    <div class="know-row">
                      <span class="priority-pill" style="background:{priorityColor(k.priority)}20;color:{priorityColor(k.priority)}">{k.priority}</span>
                      <div class="know-info"><div class="know-title">{k.title}</div><div class="know-body">{k.content.substring(0,60)}{k.content.length>60?'...':''}</div></div>
                    </div>
                  {/each}
                {/if}
              </div>
            </div>
          {/if}

        {:else if activeView==='agent'}
          <div class="agent-layout">
            <aside class="agent-qa">
              <div class="qa-label">Quick Actions</div>
              {#each (activePlatform.quickActions||[]) as q}
                <button class="quick-btn" onclick={()=>{chatInput=q;sendChat();}}>{q}</button>
              {/each}
            </aside>
            <div class="chat-area">
              <div class="chat-messages" bind:this={chatBox}>
                {#if chatMessages.length===0 && agentSteps.length===0}
                  <div class="chat-welcome">
                    <div class="cw-avatar">{@html activePlatform.icon}</div>
                    <h3>AI Agent · {activePlatform.shortName}</h3>
                    <p>Ask anything in plain English. I have live access to your {activePlatform.name} infrastructure and remember our conversation history.</p>
                    <div class="cw-chips">
                      {#each (activePlatform.quickActions||[]).slice(0,4) as q}
                        <button class="cw-chip" onclick={()=>{chatInput=q;sendChat();}}>{q}</button>
                      {/each}
                    </div>
                  </div>
                {/if}
                {#each chatMessages as msg}
                  <div class="msg" class:user={msg.role==='user'} class:ai={msg.role==='assistant'}>
                    {#if msg.role==='assistant'}<div class="msg-av ai-av">{@html activePlatform.icon}</div>{/if}
                    <div class="msg-bubble">{msg.content}</div>
                    {#if msg.role==='user'}<div class="msg-av user-av">R</div>{/if}
                  </div>
                {/each}
                {#if chatLoading || agentSteps.length > 0}
                  <div class="msg ai">
                    <div class="msg-av ai-av">{@html activePlatform.icon}</div>
                    <div class="activity-panel" class:fading={stepsFading}>
                      <div class="ap-header">
                        {#if chatLoading && !stepsFading}<span class="ap-pulse"></span><span class="ap-title">Agent working</span>
                        {:else}<span class="ap-done">✓</span><span class="ap-title">Complete</span>{/if}
                      </div>
                      {#each agentSteps as step}
                        <div class="ap-step"><span class="ap-step-icon">{step.icon||'✅'}</span><span class="ap-step-text">{step.text}</span></div>
                      {/each}
                      {#if chatLoading && !stepsFading}
                        <div class="ap-step running"><span class="ap-spinner"></span><span class="ap-step-text">Querying {activePlatform.shortName} API...</span></div>
                      {/if}
                    </div>
                  </div>
                {/if}
              </div>
              <div class="chat-input-wrap">
                <textarea bind:value={chatInput} onkeydown={handleChatKey} placeholder="Ask anything about {activePlatform.name}..." rows="2" class="chat-input" disabled={chatLoading}></textarea>
                <button class="send-btn" onclick={sendChat} disabled={chatLoading||!chatInput.trim()}>
                  {#if chatLoading}<span class="send-spinner"></span>
                  {:else}<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg>{/if}
                </button>
              </div>
            </div>
          </div>

        {:else if activeView==='training'}
          <div class="training-layout">
            <div class="train-form panel">
              <div class="panel-hdr"><span>➕ Add Knowledge</span></div>
              <div class="form-row-2">
                <div class="fg"><label>Category</label><select bind:value={trainCategory}><option value="general">General</option><option value="vm_info">VM / Instance Info</option><option value="policy">Policy</option><option value="contact">Contact</option><option value="architecture">Architecture</option><option value="client">Client Info</option></select></div>
                <div class="fg"><label>Priority</label><select bind:value={trainPriority}><option value="normal">Normal</option><option value="high">High</option><option value="critical">Critical</option></select></div>
              </div>
              <div class="fg"><label>Title</label><input bind:value={trainTitle} placeholder="e.g. ERPAPP is the production ERP system"></div>
              <div class="fg"><label>Content</label><textarea bind:value={trainContent} rows="4" placeholder="Details the agent should know..."></textarea></div>
              <button class="btn-primary" onclick={saveKnowledge} disabled={trainSaving||!trainTitle.trim()||!trainContent.trim()}>{trainSaving?'Saving...':'💾 Save to Agent Memory'}</button>
            </div>
            <div class="know-list">
              <div class="section-label">Knowledge Base · {knowledge.length} entries</div>
              {#each knowledge as k}
                <div class="know-card">
                  <div class="kc-top">
                    <span class="kc-priority" style="background:{priorityColor(k.priority)}15;color:{priorityColor(k.priority)}">{k.priority}</span>
                    <span class="kc-cat">{k.category}</span>
                    <span class="kc-title">{k.title}</span>
                    <button class="kc-del" onclick={()=>deleteKnowledge(k.id)}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6M10 11v6M14 11v6M9 6V4h6v2"/></svg></button>
                  </div>
                  <div class="kc-body">{k.content}</div>
                  <div class="kc-date">{fmtDate(k.created_at)}</div>
                </div>
              {/each}
              {#if knowledge.length===0}<div class="empty-state"><div class="empty-icon">📚</div><p>No entries yet.</p></div>{/if}
            </div>
          </div>

        {:else if activeView==='memory'}
          <div class="mem-stats-row">
            {#each [[memStats?.infrastructure||0,'Resources','📡'],[memStats?.knowledge||0,'Knowledge','🧠'],[memStats?.conversations||0,'Conversations','💬'],[memStats?.actions||0,'Actions','⚡']] as [n,l,ic]}
              <div class="mem-stat"><div class="mem-stat-icon">{ic}</div><div class="mem-stat-num">{n}</div><div class="mem-stat-label">{l}</div></div>
            {/each}
          </div>
          <div class="section-label" style="margin-top:24px">Recent Conversations</div>
          {#each [...conversations].reverse().slice(0,10) as c}
            <div class="conv-card"><div class="conv-date">{fmtDate(c.created_at)}</div><div class="conv-u">👤 {c.user_message}</div><div class="conv-a">🤖 {c.agent_response.substring(0,200)}{c.agent_response.length>200?'...':''}</div></div>
          {/each}
          {#if conversations.length===0}<div class="empty-state"><div class="empty-icon">💬</div><p>No conversations yet.</p></div>{/if}
          <div class="section-label" style="margin-top:24px">Actions Log</div>
          {#each actions.slice(0,20) as a}
            <div class="act-row"><span class="act-type">{a.action_type}</span><span class="act-desc">{a.description}</span><span class="act-status" class:ok={a.status==='success'} class:fail={a.status==='failed'}>{a.status}</span><span class="act-date">{fmtDate(a.created_at)}</span></div>
          {/each}
          {#if actions.length===0}<div class="empty-state"><div class="empty-icon">⚡</div><p>No actions logged yet.</p></div>{/if}
        {/if}
      </div>

    {:else}
      <!-- ─── LANDING ────────────────────────────────────── -->
      <div class="landing-area">
        <div class="landing-header">
          <h1>Connect Your IT Infrastructure</h1>
          <p>Select a platform from the sidebar to connect it and start querying with AI.</p>
          <div class="landing-stats">
            <div class="lst-item"><span class="lst-num">{connectedCount}/7</span><span class="lst-label">Platforms</span></div>
            <div class="lst-div"></div>
            <div class="lst-item"><span class="lst-num">100%</span><span class="lst-label">Live Data</span></div>
            <div class="lst-div"></div>
            <div class="lst-item"><span class="lst-num">~30s</span><span class="lst-label">Avg Response</span></div>
          </div>
        </div>

        {#if selectedPortal}
          {@const sp = platforms.find(p=>p.id===selectedPortal)}
          <div class="detail-pane">
            <div class="dp-header" style="border-top:3px solid #{sp?.color}">
              <div class="dp-icon">{@html sp?.icon}</div>
              <div class="dp-info">
                <div class="dp-name">{sp?.name}</div>
                <div class="dp-desc">{sp?.description}</div>
              </div>
              {#if sp?.status==='connected'}<div class="dp-badge connected"><span class="cc-dot"></span>Connected</div>
              {:else if sp?.status==='coming_soon'}<div class="dp-badge coming">Coming Soon</div>
              {:else}<div class="dp-badge disconnected">Not Connected</div>{/if}
            </div>
            {#if sp?.services?.length > 0}
              <div class="dp-services-label">Available Services</div>
              <div class="dp-services">{#each sp.services as svc}<span class="dp-svc">{svc}</span>{/each}</div>
            {/if}
            {#if sp?.quickActions?.length > 0}
              <div class="dp-services-label">Example Queries</div>
              <div class="dp-queries">
                {#each sp.quickActions.slice(0,5) as q}
                  <div class="dp-query"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>{q}</div>
                {/each}
              </div>
            {/if}
            <div class="dp-actions">
              {#if sp?.status==='connected'}
                <button class="dp-btn primary" onclick={()=>openPlatform(sp.id)}>Open Dashboard →</button>
              {:else if sp?.status!=='coming_soon'}
                <button class="dp-btn primary" onclick={()=>openConnectForm(sp.id)}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"/></svg>
                  Connect Platform
                </button>
              {:else}
                <button class="dp-btn disabled" disabled>Coming Soon</button>
              {/if}
            </div>
          </div>
        {:else}
          <div class="platform-overview">
            <div class="po-section-title">☁️ Cloud Platforms</div>
            {#each platforms.filter(p=>p.tier==='cloud') as p}
              <div class="po-row" class:po-connected={p.status==='connected'} class:po-coming={p.status==='coming_soon'}
                onclick={()=>{selectedPortal=p.id;if(p.status==='connected')openPlatform(p.id);else if(p.status!=='coming_soon')openConnectForm(p.id);}}>
                <div class="po-icon">{@html p.icon}</div>
                <div class="po-info"><div class="po-name">{p.name}</div><div class="po-desc">{p.description}</div></div>
                <div class="po-right">
                  {#if p.status==='connected'}
                    <span class="po-badge connected"><span class="cc-dot"></span>Connected</span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" class="po-arrow"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                  {:else if p.status==='coming_soon'}
                    <span class="po-badge coming">Soon</span>
                  {:else}
                    <span class="po-badge disconnected">Connect</span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" class="po-arrow"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                  {/if}
                </div>
              </div>
            {/each}
            <div class="po-section-title" style="margin-top:24px">🔌 Integrations</div>
            {#each platforms.filter(p=>p.tier!=='cloud') as p}
              <div class="po-row po-coming">
                <div class="po-icon">{@html p.icon}</div>
                <div class="po-info"><div class="po-name">{p.name}</div><div class="po-desc">{p.description}</div></div>
                <span class="po-badge coming">Soon</span>
              </div>
            {/each}
          </div>
        {/if}

        <div class="landing-footer">
          <div class="lf-item"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>Credentials stored locally</div>
          <div class="lf-item"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>Always live data</div>
          <div class="lf-item"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>Powered by Claude AI</div>
        </div>
      </div>
    {/if}
  </main>
</div>

<!-- ══ CONNECT MODAL ═════════════════════════════════════ -->
{#if showConnectForm}
  {@const p = platforms.find(pl=>pl.id===connectingId)}
  <div class="modal-overlay" onclick={()=>showConnectForm=false}>
    <div class="modal" onclick={(e)=>e.stopPropagation()}>
      <div class="modal-header">
        <div class="modal-platform-icon">{@html p?.icon}</div>
        <div class="modal-platform-info">
          <div class="modal-title">Connect {p?.name}</div>
          <div class="modal-sub">Credentials stored locally — never sent to third parties</div>
        </div>
        <button class="modal-close" onclick={()=>showConnectForm=false}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6L6 18M6 6l12 12"/></svg></button>
      </div>
      <div class="modal-body">
        {#each p?.fields||[] as field}
          <div class="fg">
            <label>{field.label}</label>
            {#if field.type==='textarea'}
              <textarea rows="6" placeholder={field.placeholder} value={formValues[field.key]||''} oninput={(e)=>formValues={...formValues,[field.key]:e.target.value}} style="font-family:monospace;font-size:11px;line-height:1.5"></textarea>
            {:else}
              <input type={field.type||'text'} placeholder={field.placeholder} value={formValues[field.key]||''} oninput={(e)=>formValues={...formValues,[field.key]:e.target.value}}>
            {/if}
          </div>
        {/each}
        {#if connectError}<div class="error-box"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>{connectError}</div>{/if}
        {#if subscriptions.length>0}
          <div class="fg"><label>Select Subscription</label>
            <select bind:value={selectedSub}>{#each subscriptions as sub}<option value={sub.id}>{sub.name} ({sub.id})</option>{/each}</select>
          </div>
        {/if}
      </div>
      <div class="modal-footer">
        <button class="btn-ghost" onclick={()=>showConnectForm=false}>Cancel</button>
        <button class="btn-primary" onclick={connectPlatform} disabled={connecting}>
          {#if connecting}<span class="send-spinner"></span> Verifying...{:else}Connect & Verify{/if}
        </button>
      </div>
    </div>
  </div>
{/if}

{#if toastVisible}
  <div class="toast" class:toast-success={toastType==='success'} class:toast-error={toastType==='error'}>{toastMsg}</div>
{/if}

</div>

<style>
  :global([data-theme='dark']) {
    --bg:#060b14;--bg2:#0a1020;--bg3:#0d1829;--bg4:#111827;
    --border:#1e293b;--border2:#334155;
    --text:#f1f5f9;--text2:#cbd5e1;--text3:#94a3b8;--text4:#64748b;--text5:#475569;
    --accent:#3b82f6;--accent-bg:#1d4ed820;--accent-t:#60a5fa;
    --connected-bg:#0a1f14;--connected-border:#166534;
    --modal-bg:#0d1829;--shadow:rgba(0,0,0,0.6);
  }
  :global([data-theme='light']) {
    --bg:#f0f4f8;--bg2:#ffffff;--bg3:#f8fafc;--bg4:#e2e8f0;
    --border:#cbd5e1;--border2:#94a3b8;
    --text:#0f172a;--text2:#1e293b;--text3:#334155;--text4:#475569;--text5:#64748b;
    --accent:#2563eb;--accent-bg:#dbeafe;--accent-t:#1d4ed8;
    --connected-bg:#f0fdf4;--connected-border:#16a34a;
    --modal-bg:#ffffff;--shadow:rgba(0,0,0,0.15);
  }
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
  :global(*){box-sizing:border-box;margin:0;padding:0;}
  :global(body){font-family:'Inter',sans-serif;background:var(--bg);color:var(--text2);min-height:100vh;line-height:1.5;transition:background 0.25s,color 0.25s;}
  :global(::selection){background:#3b82f630;}
  .app{min-height:100vh;display:flex;flex-direction:column;background:var(--bg);}

  .global-nav{height:56px;background:var(--bg2);border-bottom:1px solid var(--border);display:flex;align-items:center;padding:0 20px;gap:16px;position:sticky;top:0;z-index:200;flex-shrink:0;transition:background 0.25s,border-color 0.25s;}
  .nav-brand{display:flex;align-items:center;gap:10px;}
  .nav-logo{width:32px;height:32px;background:linear-gradient(135deg,#1e40af,#3b82f6);border-radius:8px;display:flex;align-items:center;justify-content:center;flex-shrink:0;}
  .nav-brand-name{font-size:14px;font-weight:800;color:var(--text);letter-spacing:-.3px;white-space:nowrap;}
  .nav-brand-name span{color:var(--accent);}
  .nav-brand-sub{font-size:9px;color:var(--text4);font-weight:600;text-transform:uppercase;letter-spacing:.08em;}
  .nav-center{display:flex;align-items:center;gap:12px;margin:0 auto;}
  .nav-pill{display:flex;align-items:center;gap:6px;}
  .np-dot{width:7px;height:7px;border-radius:50%;background:var(--border2);}
  .np-dot.green{background:#22c55e;box-shadow:0 0 8px #22c55e60;}
  .np-val{font-size:16px;font-weight:800;color:var(--text);}
  .np-label{font-size:11px;color:var(--text4);font-weight:500;}
  .nav-pill-div{width:1px;height:16px;background:var(--border);}
  .np-badge{background:var(--accent-bg);color:var(--accent-t);font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;}
  .nav-right{display:flex;align-items:center;gap:10px;margin-left:auto;}
  .nav-avatar{width:30px;height:30px;background:linear-gradient(135deg,#1d4ed8,#7c3aed);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:#fff;flex-shrink:0;}
  .nav-user-name{font-size:12px;font-weight:700;color:var(--text);}
  .nav-user-role{font-size:10px;color:var(--text4);}
  .theme-toggle{display:flex;align-items:center;gap:6px;background:var(--bg3);border:1px solid var(--border);border-radius:8px;padding:5px 12px;font-family:'Inter',sans-serif;font-size:12px;font-weight:600;color:var(--text3);cursor:pointer;transition:all 0.15s;}
  .theme-toggle:hover{background:var(--bg4);color:var(--text);border-color:var(--border2);}

  .shell{display:flex;flex:1;min-height:0;height:calc(100vh - 56px);}

  .left-sidebar{width:200px;flex-shrink:0;background:var(--bg2);border-right:1px solid var(--border);display:flex;flex-direction:column;padding:16px 10px 12px;overflow-y:auto;transition:background 0.25s,border-color 0.25s;}
  .ls-section-label{font-size:9px;font-weight:700;color:var(--text4);text-transform:uppercase;letter-spacing:.1em;padding:0 6px;margin-bottom:6px;}
  .ls-item{display:flex;align-items:center;gap:8px;padding:7px 8px;border-radius:8px;border:none;background:transparent;cursor:pointer;width:100%;text-align:left;transition:all 0.14s;text-decoration:none;}
  .ls-item:hover:not(:disabled){background:var(--bg4);}
  .ls-active{background:var(--accent-bg) !important;}
  .ls-connected{border-left:2px solid #22c55e !important;}
  .ls-coming{opacity:0.5;cursor:not-allowed !important;}
  .ls-icon{width:22px;height:22px;flex-shrink:0;display:flex;align-items:center;justify-content:center;}
  .ls-icon :global(svg){width:100%;height:100%;}
  .ls-label{font-size:12px;font-weight:600;color:var(--text3);flex:1;white-space:nowrap;}
  .ls-active .ls-label{color:var(--accent-t);}
  .ls-status-dot{width:6px;height:6px;border-radius:50%;flex-shrink:0;}
  .ls-status-dot.connected{background:#22c55e;box-shadow:0 0 6px #22c55e60;}
  .ls-status-dot.disconnected{background:var(--border2);}
  .ls-soon{font-size:8px;font-weight:700;background:var(--bg4);color:var(--text4);padding:2px 5px;border-radius:4px;flex-shrink:0;}

  /* PatchMaster tool item */
  .ls-tool{border-left:2px solid #3fb950 !important;}
  .ls-tool .ls-label{color:#3fb950;}
  .ls-tool.ls-active .ls-label{color:#3fb950;}
  .ls-live-dot{width:6px;height:6px;border-radius:50%;background:#3fb950;box-shadow:0 0 6px #3fb95070;animation:blink 2s ease-in-out infinite;flex-shrink:0;}
  @keyframes blink{0%,100%{opacity:1}50%{opacity:.3}}

  .ls-footer{margin-top:auto;padding-top:12px;border-top:1px solid var(--border);}
  .ls-footer-item{display:flex;align-items:center;gap:5px;font-size:10px;color:var(--text4);padding:3px 6px;line-height:1.4;}
  .ls-footer-item :global(svg){flex-shrink:0;color:var(--text4);}

  .main-area{flex:1;display:flex;flex-direction:column;min-width:0;overflow-y:auto;background:var(--bg);transition:background 0.25s;}

  .inner-topbar{display:flex;align-items:center;gap:12px;padding:0 24px;height:52px;background:var(--bg2);border-bottom:1px solid var(--border);flex-shrink:0;position:sticky;top:0;z-index:100;transition:background 0.25s,border-color 0.25s;}
  .it-left{display:flex;align-items:center;gap:10px;margin-right:auto;}
  .back-btn{display:flex;align-items:center;gap:5px;background:var(--bg3);color:var(--text3);border:1px solid var(--border);border-radius:7px;padding:5px 11px;font-family:'Inter',sans-serif;font-size:12px;cursor:pointer;transition:all 0.14s;}
  .back-btn:hover{color:var(--text);background:var(--bg4);}
  .it-divider{width:1px;height:24px;background:var(--border);}
  .it-icon{width:26px;height:26px;border-radius:7px;background:var(--bg4);padding:4px;border:1px solid var(--border);}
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
  .assess-btn{display:flex;align-items:center;gap:6px;background:var(--accent-bg);color:var(--accent-t);border:1px solid var(--accent-bg);border-radius:7px;padding:6px 13px;font-family:'Inter',sans-serif;font-size:11px;font-weight:600;cursor:pointer;transition:all 0.14s;}
  .assess-btn:hover{background:var(--accent);color:#fff;}
  .assess-btn:disabled{opacity:0.5;cursor:not-allowed;}
  .live-badge{display:flex;align-items:center;gap:5px;background:var(--connected-bg);color:#4ade80;border:1px solid var(--connected-border);padding:4px 10px;border-radius:999px;font-size:10px;font-weight:700;}
  .live-dot{width:5px;height:5px;border-radius:50%;background:#4ade80;animation:blink 2s ease-in-out infinite;}

  .platform-content{flex:1;padding:24px;overflow-y:auto;}

  .assess-banner{border-radius:10px;padding:14px 18px;margin-bottom:20px;display:flex;align-items:center;gap:16px;border:1px solid;}
  .assess-banner.good{background:#0a1f1440;border-color:#14532d;}.assess-banner.warn{background:#1a110040;border-color:#713f12;}.assess-banner.bad{background:#1a050540;border-color:#7f1d1d;}
  .assess-left{display:flex;flex-direction:column;}
  .assess-label{font-size:10px;color:var(--text4);font-weight:600;text-transform:uppercase;letter-spacing:.06em;}
  .assess-score{font-size:26px;font-weight:800;color:var(--text);line-height:1;}
  .assess-max{font-size:13px;color:var(--text4);}
  .assess-finding{flex:1;font-size:12px;color:var(--text3);}
  .assess-badge{padding:3px 10px;border-radius:999px;font-size:11px;font-weight:700;}
  .assess-badge.good{background:#14532d;color:#4ade80;}.assess-badge:not(.good){background:#7f1d1d20;color:#f87171;}

  .platform-welcome{text-align:center;padding:52px 24px;}
  .pw-icon{width:68px;height:68px;border-radius:16px;background:var(--bg4);padding:13px;margin:0 auto 18px;border:1px solid var(--border);}
  .pw-icon :global(svg){width:100%;height:100%;}
  .platform-welcome h2{font-size:20px;font-weight:800;color:var(--text);margin-bottom:8px;}
  .platform-welcome p{font-size:13px;color:var(--text4);max-width:420px;margin:0 auto 20px;line-height:1.7;}
  .pw-services{display:flex;flex-wrap:wrap;gap:7px;justify-content:center;margin-bottom:24px;}
  .pw-tag{font-size:11px;padding:4px 10px;background:var(--bg4);color:var(--text3);border-radius:7px;border:1px solid var(--border);}
  .pw-actions{display:flex;gap:10px;justify-content:center;}
  .pw-cta{padding:10px 22px;border-radius:9px;font-family:'Inter',sans-serif;font-size:13px;font-weight:700;cursor:pointer;border:none;transition:opacity 0.14s;}
  .pw-cta.primary{background:var(--accent);color:#fff;}
  .pw-cta.primary:hover:not(:disabled){opacity:0.85;}
  .pw-cta.primary:disabled{opacity:0.5;cursor:not-allowed;}
  .pw-cta.secondary{background:var(--bg4);color:var(--text3);border:1px solid var(--border);}
  .pw-cta.secondary:hover{background:var(--bg3);color:var(--text);}

  .stats-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin-bottom:20px;}
  .stat-card{background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:8px;position:relative;overflow:hidden;transition:background 0.25s,border-color 0.25s;}
  .stat-card::after{content:'';position:absolute;top:0;left:0;right:0;height:2px;}
  .stat-card.blue::after{background:#3b82f6;}.stat-card.purple::after{background:#7c3aed;}.stat-card.green::after{background:#16a34a;}
  .stat-card.orange::after{background:#ea580c;}.stat-card.teal::after{background:#0891b2;}.stat-card.yellow::after{background:#d97706;}
  .stat-icon{font-size:18px;}
  .stat-body{display:flex;flex-direction:column;}
  .stat-num{font-size:26px;font-weight:800;color:var(--text);line-height:1;}
  .stat-label{font-size:10px;color:var(--text4);font-weight:600;text-transform:uppercase;letter-spacing:.04em;margin-top:3px;}
  .stat-sub{font-size:10px;color:var(--text5);}

  .two-col{display:grid;grid-template-columns:1fr 1fr;gap:14px;}
  .panel{background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:18px;transition:background 0.25s,border-color 0.25s;}
  .panel-hdr{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;font-size:12px;font-weight:700;color:var(--text);}
  .panel-count{background:var(--bg4);color:var(--text4);font-size:10px;padding:2px 7px;border-radius:999px;}
  .vm-list{display:flex;flex-direction:column;gap:1px;}
  .vm-row{display:flex;align-items:center;gap:9px;padding:8px 8px;border-radius:7px;transition:background 0.1s;}
  .vm-row:hover{background:var(--bg4);}
  .vm-dot{width:7px;height:7px;border-radius:50%;flex-shrink:0;}
  .vm-dot.running{background:#22c55e;box-shadow:0 0 6px #22c55e40;}.vm-dot.stopped{background:#f87171;}
  .vm-info{flex:1;}.vm-name{font-size:12px;font-weight:600;color:var(--text2);}.vm-meta{font-size:10px;color:var(--text5);margin-top:1px;}
  .vm-badge{font-size:9px;font-weight:700;padding:2px 7px;border-radius:5px;}
  .badge-run{background:#14532d20;color:#4ade80;}.badge-stop{background:#7f1d1d20;color:#f87171;}
  .know-row{display:flex;align-items:flex-start;gap:9px;padding:8px 0;border-bottom:1px solid var(--border);}
  .know-row:last-child{border-bottom:none;}
  .priority-pill{font-size:9px;font-weight:700;padding:2px 7px;border-radius:999px;flex-shrink:0;}
  .know-info{flex:1;}.know-title{font-size:11px;font-weight:600;color:var(--text2);}.know-body{font-size:10px;color:var(--text5);margin-top:1px;}

  .agent-layout{display:grid;grid-template-columns:190px 1fr;gap:14px;height:calc(100vh - 180px);padding:20px;}
  .agent-qa{background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:12px;overflow-y:auto;transition:background 0.25s,border-color 0.25s;}
  .qa-label{font-size:9px;font-weight:700;color:var(--text4);text-transform:uppercase;letter-spacing:.08em;margin-bottom:8px;}
  .quick-btn{display:block;width:100%;text-align:left;background:var(--bg4);border:1px solid var(--border);border-radius:7px;padding:8px 10px;color:var(--text4);font-family:'Inter',sans-serif;font-size:10px;cursor:pointer;margin-bottom:4px;transition:all 0.14s;line-height:1.4;}
  .quick-btn:hover{background:var(--border);color:var(--text2);}
  .chat-area{background:var(--bg2);border:1px solid var(--border);border-radius:10px;display:flex;flex-direction:column;overflow:hidden;transition:background 0.25s,border-color 0.25s;}
  .chat-messages{flex:1;overflow-y:auto;padding:20px;display:flex;flex-direction:column;gap:14px;scroll-behavior:smooth;}
  .chat-welcome{text-align:center;padding:40px 20px;margin:auto;}
  .cw-avatar{width:56px;height:56px;border-radius:14px;background:var(--bg4);padding:10px;margin:0 auto 14px;border:1px solid var(--border);}
  .cw-avatar :global(svg){width:100%;height:100%;}
  .chat-welcome h3{font-size:16px;font-weight:700;color:var(--text);margin-bottom:5px;}
  .chat-welcome p{font-size:12px;color:var(--text4);max-width:340px;margin:0 auto 16px;line-height:1.6;}
  .cw-chips{display:flex;flex-wrap:wrap;gap:7px;justify-content:center;}
  .cw-chip{background:var(--bg4);border:1px solid var(--border);color:var(--text4);border-radius:999px;padding:5px 12px;font-family:'Inter',sans-serif;font-size:11px;cursor:pointer;transition:all 0.14s;}
  .cw-chip:hover{background:var(--border);color:var(--text2);}
  .msg{display:flex;gap:9px;align-items:flex-start;}
  .msg.user{flex-direction:row-reverse;}
  .msg-av{width:28px;height:28px;border-radius:8px;flex-shrink:0;display:flex;align-items:center;justify-content:center;}
  .ai-av{background:var(--bg4);border:1px solid var(--border);padding:5px;}
  .ai-av :global(svg){width:100%;height:100%;}
  .user-av{background:linear-gradient(135deg,#1d4ed8,#7c3aed);font-size:11px;font-weight:700;color:#fff;}
  .msg-bubble{background:var(--bg4);border:1px solid var(--border);border-radius:10px;padding:10px 14px;font-size:12px;color:var(--text2);line-height:1.7;max-width:80%;white-space:pre-wrap;transition:background 0.25s,border-color 0.25s;}
  .msg.user .msg-bubble{background:var(--accent-bg);border-color:var(--accent-bg);color:var(--accent-t);}
  .activity-panel{background:var(--bg);border:1px solid var(--accent-bg);border-radius:10px;padding:12px 14px;min-width:240px;max-width:380px;transition:opacity 0.45s ease,transform 0.45s ease,background 0.25s;}
  .activity-panel.fading{opacity:0;transform:translateY(-4px);}
  .ap-header{display:flex;align-items:center;gap:7px;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--border);}
  .ap-title{font-size:10px;font-weight:700;color:var(--accent-t);text-transform:uppercase;letter-spacing:.06em;}
  .ap-pulse{width:7px;height:7px;background:#3b82f6;border-radius:50%;animation:pulse 1s ease-in-out infinite;}
  .ap-done{font-size:11px;}
  @keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.4;transform:scale(1.4)}}
  .ap-step{display:flex;align-items:center;gap:7px;padding:2px 0;font-size:11px;color:var(--text2);}
  .ap-step.running{color:var(--accent-t);}
  .ap-step-icon{font-size:11px;width:14px;text-align:center;flex-shrink:0;}
  .ap-step-text{line-height:1.4;}
  .ap-spinner{width:11px;height:11px;border:2px solid var(--accent-bg);border-top-color:var(--accent);border-radius:50%;animation:spin 0.7s linear infinite;flex-shrink:0;}
  @keyframes spin{to{transform:rotate(360deg)}}
  .chat-input-wrap{display:flex;gap:8px;padding:12px 14px;border-top:1px solid var(--border);align-items:flex-end;}
  .chat-input{flex:1;background:var(--bg4);border:1.5px solid var(--border);border-radius:9px;color:var(--text2);font-family:'Inter',sans-serif;font-size:12px;padding:9px 12px;outline:none;resize:none;transition:border-color 0.14s,background 0.25s;line-height:1.5;}
  .chat-input:focus{border-color:var(--accent);}
  .chat-input:disabled{opacity:0.5;}
  .send-btn{width:38px;height:38px;background:var(--accent);color:#fff;border:none;border-radius:9px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:opacity 0.14s;flex-shrink:0;}
  .send-btn:hover:not(:disabled){opacity:0.85;}
  .send-btn:disabled{opacity:0.4;cursor:not-allowed;}
  .send-spinner{width:14px;height:14px;border:2px solid rgba(255,255,255,0.3);border-top-color:#fff;border-radius:50%;animation:spin 0.7s linear infinite;}

  .training-layout{display:grid;grid-template-columns:360px 1fr;gap:18px;padding:20px;}
  .know-list{display:flex;flex-direction:column;gap:8px;}
  .know-card{background:var(--bg2);border:1px solid var(--border);border-radius:9px;padding:12px;transition:background 0.25s,border-color 0.25s;}
  .kc-top{display:flex;align-items:center;gap:7px;margin-bottom:7px;}
  .kc-priority{font-size:9px;font-weight:700;padding:2px 7px;border-radius:999px;}
  .kc-cat{font-size:10px;color:var(--text5);background:var(--bg4);padding:2px 6px;border-radius:5px;}
  .kc-title{font-size:12px;font-weight:600;color:var(--text);flex:1;}
  .kc-del{background:none;border:none;cursor:pointer;color:var(--text5);padding:3px;border-radius:5px;display:flex;align-items:center;transition:all 0.14s;}
  .kc-del:hover{color:#f87171;background:#7f1d1d20;}
  .kc-body{font-size:11px;color:var(--text4);line-height:1.5;margin-bottom:5px;}
  .kc-date{font-size:9px;color:var(--text5);}
  .mem-stats-row{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:20px;}
  .mem-stat{background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:18px;text-align:center;transition:background 0.25s,border-color 0.25s;}
  .mem-stat-icon{font-size:22px;margin-bottom:7px;}
  .mem-stat-num{font-size:26px;font-weight:800;color:var(--text);line-height:1;}
  .mem-stat-label{font-size:10px;color:var(--text4);margin-top:3px;}
  .conv-card{background:var(--bg2);border:1px solid var(--border);border-radius:9px;padding:12px;margin-bottom:7px;transition:background 0.25s,border-color 0.25s;}
  .conv-date{font-size:9px;color:var(--text5);margin-bottom:5px;}
  .conv-u{font-size:11px;color:var(--accent-t);font-weight:600;margin-bottom:4px;}
  .conv-a{font-size:10px;color:var(--text4);line-height:1.5;}
  .act-row{display:flex;gap:9px;align-items:center;background:var(--bg2);border:1px solid var(--border);border-radius:7px;padding:9px 12px;margin-bottom:5px;}
  .act-type{font-size:10px;font-weight:700;color:var(--accent-t);background:var(--accent-bg);padding:2px 7px;border-radius:5px;white-space:nowrap;}
  .act-desc{flex:1;font-size:10px;color:var(--text4);}
  .act-status{font-size:10px;font-weight:700;padding:2px 6px;border-radius:5px;}
  .act-status.ok{color:#4ade80;background:#14532d20;}.act-status.fail{color:#f87171;background:#7f1d1d20;}
  .act-date{font-size:9px;color:var(--text5);white-space:nowrap;}

  .landing-area{flex:1;display:flex;flex-direction:column;padding:28px 32px;overflow-y:auto;}
  .landing-header{margin-bottom:28px;}
  .landing-header h1{font-size:22px;font-weight:800;color:var(--text);margin-bottom:6px;letter-spacing:-.3px;}
  .landing-header p{font-size:13px;color:var(--text4);margin-bottom:18px;}
  .landing-stats{display:flex;align-items:center;gap:20px;}
  .lst-item{display:flex;flex-direction:column;}
  .lst-num{font-size:20px;font-weight:800;color:var(--text);}
  .lst-label{font-size:10px;color:var(--text4);font-weight:500;}
  .lst-div{width:1px;height:32px;background:var(--border);}

  .detail-pane{background:var(--bg2);border:1px solid var(--border);border-radius:12px;padding:24px;margin-bottom:24px;transition:background 0.25s,border-color 0.25s;}
  .dp-header{display:flex;align-items:flex-start;gap:14px;margin-bottom:20px;padding-bottom:18px;border-bottom:1px solid var(--border);}
  .dp-icon{width:48px;height:48px;border-radius:12px;background:var(--bg4);padding:9px;border:1px solid var(--border);flex-shrink:0;}
  .dp-icon :global(svg){width:100%;height:100%;}
  .dp-info{flex:1;}
  .dp-name{font-size:18px;font-weight:800;color:var(--text);margin-bottom:4px;}
  .dp-desc{font-size:12px;color:var(--text4);line-height:1.5;}
  .dp-badge{display:flex;align-items:center;gap:5px;font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px;white-space:nowrap;}
  .dp-badge.connected{background:#14532d;color:#4ade80;}
  .dp-badge.disconnected{background:var(--bg4);color:var(--text4);border:1px solid var(--border);}
  .dp-badge.coming{background:var(--bg4);color:var(--text4);}
  .cc-dot{width:6px;height:6px;border-radius:50%;background:#4ade80;animation:blink 2s ease-in-out infinite;}
  .dp-services-label{font-size:10px;font-weight:700;color:var(--text4);text-transform:uppercase;letter-spacing:.07em;margin-bottom:8px;}
  .dp-services{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:20px;}
  .dp-svc{font-size:11px;font-weight:600;padding:4px 10px;background:var(--bg4);color:var(--text3);border-radius:7px;border:1px solid var(--border);}
  .dp-queries{display:flex;flex-direction:column;gap:6px;margin-bottom:20px;}
  .dp-query{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text3);padding:6px 10px;background:var(--bg3);border-radius:7px;border:1px solid var(--border);}
  .dp-query :global(svg){color:var(--text4);flex-shrink:0;}
  .dp-actions{display:flex;gap:10px;}
  .dp-btn{padding:10px 20px;border-radius:9px;font-family:'Inter',sans-serif;font-size:13px;font-weight:600;cursor:pointer;border:none;display:flex;align-items:center;gap:7px;transition:all 0.14s;}
  .dp-btn.primary{background:var(--accent);color:#fff;}
  .dp-btn.primary:hover{opacity:0.85;}
  .dp-btn.disabled{background:var(--bg4);color:var(--text5);cursor:default;}

  .platform-overview{background:var(--bg2);border:1px solid var(--border);border-radius:12px;overflow:hidden;margin-bottom:24px;transition:background 0.25s,border-color 0.25s;}
  .po-section-title{font-size:10px;font-weight:700;color:var(--text4);text-transform:uppercase;letter-spacing:.08em;padding:14px 18px 8px;}
  .po-row{display:flex;align-items:center;gap:12px;padding:12px 18px;cursor:pointer;transition:background 0.14s;border-top:1px solid var(--border);}
  .po-row:first-of-type{border-top:none;}
  .po-row:hover:not(.po-coming){background:var(--bg4);}
  .po-connected{border-left:3px solid #22c55e;}
  .po-coming{opacity:0.55;cursor:default;}
  .po-icon{width:34px;height:34px;border-radius:9px;background:var(--bg4);padding:6px;border:1px solid var(--border);flex-shrink:0;}
  .po-icon :global(svg){width:100%;height:100%;}
  .po-info{flex:1;min-width:0;}
  .po-name{font-size:13px;font-weight:700;color:var(--text);margin-bottom:2px;}
  .po-desc{font-size:11px;color:var(--text4);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
  .po-right{display:flex;align-items:center;gap:8px;}
  .po-badge{font-size:10px;font-weight:700;padding:3px 9px;border-radius:999px;}
  .po-badge.connected{background:#14532d;color:#4ade80;}
  .po-badge.disconnected{background:var(--accent-bg);color:var(--accent-t);}
  .po-badge.coming{background:var(--bg4);color:var(--text5);}
  .po-arrow{color:var(--text4);}

  .landing-footer{display:flex;gap:28px;margin-top:auto;padding-top:20px;border-top:1px solid var(--border);}
  .lf-item{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--text5);}
  .lf-item :global(svg){color:var(--text5);}

  .fg{display:flex;flex-direction:column;gap:5px;margin-bottom:13px;}
  label{font-size:10px;font-weight:600;color:var(--text4);text-transform:uppercase;letter-spacing:.05em;}
  input,select,textarea{background:var(--bg4);border:1.5px solid var(--border);border-radius:7px;color:var(--text2);font-family:'Inter',sans-serif;font-size:12px;padding:8px 11px;outline:none;width:100%;transition:border-color 0.14s,background 0.25s;}
  input:focus,select:focus,textarea:focus{border-color:var(--accent);}
  textarea{resize:vertical;}
  .form-row-2{display:grid;grid-template-columns:1fr 1fr;gap:11px;}
  .btn-primary{background:var(--accent);color:#fff;border:none;border-radius:8px;padding:10px 18px;font-family:'Inter',sans-serif;font-size:12px;font-weight:600;cursor:pointer;width:100%;transition:opacity 0.14s;display:flex;align-items:center;justify-content:center;gap:7px;}
  .btn-primary:hover:not(:disabled){opacity:0.85;}
  .btn-primary:disabled{opacity:0.5;cursor:not-allowed;}
  .btn-ghost{background:var(--bg4);color:var(--text3);border:1px solid var(--border);border-radius:7px;padding:9px 18px;font-family:'Inter',sans-serif;font-size:12px;cursor:pointer;transition:background 0.14s;}
  .btn-ghost:hover{background:var(--border);color:var(--text);}
  .section-label{font-size:10px;font-weight:700;color:var(--text4);text-transform:uppercase;letter-spacing:.06em;margin-bottom:10px;}
  .error-box{background:#7f1d1d20;border:1px solid #7f1d1d;border-radius:7px;padding:9px 12px;color:#f87171;font-size:12px;margin-bottom:13px;display:flex;align-items:center;gap:7px;}

  .modal-overlay{position:fixed;inset:0;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;z-index:300;backdrop-filter:blur(6px);}
  .modal{background:var(--modal-bg);border:1px solid var(--border);border-radius:14px;width:100%;max-width:500px;max-height:90vh;overflow-y:auto;box-shadow:0 24px 80px var(--shadow);transition:background 0.25s;}
  .modal-header{display:flex;align-items:center;gap:12px;padding:18px 22px;border-bottom:1px solid var(--border);}
  .modal-platform-icon{width:40px;height:40px;border-radius:10px;background:var(--bg4);padding:8px;border:1px solid var(--border);flex-shrink:0;}
  .modal-platform-icon :global(svg){width:100%;height:100%;}
  .modal-title{font-size:16px;font-weight:700;color:var(--text);}
  .modal-sub{font-size:11px;color:var(--text4);margin-top:2px;}
  .modal-close{margin-left:auto;background:none;border:none;color:var(--text4);cursor:pointer;padding:5px;border-radius:7px;display:flex;transition:all 0.14s;}
  .modal-close:hover{color:var(--text);background:var(--bg4);}
  .modal-body{padding:22px;}
  .modal-footer{display:flex;gap:9px;justify-content:flex-end;padding:14px 22px;border-top:1px solid var(--border);}

  .toast{position:fixed;bottom:22px;right:22px;padding:10px 18px;border-radius:9px;font-size:12px;font-weight:600;z-index:400;box-shadow:0 8px 32px var(--shadow);}
  .toast-success{background:#0a1f14;color:#4ade80;border:1px solid #14532d;}
  .toast-error{background:#1a0505;color:#f87171;border:1px solid #7f1d1d;}

  .empty-state{text-align:center;padding:28px 14px;color:var(--text5);}
  .empty-icon{font-size:26px;margin-bottom:7px;}
  .empty-state p{font-size:12px;line-height:1.6;}

  @media(max-width:900px){
    .left-sidebar{width:56px;}
    .ls-label,.ls-soon,.ls-section-label,.ls-footer{display:none;}
    .ls-item{justify-content:center;padding:8px 6px;}
    .stats-grid{grid-template-columns:repeat(3,1fr);}
    .two-col{grid-template-columns:1fr;}
    .agent-layout{grid-template-columns:1fr;height:auto;}.agent-qa{display:none;}
    .training-layout{grid-template-columns:1fr;}
    .mem-stats-row{grid-template-columns:1fr 1fr;}
    .tnav{display:none;}
    .landing-stats{display:none;}
    .nav-center{display:none;}
  }
</style>
