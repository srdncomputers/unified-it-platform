<!--
  Overview.svelte — Unified cross-cloud home page.
  Replaces the connector-selection landing screen with KPIs, platform health,
  and an active alerts inbox preview.

  Wire it as the new default route content. Pass in real data once the
  cross-cloud aggregator is in place; for now the snapshot prop accepts mock data.

  Usage:
    <Overview
      user="Rupesh"
      snapshot={{
        resources: 247, resourcesDelta: 12,
        costMTD: 8412, costDeltaPct: -3,
        health: 87, healthDelta: 4,
        alertsTotal: 12, alertsCritical: 3
      }}
      platforms={platformHealth}
      alerts={activeAlerts}
      on:openAlerts on:openPlatform on:openAgent
    />
-->
<script>
  let {
    user = 'there',
    snapshot = { resources: 0, resourcesDelta: 0, costMTD: 0, costDeltaPct: 0, health: 0, healthDelta: 0, alertsTotal: 0, alertsCritical: 0 },
    platforms = [],
    alerts = []
  } = $props();

  const greeting = $derived(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  });

  const subline = $derived(
    `${platforms.filter(p => p.status === 'ok').length} clouds healthy · ` +
    `${snapshot.alertsTotal} active alerts · ` +
    `spending tracking ${snapshot.costDeltaPct < 0 ? `${Math.abs(snapshot.costDeltaPct)}% under` : `${snapshot.costDeltaPct}% over`} budget this month.`
  );
</script>

<div class="page">
  <h2 class="hello">
    {greeting()}, {user}.
    <span class="sub">{subline}</span>
  </h2>

  <div class="kpis">
    <div class="kpi">
      <div class="lbl">Resources</div>
      <div class="v">{snapshot.resources}</div>
      <div class="delta {snapshot.resourcesDelta >= 0 ? 'up' : 'down'}">
        {snapshot.resourcesDelta >= 0 ? '▲' : '▼'} {Math.abs(snapshot.resourcesDelta)} <span class="muted">vs last week</span>
      </div>
    </div>
    <div class="kpi">
      <div class="lbl">Cost · MTD</div>
      <div class="v">${snapshot.costMTD.toLocaleString()}</div>
      <div class="delta {snapshot.costDeltaPct < 0 ? 'up' : 'down'}">
        {snapshot.costDeltaPct < 0 ? '▼' : '▲'} {Math.abs(snapshot.costDeltaPct)}% <span class="muted">vs forecast</span>
      </div>
    </div>
    <div class="kpi">
      <div class="lbl">Health</div>
      <div class="v">{snapshot.health}<span class="u">/100</span></div>
      <div class="delta {snapshot.healthDelta >= 0 ? 'up' : 'down'}">
        {snapshot.healthDelta >= 0 ? '▲' : '▼'} {Math.abs(snapshot.healthDelta)} pts <span class="muted">vs last scan</span>
      </div>
    </div>
    <div class="kpi alerts" on:click role="button" tabindex="0">
      <div class="lbl warn">Alerts</div>
      <div class="v warn">{snapshot.alertsTotal}</div>
      <div class="delta flat">{snapshot.alertsCritical} critical <span class="muted">· tap to open</span></div>
    </div>
  </div>

  <div class="grid-2">
    <div class="panel">
      <div class="panel-hd">
        <h4>Platform health</h4>
        <span class="count">{platforms.filter(p => p.status !== 'disconnected').length} connected</span>
      </div>
      <div class="panel-bd">
        {#each platforms as p}
          <div class="plat" on:click role="button" tabindex="0">
            <div class="ico" style:background={`#${p.color ?? '5b6470'}`}>{p.shortName?.slice(0,2) ?? '?'}</div>
            <div>
              <div class="nm">{p.name}</div>
              <div class="mt">{p.meta ?? ''}</div>
            </div>
            <div class="bar"><span style:width={`${p.score ?? 0}%`} class={p.status}></span></div>
            <span class="pill {p.status}">{p.status === 'ok' ? 'healthy' : p.status}</span>
          </div>
        {/each}
      </div>
    </div>

    <div class="panel">
      <div class="panel-hd">
        <h4>Active alerts</h4>
        <span class="count crit">{snapshot.alertsCritical} critical</span>
      </div>
      <div class="panel-bd no-pad">
        {#each alerts.slice(0, 5) as a}
          <div class="alert {a.sev}" on:click role="button" tabindex="0">
            <span class="alert-dot {a.sev}"></span>
            <div>
              <div class="ti">{a.title}</div>
              <div class="mt">{a.source}</div>
            </div>
            <div class="tm">{a.time}</div>
          </div>
        {/each}
      </div>
    </div>
  </div>
</div>

<style>
  .page { padding: 24px 28px; max-width: 1400px; color: #e6edf3; font-family: inherit; }
  .hello { font-size: 22px; font-weight: 700; letter-spacing: -.4px; margin: 0 0 4px; }
  .hello .sub { display: block; font-size: 13px; color: #7d8590; font-weight: 400; margin-top: 4px; letter-spacing: 0; }
  .kpis { display: grid; grid-template-columns: repeat(4,1fr); gap: 12px; margin: 18px 0; }
  .kpi { background: #141a24; border: 1px solid #27313f; border-radius: 11px; padding: 14px 16px; }
  .kpi.alerts { cursor: pointer; }
  .kpi.alerts:hover { border-color: #3b82f6; }
  .kpi .lbl { font-family: 'JetBrains Mono', monospace; font-size: 9.5px; color: #7d8590;
              text-transform: uppercase; letter-spacing: .1em; margin-bottom: 8px; }
  .kpi .lbl.warn { color: #d29922; }
  .kpi .v { font-size: 26px; font-weight: 700; letter-spacing: -.5px; line-height: 1;
            font-family: 'JetBrains Mono', monospace; color: #e6edf3; }
  .kpi .v.warn { color: #d29922; }
  .kpi .v .u { font-size: 11px; color: #7d8590; margin-left: 3px; font-weight: 500; }
  .delta { margin-top: 8px; font-family: 'JetBrains Mono', monospace; font-size: 10.5px; }
  .delta.up { color: #3fb950; } .delta.down { color: #f85149; } .delta.flat { color: #7d8590; }
  .delta .muted { color: #7d8590; }

  .grid-2 { display: grid; grid-template-columns: 1.4fr 1fr; gap: 14px; }
  .panel { background: #141a24; border: 1px solid #27313f; border-radius: 11px; overflow: hidden; }
  .panel-hd { display: flex; gap: 10px; padding: 13px 16px; align-items: center; border-bottom: 1px solid #27313f; }
  .panel-hd h4 { margin: 0; font-size: 13px; font-weight: 700; }
  .count { font-family: 'JetBrains Mono', monospace; font-size: 10px; color: #7d8590;
           background: #0a0e14; padding: 2px 7px; border-radius: 99px; }
  .count.crit { color: #f85149; background: #f8514922; }
  .panel-bd { padding: 8px 10px; }
  .panel-bd.no-pad { padding: 0; }

  .plat { display: grid; grid-template-columns: 32px 1fr 100px 70px; align-items: center; gap: 10px;
          padding: 10px; border-radius: 7px; cursor: pointer; }
  .plat + .plat { border-top: 1px solid #1d2532; }
  .plat:hover { background: #1a212c; }
  .ico { width: 26px; height: 26px; border-radius: 6px; display: flex; align-items: center;
         justify-content: center; color: #fff; font-family: 'JetBrains Mono', monospace; font-size: 9px; font-weight: 700; }
  .nm { font-size: 12.5px; font-weight: 600; }
  .mt { font-size: 10.5px; color: #7d8590; margin-top: 2px; font-family: 'JetBrains Mono', monospace; }
  .bar { height: 6px; border-radius: 99px; background: #0a0e14; overflow: hidden; }
  .bar > span { display: block; height: 100%; border-radius: 99px; background: #3b82f6; }
  .bar > span.ok { background: #3fb950; }
  .bar > span.warn { background: #d29922; }
  .bar > span.bad { background: #f85149; }

  .pill { display: inline-flex; align-items: center; padding: 3px 8px; border-radius: 99px; font-size: 10.5px; }
  .pill.ok   { background: #3fb95022; color: #3fb950; }
  .pill.warn { background: #d2992222; color: #d29922; }
  .pill.bad  { background: #f8514922; color: #f85149; }
  .pill.disconnected { background: #212a37; color: #7d8590; }

  .alert { display: grid; grid-template-columns: auto 1fr auto; gap: 11px; padding: 11px 14px;
           align-items: center; cursor: pointer; }
  .alert + .alert { border-top: 1px solid #1d2532; }
  .alert:hover { background: #1a212c; }
  .alert-dot { width: 8px; height: 8px; border-radius: 50%; }
  .alert-dot.crit { background: #f85149; box-shadow: 0 0 6px #f85149; }
  .alert-dot.warn { background: #d29922; }
  .alert-dot.info { background: #3b82f6; }
  .ti { font-size: 12.5px; font-weight: 600; }
  .alert .mt { font-size: 10.5px; color: #7d8590; font-family: 'JetBrains Mono', monospace; }
  .tm { font-family: 'JetBrains Mono', monospace; font-size: 10px; color: #7d8590; white-space: nowrap; }
</style>
