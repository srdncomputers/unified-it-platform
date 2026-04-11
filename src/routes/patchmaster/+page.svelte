<script>
  import { onMount } from 'svelte';

  // ── STATE ─────────────────────────────────────────────────
  let activeView  = $state('list');       // list | runbook
  let activeTab   = $state('dashboard'); // dashboard | servers | team | checklist
  let loading     = $state(true);
  let saving      = $state(false);
  let showModal   = $state('');
  let form        = $state({});
  let now         = $state(new Date());

  // Data
  let runbooks    = $state([]);
  let stats       = $state({ total:0, scheduled:0, in_progress:0, completed:0, servers_total:0 });
  let currentRB   = $state(null);   // active runbook detail
  let inventory   = $state([]);     // VMs from assessment

  onMount(async () => {
    const t = setInterval(() => now = new Date(), 1000);
    await loadAll();
    return () => clearInterval(t);
  });

  async function loadAll() {
    loading = true;
    try {
      const [rbRes, stRes, invRes] = await Promise.all([
        fetch('/api/patch').then(r => r.json()),
        fetch('/api/patch?action=stats').then(r => r.json()),
        fetch('/api/patch?action=inventory&platform=azure').then(r => r.json()),
      ]);
      runbooks  = rbRes.runbooks || [];
      stats     = stRes;
      inventory = invRes.servers || [];
    } catch(e) { console.error(e); }
    loading = false;
  }

  async function loadRunbook(id) {
    loading = true;
    try {
      const data = await fetch(`/api/patch?action=runbook&id=${id}`).then(r => r.json());
      currentRB = data;
      activeView = 'runbook';
      activeTab  = 'dashboard';
    } catch(e) { console.error(e); }
    loading = false;
  }

  async function apiPost(body) {
    saving = true;
    try {
      const res = await fetch('/api/patch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      return await res.json();
    } finally { saving = false; }
  }

  // ── RUNBOOK CRUD ──────────────────────────────────────────
  async function createRunbook() {
    if (!form.name?.trim()) return;
    const res = await apiPost({ action:'create_runbook', data: form });
    if (res.success) {
      closeModal();
      await loadAll();
    }
  }

  async function saveRunbookEdit() {
    if (!form.name?.trim()) return;
    await apiPost({ action:'update_runbook', id: currentRB.id, data: { ...currentRB, ...form } });
    await loadRunbook(currentRB.id);
    closeModal();
  }

  async function deleteRunbook(id) {
    if (!confirm('Delete this runbook and all its data?')) return;
    await apiPost({ action:'delete_runbook', id });
    activeView = 'list';
    currentRB  = null;
    await loadAll();
  }

  // ── SERVER CRUD ───────────────────────────────────────────
  async function addServer() {
    if (!form.server_name?.trim()) return;
    await apiPost({ action:'add_server', runbook_id: currentRB.id, data: form });
    await loadRunbook(currentRB.id);
    closeModal();
  }

  async function removeServer(serverId) {
    if (!confirm('Remove this server from the runbook?')) return;
    await apiPost({ action:'remove_server', server_id: serverId });
    await loadRunbook(currentRB.id);
  }

  async function updateStatus(serverId, status) {
    await apiPost({ action:'update_server_status', server_id: serverId, status });
    await loadRunbook(currentRB.id);
  }

  async function moveSeq(server, direction) {
    const servers = [...currentRB.servers].sort((a,b) => a.sequence_no - b.sequence_no);
    const idx = servers.findIndex(s => s.id === server.id);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= servers.length) return;
    const swapWith = servers[swapIdx];
    await Promise.all([
      apiPost({ action:'update_server_sequence', server_id: server.id,    sequence_no: swapWith.sequence_no }),
      apiPost({ action:'update_server_sequence', server_id: swapWith.id,  sequence_no: server.sequence_no }),
    ]);
    await loadRunbook(currentRB.id);
  }

  // ── CHECKLIST ─────────────────────────────────────────────
  async function toggleCheck(checklistId, checked) {
    await apiPost({ action:'toggle_checklist', checklist_id: checklistId, checked, checked_by: 'Administrator' });
    await loadRunbook(currentRB.id);
  }

  // ── TEAM ──────────────────────────────────────────────────
  async function addMember() {
    if (!form.name?.trim()) return;
    await apiPost({ action:'add_team_member', runbook_id: currentRB.id, data: form });
    await loadRunbook(currentRB.id);
    closeModal();
  }

  async function removeMember(memberId) {
    await apiPost({ action:'remove_team_member', member_id: memberId });
    await loadRunbook(currentRB.id);
  }

  // ── MODAL ─────────────────────────────────────────────────
  function openModal(type, prefill = {}) {
    showModal = type;
    form = { ...prefill };
  }
  function closeModal() { showModal = ''; form = {}; }

  // ── HELPERS ───────────────────────────────────────────────
  function hhmm(d) { return d.toTimeString().substring(0,8); }
  function initials(name='') { return name.split(' ').map(n=>n[0]).join('').substring(0,2).toUpperCase(); }
  function fmtDate(d) { return d ? new Date(d).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}) : '—'; }

  const STATUS_COLORS = {
    draft:       { bg:'#475569', glow:'#47556940', border:'#47556960', text:'#94A3B8' },
    scheduled:   { bg:'#2563EB', glow:'#2563EB40', border:'#2563EB60', text:'#60A5FA' },
    in_progress: { bg:'#D97706', glow:'#D9770640', border:'#D9770660', text:'#FCD34D' },
    completed:   { bg:'#16A34A', glow:'#16A34A40', border:'#16A34A60', text:'#4ADE80' },
    cancelled:   { bg:'#DC2626', glow:'#DC262640', border:'#DC262660', text:'#F87171' },
  };
  const SERVER_STATUS = {
    pending:     { color:'#64748B', label:'Pending' },
    in_progress: { color:'#F59E0B', label:'In Progress' },
    completed:   { color:'#22C55E', label:'Completed' },
    failed:      { color:'#EF4444', label:'Failed' },
    skipped:     { color:'#6366F1', label:'Skipped' },
  };
  const PATCH_TYPES = ['weekend','quarterly','monthly','emergency','scheduled'];

  // Derived stats for current runbook
  let rbStats = $derived(currentRB ? {
    total:     currentRB.servers?.length || 0,
    completed: currentRB.servers?.filter(s => s.status === 'completed').length || 0,
    pending:   currentRB.servers?.filter(s => s.status === 'pending').length || 0,
    active:    currentRB.servers?.filter(s => s.status === 'in_progress').length || 0,
    failed:    currentRB.servers?.filter(s => s.status === 'failed').length || 0,
    pct:       currentRB.servers?.length
      ? Math.round(currentRB.servers.filter(s=>s.status==='completed').length / currentRB.servers.length * 100)
      : 0,
  } : {});

  let sortedServers = $derived(
    currentRB?.servers ? [...currentRB.servers].sort((a,b) => a.sequence_no - b.sequence_no) : []
  );
</script>

<!-- ══ ROOT ═══════════════════════════════════════════════ -->
<div class="pm-root">

  <!-- TOPBAR -->
  <header class="pm-topbar">
    <div class="pm-brand">
      <div class="pm-brand-icon">🔧</div>
      <div>
        <div class="pm-brand-name">PatchMaster</div>
        <div class="pm-brand-sub">Patch Runbook Manager</div>
      </div>
    </div>

    <div class="pm-topbar-center">
      {#if activeView === 'runbook' && currentRB}
        <button class="pm-breadcrumb" onclick={() => { activeView='list'; currentRB=null; }}>
          ← All Runbooks
        </button>
        <span class="pm-breadcrumb-sep">›</span>
        <span class="pm-breadcrumb-current">{currentRB.name}</span>
        <span class="pm-rb-status-pill" style="color:{STATUS_COLORS[currentRB.status]?.text};background:{STATUS_COLORS[currentRB.status]?.glow};border-color:{STATUS_COLORS[currentRB.status]?.border}">
          {currentRB.status?.replace('_',' ').toUpperCase()}
        </span>
      {:else}
        <span class="pm-page-title">Runbooks</span>
      {/if}
    </div>

    <div class="pm-topbar-right">
      <span class="pm-clock">🕐 {hhmm(now)}</span>
      {#if activeView === 'list'}
        <button class="pm-btn-primary" onclick={() => openModal('create')}>＋ New Runbook</button>
      {:else if currentRB}
        <button class="pm-btn-danger" onclick={() => deleteRunbook(currentRB.id)}>🗑 Delete</button>
        <button class="pm-btn-outline" onclick={() => openModal('edit-rb', { ...currentRB })}>✏️ Edit</button>
      {/if}
    </div>
  </header>

  <main class="pm-main">

    <!-- ══ LIST VIEW ════════════════════════════════════════ -->
    {#if activeView === 'list'}

      <!-- Global stats -->
      <div class="pm-stat-row">
        {#each [
          ['📋','Total Runbooks', stats.total,       '#60A5FA'],
          ['📅','Scheduled',      stats.scheduled,   '#818CF8'],
          ['⚡','In Progress',    stats.in_progress, '#FCD34D'],
          ['✅','Completed',      stats.completed,   '#4ADE80'],
          ['🖥️','Total Servers',  stats.servers_total,'#94A3B8'],
        ] as [icon,label,val,color]}
          <div class="pm-stat-card">
            <div class="pm-stat-icon">{icon}</div>
            <div class="pm-stat-val" style="color:{color}">{val ?? 0}</div>
            <div class="pm-stat-label">{label}</div>
          </div>
        {/each}
      </div>

      {#if loading}
        <div class="pm-loading">Loading runbooks...</div>
      {:else if runbooks.length === 0}
        <div class="pm-empty-state">
          <div class="pm-empty-icon">📋</div>
          <div class="pm-empty-title">No runbooks yet</div>
          <div class="pm-empty-sub">Create your first patch runbook to get started</div>
          <button class="pm-btn-primary pm-mt" onclick={() => openModal('create')}>＋ Create Runbook</button>
        </div>
      {:else}
        <div class="pm-rb-grid">
          {#each runbooks as rb}
            {@const sc = STATUS_COLORS[rb.status] || STATUS_COLORS.draft}
            <div class="pm-rb-card" onclick={() => loadRunbook(rb.id)}>
              <div class="pm-rb-card-top">
                <div class="pm-rb-type-badge">{rb.patch_type?.toUpperCase() || 'PATCH'}</div>
                <span class="pm-rb-status" style="color:{sc.text};background:{sc.glow};border-color:{sc.border}">
                  {rb.status?.replace('_',' ')}
                </span>
              </div>
              <div class="pm-rb-name">{rb.name}</div>
              {#if rb.description}
                <div class="pm-rb-desc">{rb.description}</div>
              {/if}
              <div class="pm-rb-meta">
                <span>📅 {fmtDate(rb.scheduled_date)}</span>
                <span>🕐 {rb.scheduled_time || '—'}</span>
                <span>⏱ {rb.maintenance_window_hours}h window</span>
              </div>
              <div class="pm-rb-footer">
                <div class="pm-rb-chips">
                  <span class="pm-chip">🖥️ {rb.server_count} servers</span>
                  <span class="pm-chip">👥 {rb.team_count} members</span>
                </div>
                <span class="pm-rb-by">by {rb.created_by}</span>
              </div>
            </div>
          {/each}
        </div>
      {/if}

    <!-- ══ RUNBOOK DETAIL VIEW ══════════════════════════════ -->
    {:else if activeView === 'runbook' && currentRB}

      <!-- Sub-tabs -->
      <nav class="pm-subtabs">
        {#each [['dashboard','📊 Dashboard'],['servers','🖥️ Servers & Sequence'],['checklist','✅ Checklists'],['team','👥 Team']] as [id,label]}
          <button class="pm-subtab" class:active={activeTab===id} onclick={() => activeTab=id}>{label}</button>
        {/each}
      </nav>

      <!-- ── DASHBOARD TAB ────────────────────────────────── -->
      {#if activeTab === 'dashboard'}
        <div class="pm-stat-row">
          <div class="pm-stat-card">
            <div class="pm-stat-icon">⚡</div>
            <div class="pm-stat-val" style="color:#FCD34D">{rbStats.pct}%</div>
            <div class="pm-stat-label">Progress</div>
            <div class="pm-mini-bar"><div style="width:{rbStats.pct}%;background:#22C55E;height:100%;border-radius:999px;transition:width .4s"></div></div>
          </div>
          {#each [
            ['🖥️', rbStats.total,     'Total Servers',  '#94A3B8'],
            ['✅', rbStats.completed, 'Completed',       '#4ADE80'],
            ['⚡', rbStats.active,    'In Progress',     '#FCD34D'],
            ['❌', rbStats.failed,    'Failed',          '#F87171'],
          ] as [icon,val,label,color]}
            <div class="pm-stat-card">
              <div class="pm-stat-icon">{icon}</div>
              <div class="pm-stat-val" style="color:{color}">{val ?? 0}</div>
              <div class="pm-stat-label">{label}</div>
            </div>
          {/each}
        </div>

        <!-- Runbook info -->
        <div class="pm-info-grid">
          <div class="pm-info-card">
            <div class="pm-info-title">📋 Runbook Details</div>
            <div class="pm-info-rows">
              <div class="pm-info-row"><span>Type</span><span class="pm-info-val">{currentRB.patch_type?.toUpperCase()}</span></div>
              <div class="pm-info-row"><span>Date</span><span class="pm-info-val">{fmtDate(currentRB.scheduled_date)}</span></div>
              <div class="pm-info-row"><span>Time</span><span class="pm-info-val">{currentRB.scheduled_time || '—'}</span></div>
              <div class="pm-info-row"><span>Window</span><span class="pm-info-val">{currentRB.maintenance_window_hours} hours</span></div>
              <div class="pm-info-row"><span>Platform</span><span class="pm-info-val">{currentRB.platform?.toUpperCase()}</span></div>
              <div class="pm-info-row"><span>Created by</span><span class="pm-info-val">{currentRB.created_by}</span></div>
            </div>
          </div>
          <div class="pm-info-card">
            <div class="pm-info-title">👥 Team ({currentRB.team?.length || 0})</div>
            <div class="pm-team-mini">
              {#each (currentRB.team || []) as m}
                <div class="pm-member-chip">
                  <div class="pm-avatar-sm">{initials(m.name)}</div>
                  <div>
                    <div class="pm-member-name">{m.name}</div>
                    <div class="pm-member-role">{m.role || 'Engineer'}</div>
                  </div>
                </div>
              {/each}
              {#if !currentRB.team?.length}
                <div class="pm-empty-small">No team members — add via Team tab</div>
              {/if}
            </div>
          </div>
        </div>

        <!-- Sequence overview -->
        <div class="pm-section-card">
          <div class="pm-section-hdr">
            <span>🔢 Patch Sequence</span>
            <button class="pm-btn-sm" onclick={() => activeTab='servers'}>Manage →</button>
          </div>
          <div class="pm-sequence-flow">
            {#each sortedServers as srv, i}
              <div class="pm-seq-node" style="border-color:{SERVER_STATUS[srv.status]?.color}40">
                <div class="pm-seq-num" style="background:{SERVER_STATUS[srv.status]?.color}">{srv.sequence_no}</div>
                <div class="pm-seq-name">{srv.server_name}</div>
                <div class="pm-seq-who">{srv.assigned_to || '—'}</div>
                <div class="pm-seq-status" style="color:{SERVER_STATUS[srv.status]?.color}">
                  {SERVER_STATUS[srv.status]?.label}
                </div>
              </div>
              {#if i < sortedServers.length - 1}
                <div class="pm-seq-arrow">→</div>
              {/if}
            {/each}
            {#if !sortedServers.length}
              <div class="pm-empty-small">No servers — add them in the Servers tab</div>
            {/if}
          </div>
        </div>

      <!-- ── SERVERS TAB ───────────────────────────────────── -->
      {:else if activeTab === 'servers'}
        <div class="pm-toolbar">
          <div class="pm-toolbar-info">🔢 Manage server sequence, assignment and status</div>
          <button class="pm-btn-primary" onclick={() => openModal('add-server')}>＋ Add Server</button>
        </div>

        {#if sortedServers.length === 0}
          <div class="pm-empty-state">
            <div class="pm-empty-icon">🖥️</div>
            <div class="pm-empty-title">No servers in this runbook</div>
            <div class="pm-empty-sub">Add servers from your inventory or manually</div>
          </div>
        {:else}
          <div class="pm-server-table-wrap">
            <table class="pm-table">
              <thead>
                <tr>
                  <th>SEQ</th>
                  <th>Server</th>
                  <th>Platform</th>
                  <th>Assigned To</th>
                  <th>Est. Time</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {#each sortedServers as srv}
                  <tr>
                    <td>
                      <div class="pm-seq-cell">
                        <div class="pm-seq-badge">{srv.sequence_no}</div>
                        <div class="pm-seq-btns">
                          <button class="pm-seq-btn" onclick={() => moveSeq(srv, 'up')} title="Move up">▲</button>
                          <button class="pm-seq-btn" onclick={() => moveSeq(srv, 'down')} title="Move down">▼</button>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div class="pm-srv-name">{srv.server_name}</div>
                      {#if srv.resource_group}<div class="pm-srv-rg">RG: {srv.resource_group}</div>{/if}
                      {#if srv.patch_notes}<div class="pm-srv-note">📝 {srv.patch_notes}</div>{/if}
                    </td>
                    <td><span class="pm-chip">{srv.platform?.toUpperCase()}</span></td>
                    <td>
                      <div class="pm-person-cell">
                        <div class="pm-avatar-sm">{initials(srv.assigned_to || '?')}</div>
                        <span>{srv.assigned_to || 'Unassigned'}</span>
                      </div>
                    </td>
                    <td class="pm-mins">{srv.estimated_mins} min</td>
                    <td>
                      <select class="pm-status-select"
                        style="color:{SERVER_STATUS[srv.status]?.color}"
                        value={srv.status}
                        onchange={(e) => updateStatus(srv.id, e.target.value)}>
                        {#each Object.entries(SERVER_STATUS) as [val,{label}]}
                          <option value={val}>{label}</option>
                        {/each}
                      </select>
                    </td>
                    <td>
                      <button class="pm-del-btn" onclick={() => removeServer(srv.id)} title="Remove">🗑</button>
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}

      <!-- ── CHECKLIST TAB ─────────────────────────────────── -->
      {:else if activeTab === 'checklist'}
        {#if sortedServers.length === 0}
          <div class="pm-empty-state">
            <div class="pm-empty-icon">✅</div>
            <div class="pm-empty-title">No servers added yet</div>
            <div class="pm-empty-sub">Add servers first, checklists are auto-generated</div>
          </div>
        {:else}
          <div class="pm-checklist-grid">
            {#each sortedServers as srv}
              <div class="pm-checklist-card">
                <div class="pm-checklist-hdr">
                  <span class="pm-seq-badge pm-seq-badge-sm">{srv.sequence_no}</span>
                  <span class="pm-cl-server-name">{srv.server_name}</span>
                  <span class="pm-cl-assigned">{srv.assigned_to || 'Unassigned'}</span>
                </div>

                <div class="pm-phase-block">
                  <div class="pm-phase-label pm-phase-pre">🔵 PRE-PATCH</div>
                  {#each (srv.pre_checks || []) as item}
                    <label class="pm-check-row" class:checked={item.checked}>
                      <input type="checkbox" checked={!!item.checked}
                        onchange={(e) => toggleCheck(item.id, e.target.checked)}/>
                      <span class="pm-check-text">{item.item}</span>
                      {#if item.checked_by}
                        <span class="pm-check-by">✓ {item.checked_by}</span>
                      {/if}
                    </label>
                  {/each}
                  {#if !srv.pre_checks?.length}
                    <div class="pm-empty-small">No pre-checks</div>
                  {/if}
                </div>

                <div class="pm-phase-block">
                  <div class="pm-phase-label pm-phase-post">🟢 POST-PATCH</div>
                  {#each (srv.post_checks || []) as item}
                    <label class="pm-check-row" class:checked={item.checked}>
                      <input type="checkbox" checked={!!item.checked}
                        onchange={(e) => toggleCheck(item.id, e.target.checked)}/>
                      <span class="pm-check-text">{item.item}</span>
                      {#if item.checked_by}
                        <span class="pm-check-by">✓ {item.checked_by}</span>
                      {/if}
                    </label>
                  {/each}
                  {#if !srv.post_checks?.length}
                    <div class="pm-empty-small">No post-checks</div>
                  {/if}
                </div>
              </div>
            {/each}
          </div>
        {/if}

      <!-- ── TEAM TAB ──────────────────────────────────────── -->
      {:else if activeTab === 'team'}
        <div class="pm-toolbar">
          <div class="pm-toolbar-info">👥 Manage team members for this runbook</div>
          <button class="pm-btn-primary" onclick={() => openModal('add-member')}>＋ Add Member</button>
        </div>

        {#if !currentRB.team?.length}
          <div class="pm-empty-state">
            <div class="pm-empty-icon">👥</div>
            <div class="pm-empty-title">No team members yet</div>
            <div class="pm-empty-sub">Add engineers responsible for this patch window</div>
          </div>
        {:else}
          <div class="pm-team-grid">
            {#each currentRB.team as member}
              <div class="pm-team-card">
                <div class="pm-team-avatar">{initials(member.name)}</div>
                <div class="pm-team-info">
                  <div class="pm-team-name">{member.name}</div>
                  <div class="pm-team-role">{member.role || 'Engineer'}</div>
                  {#if member.email}<div class="pm-team-contact">📧 {member.email}</div>{/if}
                  {#if member.phone}<div class="pm-team-contact">📞 {member.phone}</div>{/if}
                </div>
                <button class="pm-del-btn" onclick={() => removeMember(member.id)}>🗑</button>
              </div>
            {/each}
          </div>
        {/if}
      {/if}
    {/if}
  </main>

  <!-- FOOTER -->
  <footer class="pm-footer">
    <span>SRDN · PatchMaster v1.0</span>
    {#if saving}<span class="pm-saving">💾 Saving...</span>{/if}
    <span>© 2025 SRDN Technology Solutions</span>
  </footer>
</div>

<!-- ══ MODALS ════════════════════════════════════════════ -->
{#if showModal}
  <div class="pm-overlay" onclick={closeModal}>
    <div class="pm-modal" onclick={(e) => e.stopPropagation()}>
      <div class="pm-modal-hdr">
        <span>
          {showModal==='create'       ? '📋 New Runbook'   :
           showModal==='edit-rb'      ? '✏️ Edit Runbook'  :
           showModal==='add-server'   ? '🖥️ Add Server'    :
           showModal==='add-member'   ? '👤 Add Member'    : ''}
        </span>
        <button class="pm-modal-close" onclick={closeModal}>✕</button>
      </div>
      <div class="pm-modal-body">

        <!-- CREATE / EDIT RUNBOOK -->
        {#if showModal==='create' || showModal==='edit-rb'}
          <div class="pm-fg"><label>Runbook Name *</label>
            <input bind:value={form.name} placeholder="Q1 2025 Weekend Patching"/>
          </div>
          <div class="pm-fg"><label>Description</label>
            <textarea bind:value={form.description} rows="2" placeholder="Brief description of this patch window..."></textarea>
          </div>
          <div class="pm-form2">
            <div class="pm-fg"><label>Patch Type</label>
              <select bind:value={form.patch_type}>
                {#each PATCH_TYPES as t}<option value={t}>{t.charAt(0).toUpperCase()+t.slice(1)}</option>{/each}
              </select>
            </div>
            <div class="pm-fg"><label>Platform</label>
              <select bind:value={form.platform}>
                <option value="azure">Azure</option>
                <option value="aws">AWS</option>
                <option value="gcp">GCP</option>
                <option value="on-prem">On-Premises</option>
              </select>
            </div>
          </div>
          <div class="pm-form2">
            <div class="pm-fg"><label>Date</label>
              <input type="date" bind:value={form.scheduled_date}/>
            </div>
            <div class="pm-fg"><label>Start Time</label>
              <input type="time" bind:value={form.scheduled_time}/>
            </div>
          </div>
          <div class="pm-fg"><label>Maintenance Window (hours)</label>
            <input type="number" bind:value={form.maintenance_window_hours} min="1" max="24" placeholder="4"/>
          </div>
          {#if showModal==='edit-rb'}
            <div class="pm-fg"><label>Status</label>
              <select bind:value={form.status}>
                <option value="draft">Draft</option>
                <option value="scheduled">Scheduled</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          {/if}
          <button class="pm-modal-btn" onclick={showModal==='create' ? createRunbook : saveRunbookEdit}>
            {showModal==='create' ? 'Create Runbook' : 'Save Changes'}
          </button>

        <!-- ADD SERVER -->
        {:else if showModal==='add-server'}
          {#if inventory.length > 0}
            <div class="pm-fg"><label>Pick from Inventory (optional)</label>
              <select onchange={(e) => {
                const srv = inventory.find(s => s.name === e.target.value);
                if (srv) form = { ...form, server_name: srv.name, resource_group: srv.resource_group || '', platform: 'azure' };
              }}>
                <option value="">— Select a server —</option>
                {#each inventory as srv}
                  <option value={srv.name}>{srv.name} ({srv.status})</option>
                {/each}
              </select>
            </div>
            <div class="pm-divider">or enter manually</div>
          {/if}
          <div class="pm-fg"><label>Server Name *</label>
            <input bind:value={form.server_name} placeholder="PROD-WEB-01"/>
          </div>
          <div class="pm-form2">
            <div class="pm-fg"><label>Platform</label>
              <select bind:value={form.platform}>
                <option value="azure">Azure</option>
                <option value="aws">AWS</option>
                <option value="gcp">GCP</option>
                <option value="on-prem">On-Premises</option>
              </select>
            </div>
            <div class="pm-fg"><label>Resource Group</label>
              <input bind:value={form.resource_group} placeholder="rg-production"/>
            </div>
          </div>
          <div class="pm-form2">
            <div class="pm-fg"><label>Assigned To</label>
              <input bind:value={form.assigned_to} placeholder="Engineer name"/>
            </div>
            <div class="pm-fg"><label>Est. Minutes</label>
              <input type="number" bind:value={form.estimated_mins} min="5" placeholder="30"/>
            </div>
          </div>
          <div class="pm-fg"><label>Notes</label>
            <input bind:value={form.patch_notes} placeholder="Any special instructions..."/>
          </div>
          <button class="pm-modal-btn" onclick={addServer}>Add Server</button>

        <!-- ADD MEMBER -->
        {:else if showModal==='add-member'}
          <div class="pm-fg"><label>Full Name *</label>
            <input bind:value={form.name} placeholder="Rupesh Sinha"/>
          </div>
          <div class="pm-form2">
            <div class="pm-fg"><label>Role</label>
              <input bind:value={form.role} placeholder="Infrastructure Engineer"/>
            </div>
            <div class="pm-fg"><label>Phone</label>
              <input bind:value={form.phone} placeholder="+91 98765 43210"/>
            </div>
          </div>
          <div class="pm-fg"><label>Email</label>
            <input bind:value={form.email} placeholder="name@company.com"/>
          </div>
          <button class="pm-modal-btn" onclick={addMember}>Add Member</button>
        {/if}

      </div>
    </div>
  </div>
{/if}

<style>
  :global(body) { margin:0; }
  .pm-root { display:flex; flex-direction:column; min-height:100vh; background:#0A1628; color:#CBD5E1; font-family:'Inter',system-ui,sans-serif; font-size:13px; }

  /* TOPBAR */
  .pm-topbar { height:58px; background:#0D1F3C; border-bottom:1px solid #1E3A5F; display:flex; align-items:center; padding:0 20px; gap:16px; position:sticky; top:0; z-index:50; }
  .pm-brand { display:flex; align-items:center; gap:10px; flex-shrink:0; }
  .pm-brand-icon { width:36px; height:36px; background:#1D4ED820; border:1px solid #1D4ED840; border-radius:10px; display:flex; align-items:center; justify-content:center; font-size:18px; }
  .pm-brand-name { font-size:14px; font-weight:800; color:#F1F5F9; }
  .pm-brand-sub { font-size:9px; color:#64748B; text-transform:uppercase; letter-spacing:.08em; }
  .pm-topbar-center { flex:1; display:flex; align-items:center; gap:8px; }
  .pm-breadcrumb { background:none; border:none; color:#60A5FA; font-size:12px; cursor:pointer; font-family:inherit; padding:4px 8px; border-radius:6px; }
  .pm-breadcrumb:hover { background:#1E3A5F; }
  .pm-breadcrumb-sep { color:#475569; }
  .pm-breadcrumb-current { font-size:13px; font-weight:600; color:#F1F5F9; }
  .pm-page-title { font-size:14px; font-weight:700; color:#F1F5F9; }
  .pm-rb-status-pill { font-size:9px; font-weight:700; padding:2px 8px; border-radius:999px; border:1px solid; letter-spacing:.06em; }
  .pm-topbar-right { display:flex; align-items:center; gap:8px; flex-shrink:0; }
  .pm-clock { font-size:11px; color:#475569; font-family:monospace; }

  /* MAIN */
  .pm-main { flex:1; padding:20px; display:flex; flex-direction:column; gap:16px; max-width:1400px; width:100%; margin:0 auto; box-sizing:border-box; }

  /* SUBTABS */
  .pm-subtabs { display:flex; gap:4px; background:#0D1F3C; border:1px solid #1E3A5F; border-radius:10px; padding:4px; align-self:flex-start; }
  .pm-subtab { padding:6px 16px; border-radius:7px; border:none; background:transparent; font-family:inherit; font-size:12px; font-weight:500; color:#64748B; cursor:pointer; transition:all .15s; white-space:nowrap; }
  .pm-subtab:hover { color:#CBD5E1; }
  .pm-subtab.active { background:#1D4ED8; color:#fff; font-weight:700; }

  /* STAT CARDS */
  .pm-stat-row { display:grid; grid-template-columns:repeat(5,1fr); gap:12px; }
  .pm-stat-card { background:#0D1F3C; border:1px solid #1E3A5F; border-radius:12px; padding:16px; text-align:center; }
  .pm-stat-icon { font-size:20px; margin-bottom:6px; }
  .pm-stat-val { font-size:26px; font-weight:800; line-height:1; margin-bottom:4px; }
  .pm-stat-label { font-size:10px; color:#64748B; font-weight:600; text-transform:uppercase; letter-spacing:.05em; }
  .pm-mini-bar { height:4px; background:#1E3A5F; border-radius:999px; margin-top:8px; overflow:hidden; }

  /* RUNBOOK LIST */
  .pm-rb-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(300px,1fr)); gap:14px; }
  .pm-rb-card { background:#0D1F3C; border:1px solid #1E3A5F; border-radius:12px; padding:18px; cursor:pointer; transition:all .15s; display:flex; flex-direction:column; gap:10px; }
  .pm-rb-card:hover { border-color:#1D4ED8; transform:translateY(-2px); box-shadow:0 8px 24px #00000040; }
  .pm-rb-card-top { display:flex; align-items:center; justify-content:space-between; }
  .pm-rb-type-badge { font-size:9px; font-weight:700; color:#06B6D4; background:#06B6D418; border:1px solid #06B6D430; padding:2px 8px; border-radius:4px; letter-spacing:.06em; }
  .pm-rb-status { font-size:9px; font-weight:700; padding:2px 8px; border-radius:999px; border:1px solid; text-transform:capitalize; }
  .pm-rb-name { font-size:15px; font-weight:700; color:#F1F5F9; }
  .pm-rb-desc { font-size:11px; color:#64748B; }
  .pm-rb-meta { display:flex; gap:10px; font-size:10px; color:#64748B; flex-wrap:wrap; }
  .pm-rb-footer { display:flex; align-items:center; justify-content:space-between; padding-top:8px; border-top:1px solid #1E3A5F; }
  .pm-rb-chips { display:flex; gap:6px; }
  .pm-chip { font-size:10px; background:#1E3A5F; color:#94A3B8; padding:2px 8px; border-radius:4px; }
  .pm-rb-by { font-size:10px; color:#475569; }

  /* INFO GRID */
  .pm-info-grid { display:grid; grid-template-columns:1fr 1fr; gap:14px; }
  .pm-info-card { background:#0D1F3C; border:1px solid #1E3A5F; border-radius:12px; padding:16px; }
  .pm-info-title { font-size:12px; font-weight:700; color:#94A3B8; margin-bottom:12px; text-transform:uppercase; letter-spacing:.06em; }
  .pm-info-rows { display:flex; flex-direction:column; gap:8px; }
  .pm-info-row { display:flex; justify-content:space-between; font-size:12px; padding:6px 0; border-bottom:1px solid #1E3A5F30; }
  .pm-info-row:last-child { border:none; }
  .pm-info-row span:first-child { color:#64748B; }
  .pm-info-val { font-weight:600; color:#CBD5E1; }

  /* TEAM MINI */
  .pm-team-mini { display:flex; flex-direction:column; gap:6px; }
  .pm-member-chip { display:flex; align-items:center; gap:8px; padding:6px 0; border-bottom:1px solid #1E3A5F30; }
  .pm-member-chip:last-child { border:none; }
  .pm-member-name { font-size:12px; font-weight:600; color:#CBD5E1; }
  .pm-member-role { font-size:10px; color:#64748B; }

  /* SEQUENCE FLOW */
  .pm-section-card { background:#0D1F3C; border:1px solid #1E3A5F; border-radius:12px; }
  .pm-section-hdr { display:flex; align-items:center; justify-content:space-between; padding:14px 16px; border-bottom:1px solid #1E3A5F; font-size:13px; font-weight:700; color:#94A3B8; }
  .pm-sequence-flow { display:flex; align-items:center; gap:8px; padding:16px; overflow-x:auto; flex-wrap:wrap; }
  .pm-seq-node { background:#0A1628; border:1px solid; border-radius:10px; padding:12px; text-align:center; min-width:110px; }
  .pm-seq-num { width:24px; height:24px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:11px; font-weight:700; color:#fff; margin:0 auto 6px; }
  .pm-seq-name { font-size:11px; font-weight:600; color:#CBD5E1; font-family:monospace; }
  .pm-seq-who { font-size:10px; color:#64748B; margin-top:3px; }
  .pm-seq-status { font-size:9px; font-weight:700; margin-top:4px; text-transform:uppercase; letter-spacing:.05em; }
  .pm-seq-arrow { font-size:16px; color:#1E3A5F; flex-shrink:0; }

  /* SERVER TABLE */
  .pm-server-table-wrap { background:#0D1F3C; border:1px solid #1E3A5F; border-radius:12px; overflow:hidden; }
  .pm-table { width:100%; border-collapse:collapse; }
  .pm-table thead tr { background:#0A1628; border-bottom:1px solid #1E3A5F; }
  .pm-table th { padding:10px 14px; text-align:left; font-size:10px; font-weight:700; color:#64748B; text-transform:uppercase; letter-spacing:.06em; white-space:nowrap; }
  .pm-table tbody tr { border-bottom:1px solid #1E3A5F30; transition:background .1s; }
  .pm-table tbody tr:hover { background:#0A1628; }
  .pm-table tbody tr:last-child { border:none; }
  .pm-table td { padding:12px 14px; vertical-align:middle; }
  .pm-seq-cell { display:flex; align-items:center; gap:4px; }
  .pm-seq-badge { width:26px; height:26px; border-radius:6px; background:#1D4ED8; color:#fff; display:flex; align-items:center; justify-content:center; font-size:12px; font-weight:700; flex-shrink:0; }
  .pm-seq-badge-sm { width:20px; height:20px; font-size:10px; border-radius:4px; }
  .pm-seq-btns { display:flex; flex-direction:column; gap:1px; }
  .pm-seq-btn { background:#1E3A5F; border:none; color:#94A3B8; font-size:9px; padding:1px 4px; cursor:pointer; border-radius:3px; line-height:1.4; }
  .pm-seq-btn:hover { background:#1D4ED8; color:#fff; }
  .pm-srv-name { font-size:13px; font-weight:600; color:#F1F5F9; font-family:monospace; }
  .pm-srv-rg { font-size:10px; color:#64748B; margin-top:2px; }
  .pm-srv-note { font-size:10px; color:#F59E0B; margin-top:2px; }
  .pm-person-cell { display:flex; align-items:center; gap:8px; }
  .pm-mins { font-size:11px; font-family:monospace; color:#94A3B8; }
  .pm-status-select { background:#0A1628; border:1px solid #1E3A5F; border-radius:6px; font-family:inherit; font-size:11px; font-weight:700; padding:4px 8px; cursor:pointer; outline:none; }
  .pm-del-btn { background:none; border:none; cursor:pointer; font-size:14px; padding:4px 8px; border-radius:6px; transition:background .1s; }
  .pm-del-btn:hover { background:#EF444420; }

  /* CHECKLIST */
  .pm-checklist-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(320px,1fr)); gap:14px; }
  .pm-checklist-card { background:#0D1F3C; border:1px solid #1E3A5F; border-radius:12px; overflow:hidden; }
  .pm-checklist-hdr { display:flex; align-items:center; gap:8px; padding:12px 14px; background:#0A1628; border-bottom:1px solid #1E3A5F; }
  .pm-cl-server-name { font-size:13px; font-weight:700; color:#F1F5F9; font-family:monospace; flex:1; }
  .pm-cl-assigned { font-size:10px; color:#64748B; }
  .pm-phase-block { padding:12px 14px; border-bottom:1px solid #1E3A5F30; }
  .pm-phase-block:last-child { border:none; }
  .pm-phase-label { font-size:9px; font-weight:700; letter-spacing:.08em; margin-bottom:8px; }
  .pm-phase-pre { color:#60A5FA; }
  .pm-phase-post { color:#4ADE80; }
  .pm-check-row { display:flex; align-items:flex-start; gap:8px; padding:5px 0; cursor:pointer; border-radius:4px; padding:4px 6px; transition:background .1s; }
  .pm-check-row:hover { background:#1E3A5F30; }
  .pm-check-row.checked .pm-check-text { text-decoration:line-through; color:#475569; }
  .pm-check-text { font-size:11px; color:#CBD5E1; flex:1; line-height:1.4; }
  .pm-check-by { font-size:9px; color:#4ADE80; flex-shrink:0; }
  .pm-check-row input[type=checkbox] { accent-color:#22C55E; margin-top:2px; flex-shrink:0; }

  /* TEAM */
  .pm-team-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(250px,1fr)); gap:12px; }
  .pm-team-card { background:#0D1F3C; border:1px solid #1E3A5F; border-radius:12px; padding:16px; display:flex; align-items:center; gap:12px; }
  .pm-team-avatar { width:42px; height:42px; border-radius:50%; background:#1D4ED820; border:2px solid #1D4ED840; display:flex; align-items:center; justify-content:center; font-size:14px; font-weight:700; color:#60A5FA; flex-shrink:0; }
  .pm-team-info { flex:1; min-width:0; }
  .pm-team-name { font-size:13px; font-weight:700; color:#F1F5F9; }
  .pm-team-role { font-size:11px; color:#64748B; }
  .pm-team-contact { font-size:10px; color:#475569; margin-top:2px; }

  /* TOOLBAR */
  .pm-toolbar { display:flex; align-items:center; justify-content:space-between; gap:12px; }
  .pm-toolbar-info { font-size:12px; color:#64748B; }

  /* AVATAR */
  .pm-avatar-sm { width:26px; height:26px; border-radius:50%; background:#1E3A5F; display:flex; align-items:center; justify-content:center; font-size:9px; font-weight:700; color:#CBD5E1; flex-shrink:0; }

  /* BUTTONS */
  .pm-btn-primary { background:#1D4ED8; color:#fff; border:none; border-radius:8px; padding:8px 16px; font-family:inherit; font-size:12px; font-weight:700; cursor:pointer; transition:opacity .15s; white-space:nowrap; }
  .pm-btn-primary:hover { opacity:.85; }
  .pm-btn-outline { background:#0D1F3C; border:1px solid #1E3A5F; color:#94A3B8; border-radius:8px; padding:7px 14px; font-family:inherit; font-size:12px; cursor:pointer; transition:all .15s; }
  .pm-btn-outline:hover { border-color:#60A5FA; color:#60A5FA; }
  .pm-btn-danger { background:#7F1D1D; border:1px solid #DC2626; color:#F87171; border-radius:8px; padding:7px 14px; font-family:inherit; font-size:12px; cursor:pointer; }
  .pm-btn-sm { background:#1E3A5F; border:1px solid #1E3A5F; border-radius:6px; padding:4px 10px; font-family:inherit; font-size:11px; color:#94A3B8; cursor:pointer; }
  .pm-btn-sm:hover { color:#F1F5F9; }
  .pm-mt { margin-top:8px; }

  /* MODAL */
  .pm-overlay { position:fixed; inset:0; background:rgba(0,0,0,.7); backdrop-filter:blur(4px); z-index:100; display:flex; align-items:center; justify-content:center; padding:20px; }
  .pm-modal { background:#0D1F3C; border:1px solid #1E3A5F; border-radius:14px; width:100%; max-width:500px; max-height:90vh; overflow-y:auto; box-shadow:0 24px 80px rgba(0,0,0,.6); }
  .pm-modal-hdr { display:flex; align-items:center; justify-content:space-between; padding:16px 20px; border-bottom:1px solid #1E3A5F; font-size:14px; font-weight:700; color:#F1F5F9; }
  .pm-modal-close { background:none; border:none; cursor:pointer; color:#64748B; font-size:16px; padding:4px; border-radius:4px; }
  .pm-modal-close:hover { color:#F1F5F9; }
  .pm-modal-body { padding:20px; display:flex; flex-direction:column; gap:0; }
  .pm-fg { display:flex; flex-direction:column; gap:5px; margin-bottom:12px; }
  .pm-fg label { font-size:10px; font-weight:700; color:#64748B; text-transform:uppercase; letter-spacing:.05em; }
  .pm-fg input, .pm-fg select, .pm-fg textarea { background:#0A1628; border:1.5px solid #1E3A5F; border-radius:8px; color:#CBD5E1; font-family:inherit; font-size:12px; padding:8px 10px; outline:none; width:100%; box-sizing:border-box; transition:border-color .15s; }
  .pm-fg input:focus, .pm-fg select:focus, .pm-fg textarea:focus { border-color:#1D4ED8; }
  .pm-fg textarea { resize:vertical; }
  .pm-form2 { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
  .pm-modal-btn { background:#1D4ED8; color:#fff; border:none; border-radius:8px; padding:10px; font-family:inherit; font-size:13px; font-weight:700; cursor:pointer; width:100%; margin-top:6px; }
  .pm-modal-btn:hover { opacity:.85; }
  .pm-divider { text-align:center; font-size:10px; color:#475569; margin:6px 0 10px; position:relative; }
  .pm-divider::before,.pm-divider::after { content:''; position:absolute; top:50%; width:40%; height:1px; background:#1E3A5F; }
  .pm-divider::before { left:0; } .pm-divider::after { right:0; }

  /* MISC */
  .pm-loading { text-align:center; color:#64748B; padding:40px; }
  .pm-empty-state { text-align:center; padding:60px 20px; }
  .pm-empty-icon { font-size:40px; margin-bottom:12px; }
  .pm-empty-title { font-size:16px; font-weight:700; color:#CBD5E1; margin-bottom:6px; }
  .pm-empty-sub { font-size:12px; color:#64748B; }
  .pm-empty-small { font-size:11px; color:#475569; text-align:center; padding:8px; }
  .pm-saving { font-size:10px; color:#F59E0B; }
  .pm-footer { height:36px; background:#0D1F3C; border-top:1px solid #1E3A5F; display:flex; align-items:center; justify-content:space-between; padding:0 20px; font-size:10px; color:#475569; font-family:monospace; }
</style>
