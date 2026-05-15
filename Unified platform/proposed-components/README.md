# Proposed Components

Drop-in Svelte 5 components for the SRDN Unified IT portal — implement the P0
findings from the enhancement review.

| File | Solves |
| --- | --- |
| `Overview.svelte` | No cross-platform home (P0) |
| `CommandPalette.svelte` | No global search / ⌘K (P0) |
| `ToolResultCard.svelte` | Plain-text agent answers (P0) |

## Install

```bash
cp proposed-components/*.svelte src/lib/
```

Each file's top comment shows the exact wiring snippet for `+page.svelte`.

## Suggested integration order

1. **`CommandPalette`** — lowest risk; mount once near the root, owns `⌘K`/`Ctrl+K`.
2. **`Overview`** — new default route; collect snapshot from the existing
   cloud connectors (resource count, MTD cost, alert count). Falls back
   gracefully when a connector is `disconnected`.
3. **`ToolResultCard`** — wrap structured tool returns (lists of VMs, S3
   buckets, alerts, RDS rows) instead of pre-wrapping JSON.

## Style tokens used

All three files inline the same palette so they drop in without a token
import. If/when you extract design tokens to a shared module, the values are:

```
bg      #0a0e14        text    #e6edf3
bg2     #141a24        text3   #aab1b8
bg3     #1a212c        text4   #7d8590
border  #27313f        text5   #5b6470
accent  #3b82f6        good    #3fb950
warn    #d29922        danger  #f85149
```

## Notes

- All components are **Svelte 5 runes** (`$state`, `$derived`, `$props`,
  `$effect`, `$bindable`) to match the rest of the codebase.
- `CommandPalette` owns the global keybind via `<svelte:window>` — mount it once.
- `ToolResultCard` is data-shape agnostic: pass `columns` + `rows`. Each column
  may declare `mono`, `bold`, `kind:'pill'`, or `warnIf:(row)=>boolean`.
- No external dependencies beyond what's already in `package.json`.
