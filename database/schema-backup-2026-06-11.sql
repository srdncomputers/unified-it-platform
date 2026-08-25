-- ============================================================
-- SRDN Unified IT Platform — Supabase Database Backup
-- Project: bjmfqjypqysegvajpvui (unified-platform)
-- Exported: 2026-06-11
-- Users: 2 (Rupesh, Maya Gupta)
-- All tables empty except user_profiles (2 rows)
-- ============================================================

-- ── USER DATA BACKUP ────────────────────────────────────────
-- user_profiles (2 rows — stored for reference only)
-- NOTE: UUIDs are linked to auth.users which will be recreated
-- INSERT INTO user_profiles (id, display_name, ai_provider, created_at)
-- VALUES
--   ('bfe6de0b-bb9f-45dc-895b-5a44b37aac34', 'Rupesh',     'claude', '2026-05-25 12:34:01+00'),
--   ('5711a463-b38a-4e5d-bf00-5157f0ad1803', 'Maya Gupta', 'claude', '2026-06-01 05:38:56+00');
-- (Commented out — auth.users must exist first; trigger auto-creates profiles on signup)

-- ============================================================
-- FULL SCHEMA — Run this to recreate the database from scratch
-- ============================================================

-- ── User Profiles ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name  TEXT,
  company       TEXT,
  ai_provider   TEXT DEFAULT 'claude',
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ── AI Keys (BYOK — one per provider per user) ───────────────
CREATE TABLE IF NOT EXISTS user_ai_keys (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  provider    TEXT NOT NULL,
  api_key     TEXT NOT NULL,
  label       TEXT DEFAULT '',
  is_default  BOOLEAN DEFAULT false,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, provider)
);

-- ── Cloud Accounts (multiple per user per cloud) ─────────────
CREATE TABLE IF NOT EXISTS cloud_accounts (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  provider     TEXT NOT NULL,
  label        TEXT NOT NULL,
  account_id   TEXT DEFAULT '',
  credentials  JSONB DEFAULT '{}',
  status       TEXT DEFAULT 'disconnected',
  color        TEXT DEFAULT '#00b4d8',
  last_scanned TIMESTAMPTZ,
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  updated_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ── Infrastructure Resources ──────────────────────────────────
CREATE TABLE IF NOT EXISTS infrastructure (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id    UUID REFERENCES cloud_accounts(id) ON DELETE CASCADE,
  provider      TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  name          TEXT NOT NULL,
  resource_group TEXT DEFAULT '',
  location      TEXT DEFAULT '',
  size          TEXT DEFAULT '',
  status        TEXT DEFAULT '',
  properties    JSONB DEFAULT '{}',
  last_updated  TIMESTAMPTZ DEFAULT NOW()
);

-- ── Conversations ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS conversations (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id  UUID REFERENCES cloud_accounts(id) ON DELETE SET NULL,
  provider    TEXT DEFAULT 'global',
  user_msg    TEXT NOT NULL,
  agent_resp  TEXT NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ── Knowledge Base ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS knowledge_base (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id UUID REFERENCES cloud_accounts(id) ON DELETE SET NULL,
  provider   TEXT DEFAULT 'global',
  category   TEXT NOT NULL,
  title      TEXT NOT NULL,
  content    TEXT NOT NULL,
  priority   TEXT DEFAULT 'normal',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── Actions Log ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS actions_log (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id  UUID REFERENCES cloud_accounts(id) ON DELETE SET NULL,
  provider    TEXT,
  action_type TEXT NOT NULL,
  description TEXT NOT NULL,
  status      TEXT DEFAULT 'success',
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ── Assessments ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS assessments (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id UUID REFERENCES cloud_accounts(id) ON DELETE SET NULL,
  provider   TEXT NOT NULL,
  summary    TEXT,
  findings   JSONB,
  score      INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── Patch Runbooks ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS patch_runbooks (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                  UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name                     TEXT NOT NULL,
  description              TEXT DEFAULT '',
  provider                 TEXT DEFAULT 'azure',
  patch_type               TEXT DEFAULT 'weekend',
  scheduled_date           TEXT DEFAULT '',
  scheduled_time           TEXT DEFAULT '',
  maintenance_window_hours INTEGER DEFAULT 4,
  status                   TEXT DEFAULT 'draft',
  created_by               TEXT DEFAULT 'Administrator',
  created_at               TIMESTAMPTZ DEFAULT NOW(),
  updated_at               TIMESTAMPTZ DEFAULT NOW()
);

-- ── Patch Servers ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS patch_servers (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  runbook_id     UUID REFERENCES patch_runbooks(id) ON DELETE CASCADE,
  sequence_no    INTEGER NOT NULL,
  server_name    TEXT NOT NULL,
  provider       TEXT DEFAULT 'azure',
  resource_group TEXT DEFAULT '',
  server_type    TEXT DEFAULT 'VM',
  assigned_to    TEXT DEFAULT '',
  estimated_mins INTEGER DEFAULT 30,
  patch_notes    TEXT DEFAULT '',
  status         TEXT DEFAULT 'pending',
  started_at     TIMESTAMPTZ,
  completed_at   TIMESTAMPTZ
);

-- ── Patch Checklists ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS patch_checklists (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  server_id  UUID REFERENCES patch_servers(id) ON DELETE CASCADE,
  phase      TEXT NOT NULL,
  item       TEXT NOT NULL,
  checked    BOOLEAN DEFAULT false,
  checked_by TEXT DEFAULT '',
  checked_at TIMESTAMPTZ
);

-- ── Patch Team ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS patch_team (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  runbook_id UUID REFERENCES patch_runbooks(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  role       TEXT DEFAULT '',
  email      TEXT DEFAULT '',
  phone      TEXT DEFAULT ''
);

-- ── ROW LEVEL SECURITY ────────────────────────────────────────
ALTER TABLE user_profiles    ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_ai_keys     ENABLE ROW LEVEL SECURITY;
ALTER TABLE cloud_accounts   ENABLE ROW LEVEL SECURITY;
ALTER TABLE infrastructure   ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations    ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_base   ENABLE ROW LEVEL SECURITY;
ALTER TABLE actions_log      ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessments      ENABLE ROW LEVEL SECURITY;
ALTER TABLE patch_runbooks   ENABLE ROW LEVEL SECURITY;
ALTER TABLE patch_servers    ENABLE ROW LEVEL SECURITY;
ALTER TABLE patch_checklists ENABLE ROW LEVEL SECURITY;
ALTER TABLE patch_team       ENABLE ROW LEVEL SECURITY;

-- user_profiles — split policies (required for trigger to work)
CREATE POLICY "select_own" ON user_profiles FOR SELECT USING (id = auth.uid());
CREATE POLICY "insert_own" ON user_profiles FOR INSERT WITH CHECK (id = auth.uid());
CREATE POLICY "update_own" ON user_profiles FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "delete_own" ON user_profiles FOR DELETE USING (id = auth.uid());

-- all other tables — single ALL policy
CREATE POLICY "own" ON user_ai_keys   USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own" ON cloud_accounts USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own" ON infrastructure USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own" ON conversations  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own" ON knowledge_base USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own" ON actions_log    USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own" ON assessments    USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own" ON patch_runbooks USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "own" ON patch_servers USING (
  runbook_id IN (SELECT id FROM patch_runbooks WHERE user_id = auth.uid())
);
CREATE POLICY "own" ON patch_checklists USING (
  server_id IN (
    SELECT ps.id FROM patch_servers ps
    JOIN patch_runbooks pr ON ps.runbook_id = pr.id
    WHERE pr.user_id = auth.uid()
  )
);
CREATE POLICY "own" ON patch_team USING (
  runbook_id IN (SELECT id FROM patch_runbooks WHERE user_id = auth.uid())
);

-- ── AUTO-CREATE PROFILE ON SIGNUP ────────────────────────────
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_profiles (id, display_name)
  VALUES (
    NEW.id,
    COALESCE(
      NEW.raw_user_meta_data->>'display_name',
      SPLIT_PART(NEW.email, '@', 1)
    )
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- ── SUPABASE AUTH SETTINGS (configure manually in dashboard) ──
-- Auth > Sign In / Providers:
--   ✅ Allow new users to sign up: ON
--   ✅ Confirm email: OFF (disabled for easy onboarding)
-- ============================================================
-- END OF SCHEMA — paste this into SQL Editor to restore
-- ============================================================
