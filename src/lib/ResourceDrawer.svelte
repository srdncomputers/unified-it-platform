<!--
  ResourceDrawer.svelte
  Slides in from the right when a resource row is clicked.
  Shows full details, tags, actions, and Ask Agent button.
-->
<script>
  let { resource = null, platform = '', onClose = () => {}, onAskAgent = () => {} } = $props();

  const open = $derived(!!resource);

  function handleKey(e) { if (e.key === 'Escape') onClose(); }

  function statusColor(s) {
    const v = (s||'').toLowerCase();
    if (['running','active','available','healthy','ok','runnable'].some(x=>v.includes(x))) return '#3fb950';
    if (['stopped','disabled','deallocated'].some(x=>v.includes(x))) return '#f87171';
    if (['warn','degraded','pending'].some(x=>v.includes(x))) return '#d29922';
    return '#94a3b8';
  }

  function formatKey(k) {
    return k.replace(/([A-Z])/g,' $1').replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase()).trim();
  }

  // Build detail rows from resource object
  const details = $derived(() => {
    if (!resource) return [];
    const skip = ['id','__type']; // internal fields
    return Object.entries(resource)
      .filter(([k,v]) => !skip.includes(k) && v !== '' && v !== null && v !== undefined)
      .map(([k,v]) => ({ key: formatKey(k), value: String(v), raw: k }));
  });

  // Platform-specific quick actions
  const quickActions = $derived(() => {
    if (!resource) return [];
    const type = resource.resource_type || '';
    if (platform === 'azure') {
      if (type === 'VM') return ['Check CPU usage','Check backup status','Check disk usage','List snapshots','Check network config'];
      if (type === 'Storage') return ['List containers','Check access keys','Check replication'];
      if (type === 'BackupVault') return ['List backup items','Check last backup','Check backup policy'];
      return ['Get details','Check health'];
    }
    if (platform === 'aws') {
      if (type === 'EC2') return ['Check CPU utilization','List attached volumes','Check security groups','Get instance logs','Check auto-scaling'];
      if (type === 'S3Bucket') return ['List objects','Check bucket policy','Check versioning','Check lifecycle rules'];
      if (type === 'RDS') return ['Check connections','List snapshots','Check parameter group','Check performance insights'];
      if (type === 'Lambda') return ['Check invocations','Check error rate','Check duration','Check logs'];
      if (type === 'EKS') return ['List nodes','List pods','Check cluster health'];
      return ['Get details','Check health'];
    }
    if (platform === 'gcp') {
      if (type === 'ComputeEngine') return ['Check CPU usage','List disks','Check firewall rules','Get serial output'];
      if (type === 'GKE') return ['List nodes','List pods','Check workloads','Check node pools'];
      if (type === 'CloudSQL') return ['Check connections','List databases','Check backups','Check performance'];
      if (type === 'CloudStorage') return ['List objects','Check IAM','Check lifecycle'];
      return ['Get details','Check health'];
    }
    return ['Get details'];
  });
</script>

<svelte:window onkeydown={handleKey} />

{#if open}
  <!-- Backdrop -->
  <div class="backdrop" onclick={onClose} role="presentation"></div>

  <!-- Drawer -->
  <div class="drawer" role="dialog" aria-label="Resource details">
    <!-- Header -->
    <div class="dh">
      <div class="dh-left">
        <div class="dh-type">{resource.resource_type || 'Resource'}</div>
        <div class="dh-name">{resource.name}</div>
        <div class="dh-meta">
          {#if resource.location}<span class="tag">{resource.location}</span>{/if}
          {#if resource.size}<span class="tag">{resource.size}</span>{/if}
          {#if resource.region}<span class="tag">{resource.region}</span>{/if}
        </div>
      </div>
      <div class="dh-right">
        {#if resource.status || resource.state}
          <span class="status-badge" style="background:{statusColor(resource.status||resource.state)}22;color:{statusColor(resource.status||resource.state)};border-color:{statusColor(resource.status||resource.state)}44">
            <span class="sdot" style="background:{statusColor(resource.status||resource.state)}"></span>
            {resource.status || resource.state}
          </span>
        {/if}
        <button class="close-btn" onclick={onClose}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <path d="M18 6L6 18M6 6l12 12"/>
          </svg>
        </button>
      </div>
    </div>

    <!-- Body -->
    <div class="db">

      <!-- Quick actions -->
      <div class="section">
        <div class="section-label">Quick Actions</div>
        <div class="action-grid">
          {#each quickActions() as action}
            <button class="action-btn" onclick={() => onAskAgent(action, resource)}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg>
              {action}
            </button>
          {/each}
        </div>
      </div>

      <!-- Resource details table -->
      <div class="section">
        <div class="section-label">Resource Details</div>
        <div class="detail-table">
          {#each details() as row}
            <div class="detail-row">
              <span class="detail-key">{row.key}</span>
              <span class="detail-val" class:mono={['id','ip','instanceid','arn','resourceid','vpcid','subnetid','groupid','accountid','subscriptionid'].some(s=>row.raw.toLowerCase().includes(s))}>{row.value}</span>
            </div>
          {/each}
        </div>
      </div>

      <!-- Ask agent full question -->
      <div class="section">
        <div class="section-label">Ask Agent About This Resource</div>
        <button class="ask-full-btn" onclick={() => onAskAgent(`Tell me everything about ${resource.resource_type} "${resource.name}" — status, performance, costs, risks and recommendations`, resource)}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="1.4" stroke-dasharray="4 2.5"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>
          Full analysis of {resource.name}
        </button>
      </div>

    </div>
  </div>
{/if}

<style>
  .backdrop { position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:500;backdrop-filter:blur(2px); }

  .drawer {
    position: fixed; top: 0; right: 0; bottom: 0;
    width: 420px; max-width: 90vw;
    background: var(--bg2); border-left: 1px solid var(--border);
    z-index: 501; display: flex; flex-direction: column;
    box-shadow: -8px 0 40px rgba(0,0,0,.4);
    animation: slideIn .2s ease;
  }
  @keyframes slideIn { from { transform: translateX(100%); } to { transform: none; } }

  /* Header */
  .dh { display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:18px 18px 14px;border-bottom:1px solid var(--border);flex-shrink:0; }
  .dh-left { flex:1;min-width:0; }
  .dh-type { font-size:10px;font-weight:700;color:var(--accent-t);text-transform:uppercase;letter-spacing:.08em;margin-bottom:3px; }
  .dh-name { font-size:16px;font-weight:800;color:var(--text);margin-bottom:7px;word-break:break-all; }
  .dh-meta { display:flex;flex-wrap:wrap;gap:5px; }
  .tag { font-size:10.5px;background:var(--bg4);color:var(--text4);padding:2px 8px;border-radius:5px;border:1px solid var(--border);font-family:'JetBrains Mono',monospace; }
  .dh-right { display:flex;align-items:center;gap:8px;flex-shrink:0; }
  .status-badge { display:flex;align-items:center;gap:5px;padding:4px 10px;border-radius:99px;font-size:11px;font-weight:700;border:1px solid; }
  .sdot { width:6px;height:6px;border-radius:50%;flex-shrink:0; }
  .close-btn { background:var(--bg4);border:1px solid var(--border);color:var(--text4);width:30px;height:30px;border-radius:7px;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:all .14s; }
  .close-btn:hover { background:var(--border);color:var(--text); }

  /* Body */
  .db { flex:1;overflow-y:auto;padding:16px 18px;display:flex;flex-direction:column;gap:20px; }

  .section-label { font-size:9.5px;font-weight:700;color:var(--text4);text-transform:uppercase;letter-spacing:.1em;margin-bottom:9px; }

  /* Quick actions */
  .action-grid { display:grid;grid-template-columns:1fr 1fr;gap:6px; }
  .action-btn { display:flex;align-items:center;gap:6px;background:var(--bg4);border:1px solid var(--border);color:var(--text3);padding:7px 10px;border-radius:7px;font-family:'Inter',sans-serif;font-size:11px;cursor:pointer;text-align:left;transition:all .14s;line-height:1.3; }
  .action-btn:hover { background:var(--accent-bg);border-color:var(--accent);color:var(--accent-t); }
  .action-btn svg { flex-shrink:0;color:var(--accent-t); }

  /* Detail table */
  .detail-table { display:flex;flex-direction:column;gap:1px;background:var(--border);border-radius:8px;overflow:hidden; }
  .detail-row { display:flex;align-items:flex-start;gap:12px;padding:8px 12px;background:var(--bg2);transition:background .1s; }
  .detail-row:hover { background:var(--bg4); }
  .detail-key { font-size:11px;color:var(--text4);font-weight:600;width:120px;flex-shrink:0;padding-top:1px; }
  .detail-val { font-size:11.5px;color:var(--text2);flex:1;word-break:break-all;line-height:1.5; }
  .detail-val.mono { font-family:'JetBrains Mono',monospace;font-size:10.5px;color:var(--text3); }

  /* Ask full btn */
  .ask-full-btn { display:flex;align-items:center;gap:8px;width:100%;background:var(--accent-bg);border:1px solid var(--accent-bg);color:var(--accent-t);padding:10px 14px;border-radius:8px;font-family:'Inter',sans-serif;font-size:12px;font-weight:600;cursor:pointer;transition:all .14s; }
  .ask-full-btn:hover { background:var(--accent);color:#fff; }
</style>
