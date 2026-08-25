# SRDN Unified IT Platform — Database Backup README
# Exported: 2026-06-11
# Supabase Project: bjmfqjypqysegvajpvui (unified-platform)
# Region: ap-southeast-1

## Files in this folder

| File | Description |
|------|-------------|
| `schema-backup-2026-06-11.sql` | Full schema + RLS policies + trigger — paste into SQL Editor to restore |

## Database State at Backup Time

| Table | Rows |
|-------|------|
| user_profiles | 2 (Rupesh, Maya Gupta) |
| user_ai_keys | 0 |
| cloud_accounts | 0 |
| infrastructure | 0 |
| conversations | 0 |
| knowledge_base | 0 |
| actions_log | 0 |
| assessments | 0 |
| patch_runbooks | 0 |
| patch_servers | 0 |
| patch_checklists | 0 |
| patch_team | 0 |

## How to Restore

### Step 1 — Create new Supabase project
1. Go to https://supabase.com
2. New project → choose name + region
3. Copy the new Project URL and anon key

### Step 2 — Update .env
```
PUBLIC_SUPABASE_URL=https://NEWPROJECTID.supabase.co
PUBLIC_SUPABASE_ANON_KEY=eyJ...new-key...
```

### Step 3 — Run schema
1. Supabase Dashboard → SQL Editor → New query
2. Paste contents of `schema-backup-2026-06-11.sql`
3. Click Run

### Step 4 — Disable email confirmation
- Auth → Sign In / Providers → Confirm email → OFF

### Step 5 — Update Vercel env vars
- Vercel → unified-it-platform → Settings → Environment Variables
- Update PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY

### Step 6 — Redeploy
```bash
git commit --allow-empty -m "chore: redeploy with new Supabase project"
git push origin main
```

## Supabase Connection Details (current project)
- URL: https://bjmfqjypqysegvajpvui.supabase.co
- Anon key: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJqbWZxanlwcXlzZWd2YWpwdnVpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1ODYwMTQsImV4cCI6MjA5NTE2MjAxNH0.JbL4437VmiMCKD8K36LTvukypeLUqPKPpvATWXqsiw0
