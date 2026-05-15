<!--
  CommandPalette.svelte — ⌘K omni-search for the unified portal.

  Usage in +page.svelte:
    <script>
      import CommandPalette from '$lib/CommandPalette.svelte';
      let cmdkOpen = $state(false);
      const cmdkItems = [
        { sect:'Resources', icon:'vm',    label:'ERPAPP',           meta:'Azure · VM',     run:()=>focusResource('ERPAPP') },
        { sect:'Actions',   icon:'shield',label:'Run assessment',   meta:'action · agent', run:()=>runAssessment('azure') },
        { sect:'Pages',     icon:'bell',  label:'Alerts inbox',     meta:'navigate',       run:()=>route='/alerts' },
      ];
    </script>
    <CommandPalette bind:open={cmdkOpen} items={cmdkItems} />

  Mount once at app root. The component owns the ⌘K/Ctrl+K global shortcut.
-->
<script>
  let { open = $bindable(false), items = [], placeholder = 'Search resources, actions, knowledge…' } = $props();

  let query = $state('');
  let selected = $state(0);
  let inputEl = $state();

  const filtered = $derived(
    query.trim() === ''
      ? items
      : items.filter(i =>
          i.label.toLowerCase().includes(query.toLowerCase()) ||
          (i.meta ?? '').toLowerCase().includes(query.toLowerCase())
        )
  );

  const sections = $derived([...new Set(filtered.map(i => i.sect ?? 'Results'))]);

  // Reset on open & focus input
  $effect(() => {
    if (open) {
      query = '';
      selected = 0;
      queueMicrotask(() => inputEl?.focus());
    }
  });

  function onGlobalKey(e) {
    const isCmdK = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k';
    if (isCmdK) { e.preventDefault(); open = !open; return; }
    if (!open) return;
    if (e.key === 'Escape') { open = false; }
    else if (e.key === 'ArrowDown') { e.preventDefault(); selected = Math.min(selected + 1, filtered.length - 1); }
    else if (e.key === 'ArrowUp')   { e.preventDefault(); selected = Math.max(selected - 1, 0); }
    else if (e.key === 'Enter')     { e.preventDefault(); choose(filtered[selected]); }
  }

  function choose(item) {
    if (!item) return;
    item.run?.();
    open = false;
  }
</script>

<svelte:window on:keydown={onGlobalKey} />

{#if open}
  <div class="overlay" on:click={() => open = false} role="presentation">
    <div class="cmdk" on:click|stopPropagation role="dialog" aria-label="Command palette">
      <div class="inp">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="14" height="14">
          <circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="17" y2="17"/>
        </svg>
        <input bind:this={inputEl} bind:value={query} {placeholder} on:input={() => selected = 0} />
        <span class="kbd">esc</span>
      </div>

      <div class="list">
        {#if filtered.length === 0}
          <div class="empty">No matches for "{query}"</div>
        {:else}
          {@const cursor = { i: -1 }}
          {#each sections as sect}
            <div class="sect">{sect} · {filtered.filter(i => (i.sect ?? 'Results') === sect).length}</div>
            {#each filtered.filter(i => (i.sect ?? 'Results') === sect) as it}
              {@const idx = ++cursor.i}
              <div class="row" class:on={idx === selected}
                on:mouseenter={() => selected = idx}
                on:click={() => choose(it)}
                role="button" tabindex="0">
                <span class="rico">{it.icon ?? '•'}</span>
                <span class="rlbl">{it.label}</span>
                {#if it.meta}<span class="rmeta">{it.meta}</span>{/if}
              </div>
            {/each}
          {/each}
        {/if}
      </div>

      <div class="foot">
        <span><span class="kbd">↑↓</span> navigate</span>
        <span><span class="kbd">↵</span> open</span>
        <span><span class="kbd">esc</span> close</span>
        <span class="count">{filtered.length} results</span>
      </div>
    </div>
  </div>
{/if}

<style>
  .overlay {
    position: fixed; inset: 0; background: rgba(0,0,0,.6); backdrop-filter: blur(6px);
    z-index: 100; display: flex; justify-content: center; align-items: flex-start; padding-top: 96px;
  }
  .cmdk {
    width: 600px; max-width: 92vw; background: #141a24; border: 1px solid #27313f;
    border-radius: 12px; box-shadow: 0 24px 80px rgba(0,0,0,.6); overflow: hidden;
    color: #e6edf3; font-family: inherit;
  }
  .inp { display: flex; gap: 10px; align-items: center; padding: 14px 16px; border-bottom: 1px solid #27313f; color: #7d8590; }
  .inp input { flex: 1; background: none; border: 0; outline: 0; color: #e6edf3; font: inherit; font-size: 14px; }
  .list { max-height: 380px; overflow: auto; }
  .sect { font-family: 'JetBrains Mono', monospace; font-size: 9.5px; color: #5b6470;
          text-transform: uppercase; letter-spacing: .12em; padding: 10px 16px 4px; }
  .row { display: flex; gap: 10px; align-items: center; padding: 9px 16px; font-size: 12.5px;
         color: #aab1b8; cursor: pointer; }
  .row.on { background: #3b82f622; color: #e6edf3; }
  .rico { width: 24px; height: 24px; border-radius: 6px; background: #212a37; display: flex;
          align-items: center; justify-content: center; flex-shrink: 0; font-size: 11px; }
  .rmeta { margin-left: auto; font-family: 'JetBrains Mono', monospace; font-size: 9.5px; color: #7d8590; }
  .foot { display: flex; gap: 14px; padding: 10px 16px; background: #0a0e14; border-top: 1px solid #27313f;
          font-family: 'JetBrains Mono', monospace; font-size: 9.5px; color: #7d8590; }
  .foot .count { margin-left: auto; }
  .kbd { background: #141a24; border: 1px solid #27313f; border-radius: 3px;
         padding: 1px 5px; margin-right: 5px; color: #aab1b8; font-family: 'JetBrains Mono', monospace; font-size: 9.5px; }
  .empty { padding: 30px; text-align: center; color: #7d8590; font-size: 12.5px; }
</style>
