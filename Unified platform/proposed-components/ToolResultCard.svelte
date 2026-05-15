<!--
  ToolResultCard.svelte — renders an agent tool call's structured result as a
  sortable, exportable card. Replaces pre-wrapped text in chat bubbles.

  Usage:
    <ToolResultCard
      tool="list_vms"
      args={{ region:'eastus2', tag:'env=prod' }}
      duration_ms={412}
      columns={[
        { key:'name',   label:'Name',          mono:false, bold:true },
        { key:'status', label:'Status',        kind:'pill' },
        { key:'size',   label:'Size',          mono:true },
        { key:'rg',     label:'Resource group',mono:true },
        { key:'backup', label:'Last backup',   mono:true, warnIf:(row)=>!row.backupOk },
      ]}
      rows={vmRows}
      on:pin={() => pinArtifact(vmRows)}
      on:export={() => exportCsv(vmRows)}
    />
-->
<script>
  let { tool, args = {}, duration_ms, columns = [], rows = [] } = $props();

  let sortCol = $state(null);
  let sortDir = $state('asc'); // 'asc' | 'desc'

  function toggleSort(col) {
    if (!col.sortable && col.sortable !== undefined) return;
    if (sortCol === col.key) sortDir = sortDir === 'asc' ? 'desc' : 'asc';
    else { sortCol = col.key; sortDir = 'asc'; }
  }

  const sortedRows = $derived(() => {
    if (!sortCol) return rows;
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = a[sortCol], bv = b[sortCol];
      if (av == null) return 1;
      if (bv == null) return -1;
      const cmp = typeof av === 'number' && typeof bv === 'number'
        ? av - bv
        : String(av).localeCompare(String(bv));
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  });

  // Format args as "key:value · key:value"
  const argsText = $derived(
    Object.entries(args).map(([k, v]) => `${k}:${v}`).join(' · ')
  );

  function pillClass(value) {
    const v = String(value).toLowerCase();
    if (['running','healthy','ok','success','active'].includes(v)) return 'ok';
    if (['stopped','disabled','muted','pending'].includes(v))     return 'muted';
    if (['warn','warning','degraded'].includes(v))                return 'warn';
    if (['failed','error','critical','down'].includes(v))         return 'bad';
    return 'muted';
  }
</script>

<div class="tool">
  <div class="hd">
    <span class="op">↳ {tool}{argsText ? ` · ${argsText}` : ''}</span>
    <span class="ok">✓ {rows.length} result{rows.length === 1 ? '' : 's'}{duration_ms ? ` · ${duration_ms} ms` : ''}</span>
  </div>

  {#if rows.length === 0}
    <div class="empty">Tool returned no rows.</div>
  {:else}
    <table class="tbl">
      <thead>
        <tr>
          {#each columns as col}
            <th on:click={() => toggleSort(col)} class:sortable={col.sortable !== false}>
              {col.label}
              {#if col.sortable !== false}
                <span class="srt">{sortCol === col.key ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}</span>
              {/if}
            </th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each sortedRows() as row}
          <tr>
            {#each columns as col}
              {@const val = row[col.key]}
              {@const warn = col.warnIf?.(row)}
              <td class:mono={col.mono} class:bold={col.bold} class:warn-cell={warn}>
                {#if col.kind === 'pill'}
                  <span class="pill {pillClass(val)}"><span class="dot"></span>{val}</span>
                {:else}
                  {val}{#if warn} ⚠{/if}
                {/if}
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}

  <div class="ft">
    <button class="chip" on:click>📌 Pin</button>
    <button class="chip" on:click>⬇ CSV</button>
    <button class="chip" on:click>🔗 Open in console</button>
    <slot name="footer-extra" />
  </div>
</div>

<style>
  .tool { background: #141a24; border: 1px solid #27313f; border-radius: 10px; margin-top: 10px;
          overflow: hidden; font-size: 12px; color: #c9d1d9; font-family: inherit; }
  .hd { display: flex; align-items: center; gap: 8px; padding: 9px 13px; background: #1a212c;
        border-bottom: 1px solid #27313f; font-family: 'JetBrains Mono', monospace; font-size: 10.5px; color: #aab1b8; }
  .hd .ok { color: #3fb950; margin-left: auto; }
  .empty { padding: 24px; text-align: center; color: #7d8590; font-size: 12px; }
  .tbl { width: 100%; border-collapse: collapse; font-size: 11.5px; }
  .tbl th { text-align: left; padding: 8px 13px; background: #1a212c; font-family: 'JetBrains Mono', monospace;
            font-size: 10px; color: #7d8590; text-transform: uppercase; letter-spacing: .08em; font-weight: 600;
            border-bottom: 1px solid #27313f; user-select: none; }
  .tbl th.sortable { cursor: pointer; }
  .tbl th.sortable:hover { color: #c9d1d9; }
  .tbl th .srt { margin-left: 4px; opacity: .5; }
  .tbl td { padding: 8px 13px; color: #c9d1d9; border-bottom: 1px solid #1d2532; }
  .tbl tr:last-child td { border-bottom: 0; }
  .tbl tr:hover { background: #1a212c; }
  .tbl td.mono { font-family: 'JetBrains Mono', monospace; font-size: 11px; color: #aab1b8; }
  .tbl td.bold { font-weight: 600; color: #e6edf3; }
  .tbl td.warn-cell { color: #f85149; }
  .ft { display: flex; gap: 8px; padding: 9px 13px; border-top: 1px solid #27313f; background: #1a212c; }
  .chip { background: #0a0e14; border: 1px solid #27313f; color: #aab1b8;
          padding: 4px 9px; border-radius: 6px; font-size: 11px; cursor: pointer; font-family: inherit; }
  .chip:hover { border-color: #3b82f6; color: #7faaff; }
  .pill { display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px; border-radius: 99px; font-size: 10.5px; font-weight: 500; }
  .pill .dot { width: 5px; height: 5px; border-radius: 50%; }
  .pill.ok    { background: #3fb95022; color: #3fb950; } .pill.ok .dot    { background: #3fb950; }
  .pill.warn  { background: #d2992222; color: #d29922; } .pill.warn .dot  { background: #d29922; }
  .pill.bad   { background: #f8514922; color: #f85149; } .pill.bad .dot   { background: #f85149; }
  .pill.muted { background: #212a37; color: #7d8590; }   .pill.muted .dot { background: #5b6470; }
</style>
