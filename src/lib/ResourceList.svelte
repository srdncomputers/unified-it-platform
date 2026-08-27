<!--
  ResourceList.svelte
  Shows a filtered list of resources by type, with Excel export.
-->
<script>
  let { resources = [], title = '', platform = '', onClose = () => {}, onClickRow = () => {} } = $props();

  // ── Columns to NEVER show (internal DB fields) ────────
  const SKIP = new Set([
    'id', 'user_id', 'account_id',
    'created_at', 'updated_at', 'last_updated',
    'extra_data', 'resource_type', 'platform', 'provider', 'properties'
  ]);

  // ── Friendly column labels ─────────────────────────────
  const LABELS = {
    name:           'Name',
    resource_group: 'Resource Group',
    location:       'Location / Region',
    size:           'Size / Type',
    status:         'Status',
    state:          'State',
    instanceId:     'Instance ID',
    instanceType:   'Instance Type',
    az:             'Availability Zone',
    region:         'Region',
    engine:         'Engine',
    runtime:        'Runtime',
    memory:         'Memory',
    nodeCount:      'Nodes',
    storageClass:   'Storage Class',
    kind:           'Kind',
    sku:            'SKU',
    osType:         'OS Type',
  };

  function fmtKey(k) {
    return LABELS[k] || k.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
  }

  // Derive visible columns — skip internals, keep meaningful ones
  const cols = $derived(
    resources.length
      ? Object.keys(resources[0]).filter(k => !SKIP.has(k) && resources.some(r => r[k] && r[k] !== '—'))
      : []
  );

  // ── Excel export (clean columns only) ─────────────────
  function exportExcel() {
    if (!resources.length) return;
    const header = cols.map(fmtKey).join(',');
    const rows = resources.map(r =>
      cols.map(c => {
        const v = r[c] ?? '';
        return String(v).includes(',') || String(v).includes('\n')
          ? `"${String(v).replace(/"/g,'""')}"`
          : String(v);
      }).join(',')
    );
    const csv  = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type:'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    a.download = `${platform}-${title.replace(/\s+/g,'-').toLowerCase()}-${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function statusColor(s) {
    const v = (s||'').toLowerCase();
    if (['running','active','available','healthy','ok','runnable','succeeded'].some(x=>v.includes(x))) return '#3fb950';
    if (['stopped','disabled','deallocated','terminated','failed'].some(x=>v.includes(x))) return '#f87171';
    return '#d29922';
  }

  function fmtVal(col, val) {
    if (val === null || val === undefined || val === '') return '—';
    if (typeof val === 'object') return JSON.stringify(val);
    return String(val);
  }
</script>

{#if resources.length > 0}
<div class="rl-overlay" onclick={onClose} role="presentation">
  <div class="rl-panel" onclick={(e)=>e.stopPropagation()} role="dialog">

    <!-- Header -->
    <div class="rl-header">
      <div class="rl-hinfo">
        <div class="rl-title">{title}</div>
        <div class="rl-sub">{platform.toUpperCase()} · {resources.length} resource{resources.length===1?'':'s'}</div>
      </div>
      <div class="rl-hactions">
        <button class="export-btn" onclick={exportExcel}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
            <line x1="12" y1="18" x2="12" y2="12"/>
            <polyline points="9 15 12 18 15 15"/>
          </svg>
          Export CSV
        </button>
        <button class="close-btn" onclick={onClose}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <path d="M18 6L6 18M6 6l12 12"/>
          </svg>
        </button>
      </div>
    </div>

    <!-- Table -->
    <div class="rl-table-wrap">
      <table class="rl-table">
        <thead>
          <tr>
            {#each cols as col}
              <th>{fmtKey(col)}</th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each resources as r}
            <tr onclick={()=>onClickRow(r)} class="clickable">
              {#each cols as col}
                <td>
                  {#if ['status','state'].includes(col)}
                    <span class="status-badge" style="color:{statusColor(r[col])};background:{statusColor(r[col])}22">
                      <span class="sdot" style="background:{statusColor(r[col])}"></span>
                      {r[col]||'—'}
                    </span>
                  {:else if col === 'name'}
                    <span class="name-cell">{fmtVal(col, r[col])}</span>
                  {:else}
                    <span class:mono={['size','az','location','region','instanceType','runtime','instanceId'].includes(col)}>
                      {fmtVal(col, r[col])}
                    </span>
                  {/if}
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    <!-- Footer -->
    <div class="rl-footer">
      <span>{resources.length} resource{resources.length===1?'':'s'} · click any row for details</span>
      <button class="export-btn-sm" onclick={exportExcel}>⬇ Download CSV</button>
    </div>

  </div>
</div>
{/if}

<style>
  .rl-overlay{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:490;backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:20px;}
  .rl-panel{background:var(--bg2);border:1px solid var(--border);border-radius:13px;width:100%;max-width:960px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 80px rgba(0,0,0,.6);animation:popIn .18s ease;}
  @keyframes popIn{from{opacity:0;transform:scale(.97)}to{opacity:1;transform:none}}

  .rl-header{display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid var(--border);flex-shrink:0;}
  .rl-hinfo{flex:1;}
  .rl-title{font-size:16px;font-weight:800;color:var(--text);margin-bottom:2px;}
  .rl-sub{font-size:11px;color:var(--text4);font-family:'JetBrains Mono',monospace;}
  .rl-hactions{display:flex;align-items:center;gap:8px;}

  .export-btn{display:flex;align-items:center;gap:6px;background:#166534;border:1px solid #14532d;color:#4ade80;padding:7px 14px;border-radius:7px;font-family:'Inter',sans-serif;font-size:12px;font-weight:600;cursor:pointer;transition:all .14s;}
  .export-btn:hover{background:#14532d;color:#86efac;}
  .close-btn{background:var(--bg4);border:1px solid var(--border);color:var(--text4);width:32px;height:32px;border-radius:7px;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:all .14s;}
  .close-btn:hover{background:var(--border);color:var(--text);}

  .rl-table-wrap{flex:1;overflow:auto;}
  .rl-table{width:100%;border-collapse:collapse;font-size:12px;}
  .rl-table thead th{position:sticky;top:0;background:var(--bg);padding:10px 14px;text-align:left;font-family:'JetBrains Mono',monospace;font-size:9.5px;color:var(--text4);text-transform:uppercase;letter-spacing:.08em;font-weight:700;border-bottom:1px solid var(--border);white-space:nowrap;}
  .rl-table tbody tr{border-bottom:1px solid var(--border);transition:background .1s;}
  .rl-table tbody tr.clickable{cursor:pointer;}
  .rl-table tbody tr.clickable:hover{background:var(--accent-bg);}
  .rl-table tbody td{padding:10px 14px;color:var(--text2);vertical-align:middle;white-space:nowrap;max-width:280px;overflow:hidden;text-overflow:ellipsis;}
  .name-cell{font-weight:600;color:var(--text);}
  .mono{font-family:'JetBrains Mono',monospace;font-size:11px;color:var(--text3);}

  .status-badge{display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border-radius:99px;font-size:10.5px;font-weight:600;}
  .sdot{width:5px;height:5px;border-radius:50%;flex-shrink:0;}

  .rl-footer{display:flex;align-items:center;justify-content:space-between;padding:10px 20px;border-top:1px solid var(--border);font-size:11px;color:var(--text4);flex-shrink:0;}
  .export-btn-sm{background:none;border:none;color:var(--accent-t);font-size:11px;cursor:pointer;font-family:inherit;padding:0;}
  .export-btn-sm:hover{text-decoration:underline;}
</style>
