# CLAUDE.md — Unified IT Platform Working Memory
# This file is READ FIRST before any work on this project.
# Last updated: 2026-08-27

## Project Identity
- **Name:** Unified IT Intelligence Platform (NOT "SRDN Unified IT" in the UI)
- **Live URL:** https://unified-it-platform.vercel.app
- **GitHub:** https://github.com/srdncomputers/unified-it-platform
- **Stack:** SvelteKit 5 + Supabase + Vercel + Cloudflare

## Supabase
- **Project ID:** lhqibksqvagjdttxarkb
- **URL:** https://lhqibksqvagjdttxarkb.supabase.co
- **Anon key:** eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxocWlia3NxdmFnamR0dHhhcmtiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc2NDYzMzEsImV4cCI6MjEwMzIyMjMzMX0.8KSePeABCMUl08xniO3euDPwp8zA2n7A2VejqQv2IWM
- **Email confirmation:** DISABLED (users sign up and use immediately)
- **Tables:** user_profiles, user_ai_keys, cloud_accounts, infrastructure, conversations, knowledge_base, actions_log, assessments, patch_runbooks, patch_servers, patch_checklists, patch_team
- **Schema backup:** database/schema-backup-2026-06-11.sql

## Vercel
- **Project ID:** prj_Km82B2P6TtgAUa149xOE9KGELIMx
- **Team ID:** team_Lx9hzszWtLJAwiATKXFaWwOK
- **Env vars set:** PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY
- **Auto-deploys:** on every git push to main

---

## ⚠️ CRITICAL RULES — READ BEFORE EVERY CHANGE

### Rule 1: AUTH TOKEN — MOST IMPORTANT
Every server-side API route MUST extract the user token and pass it to ALL memory.js functions.
This is the pattern — never deviate from it:

```js
// At top of every +server.js file:
import { getToken, getUserId, getDB, ... } from '$lib/memory.js';

// At start of every POST/GET handler:
const token  = getToken(request);
const userId = await getUserId(request);

// Pass BOTH to every memory.js function:
const connector = await getConnector(platform, userId, token);
const key       = await getAIApiKey('claude', userId, token);
```

The frontend MUST send the token with every fetch:
```js
async function authHeaders() {
  const session = await getSession();
  return session?.access_token
    ? { 'Content-Type':'application/json', 'Authorization': `Bearer ${session.access_token}` }
    : { 'Content-Type':'application/json' };
}
// Then: fetch('/api/connect', { headers: await authHeaders(), ... })
```

### Rule 2: BYOK — User's own API key
Every chat route MUST fetch the user's API key from Supabase and pass it to callClaude:
```js
const apiKey = await getAIApiKey('claude', userId, token);
if (!apiKey) {
  return SSE error: 'No Claude API key. Add it in Settings → AI Keys.'
}
const data = await callClaude({ model, messages, tools }, send, 4, apiKey);
```
NEVER use a server-side ANTHROPIC_API_KEY env var — this is a BYOK platform.

### Rule 3: memory.js is the ONLY DB layer
- All DB access goes through src/lib/memory.js
- getDB(token) creates an authenticated Supabase client for that user
- Every function signature: fn(args..., userId, token)
- Never create a second Supabase client elsewhere

### Rule 4: Don't touch working files unnecessarily
If a feature is working, DO NOT rewrite it — only make targeted changes.
Use patch scripts (.mjs files) for small targeted changes, not full rewrites.

### Rule 5: ResourceList — hide internal DB columns
The ResourceList.svelte SKIP set must always include:
```js
const SKIP = new Set([
  'id', 'user_id', 'account_id',
  'created_at', 'updated_at', 'last_updated',
  'extra_data', 'resource_type', 'platform', 'provider', 'properties'
]);
```
Never show user_id, account_id, or raw UUIDs to the user.

### Rule 6: get_vm_metrics needs resource group
Azure VM metrics require a resource_group. The chat/+server.js
auto-discovers it from Azure if not provided — this must always be present:
```js
case 'get_vm_metrics': {
  let targetRG = RG;
  if (!targetRG) {
    // auto-discover from Azure VM list
  }
}
```

### Rule 7: Supabase WebSocket — always pass ws
Both memory.js getDB() and supabase.js createClient() must pass ws package:
```js
import ws from 'ws';
createClient(URL, KEY, { realtime: { transport: ws } })
```

### Rule 9: Nav always shows REAL logged-in user
The nav user info must NEVER be hardcoded. Always use:
- `navInitial()` for the avatar letter
- `navName()` for the display name
- `navRole()` for the email/role
These functions read from `currentUser` and `currentProfile` state
loaded via `getUser()` and `getUserProfile()` on mount.

### Rule 8: Brand name in UI
The platform name in the UI nav is:
- ✅ "Unified IT" (bold) + "Intelligence Platform" (sub)
- ❌ Never "SRDN Unified IT" in the nav brand

---

## File Map — Key Files

| File | Purpose |
|------|---------|
| src/lib/memory.js | ALL Supabase DB operations — single source of truth |
| src/lib/supabase.js | Client-side Supabase (login, settings page) |
| src/lib/claude.js | callClaude() — always pass apiKey as 4th arg |
| src/routes/+page.svelte | Main dashboard — 1086 lines, use patch scripts |
| src/routes/login/+page.svelte | Login/signup UI |
| src/routes/settings/+page.svelte | AI keys + cloud accounts settings |
| src/routes/api/connect/+server.js | Cloud connector save/load |
| src/routes/api/assess/+server.js | Run assessment for azure/aws/gcp |
| src/routes/api/chat/+server.js | Azure AI agent |
| src/routes/api/chat-aws/+server.js | AWS AI agent |
| src/routes/api/chat-gcp/+server.js | GCP AI agent |
| src/routes/api/memory/+server.js | Knowledge/conversations/stats API |
| src/routes/api/patch/+server.js | PatchMaster CRUD |
| src/lib/ResourceList.svelte | Infrastructure list modal |
| src/lib/ResourceDrawer.svelte | Single resource detail panel |
| src/lib/PatchMaster.svelte | Patch runbook UI |
| src/lib/ConnectionsManager.svelte | Cloud connections UI |

---

## Architecture Summary

```
Browser (SvelteKit SSR=false)
  └── authHeaders() — sends JWT in every API request
         ↓
Vercel Serverless Functions (API routes)
  └── getToken(request) → token
  └── getUserId(request) → userId
  └── getDB(token) → authenticated Supabase client (RLS enforced)
         ↓
Supabase PostgreSQL
  └── Row Level Security — each user sees only their own data
  └── 12 tables, all with user_id FK
         ↓
External APIs (using user's own credentials from cloud_accounts)
  └── Azure REST API
  └── AWS Signature v4
  └── GCP Service Account
         ↓
Anthropic Claude (using user's own API key from user_ai_keys)
```

---

## Known Issues & Their Fixes

### "Platform not connected" in AI agent
→ Root cause: getConnector() called without userId/token
→ Fix: Add `const token = getToken(request); const userId = await getUserId(request);` at top of handler and pass to all memory.js calls

### "No API key available"
→ Root cause: callClaude() called without apiKey param
→ Fix: `const apiKey = await getAIApiKey('claude', userId, token);` then pass as 4th arg to callClaude()

### "Database error saving new user" on signup
→ Root cause: handle_new_user() trigger blocked by RLS
→ Fix: Function must have SECURITY DEFINER + SET search_path = public + ON CONFLICT DO NOTHING

### Azure 404 on get_vm_metrics
→ Root cause: resource_group is empty string in URL
→ Fix: Auto-discover RG from VM list before fetching metrics

### "Node.js WebSocket" warning from Supabase
→ Fix: Pass ws package to realtime transport in createClient()

### ResourceList showing user_id / account_id columns
→ Fix: Add to SKIP set in ResourceList.svelte

---

## How to Deploy

```powershell
# Make changes, then:
cd "C:\Claude MCP\dev-app\unified-it-platform"
git add .
git commit -m "your message"
git push origin main
# Vercel auto-deploys in ~2 min
```

## How to Use Patch Scripts
For small targeted changes, write a patch script instead of rewriting whole files:
```powershell
node patch-name.mjs   # applies change
git add . && git commit -m "fix: ..." && git push origin main
```
Patch scripts are saved in the project root and can be re-run safely.
