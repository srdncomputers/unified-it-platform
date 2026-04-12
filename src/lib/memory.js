import initSqlJs from 'sql.js';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';

const DATA_DIR = join(process.cwd(), 'data');
const DB_PATH  = join(DATA_DIR, 'platform.db');

let _db = null;

export async function getDB() {
  if (_db) return _db;
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  const SQL = await initSqlJs();
  if (existsSync(DB_PATH)) {
    _db = new SQL.Database(readFileSync(DB_PATH));
  } else {
    _db = new SQL.Database();
  }
  initSchema();
  console.log('✅ Platform DB ready');
  return _db;
}

function save() {
  if (!_db) return;
  writeFileSync(DB_PATH, Buffer.from(_db.export()));
}

function initSchema() {
  _db.run(`
    CREATE TABLE IF NOT EXISTS connectors (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      platform    TEXT NOT NULL UNIQUE,
      name        TEXT,
      status      TEXT DEFAULT 'disconnected',
      credentials TEXT,
      connected_at TEXT,
      last_scan   TEXT
    );
    CREATE TABLE IF NOT EXISTS infrastructure (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      platform      TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      name          TEXT NOT NULL,
      resource_group TEXT,
      location      TEXT,
      size          TEXT,
      status        TEXT,
      properties    TEXT,
      last_updated  TEXT DEFAULT (datetime('now')),
      UNIQUE(platform, resource_type, name)
    );
    CREATE TABLE IF NOT EXISTS knowledge_base (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      platform   TEXT DEFAULT 'global',
      category   TEXT NOT NULL,
      title      TEXT NOT NULL,
      content    TEXT NOT NULL,
      priority   TEXT DEFAULT 'normal',
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS conversations (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      platform       TEXT DEFAULT 'global',
      user_message   TEXT NOT NULL,
      agent_response TEXT NOT NULL,
      created_at     TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS actions_log (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      platform     TEXT,
      action_type  TEXT NOT NULL,
      description  TEXT NOT NULL,
      status       TEXT DEFAULT 'success',
      created_at   TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS assessments (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      platform    TEXT NOT NULL,
      summary     TEXT,
      findings    TEXT,
      score       INTEGER DEFAULT 0,
      created_at  TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS patch_runbooks (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      name          TEXT NOT NULL,
      description   TEXT,
      platform      TEXT DEFAULT 'azure',
      patch_type    TEXT DEFAULT 'weekend',
      scheduled_date TEXT,
      scheduled_time TEXT,
      maintenance_window_hours INTEGER DEFAULT 4,
      status        TEXT DEFAULT 'draft',
      created_by    TEXT DEFAULT 'Administrator',
      created_at    TEXT DEFAULT (datetime('now')),
      updated_at    TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS patch_servers (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      runbook_id    INTEGER NOT NULL,
      sequence_no   INTEGER NOT NULL,
      server_name   TEXT NOT NULL,
      platform      TEXT DEFAULT 'azure',
      resource_group TEXT,
      server_type   TEXT DEFAULT 'VM',
      assigned_to   TEXT,
      estimated_mins INTEGER DEFAULT 30,
      patch_notes   TEXT,
      status        TEXT DEFAULT 'pending',
      started_at    TEXT,
      completed_at  TEXT,
      FOREIGN KEY (runbook_id) REFERENCES patch_runbooks(id)
    );
    CREATE TABLE IF NOT EXISTS patch_checklist_templates (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      type       TEXT NOT NULL,
      phase      TEXT NOT NULL,
      item       TEXT NOT NULL,
      is_default INTEGER DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS patch_checklists (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      server_id   INTEGER NOT NULL,
      phase       TEXT NOT NULL,
      item        TEXT NOT NULL,
      checked     INTEGER DEFAULT 0,
      checked_by  TEXT,
      checked_at  TEXT,
      FOREIGN KEY (server_id) REFERENCES patch_servers(id)
    );
    CREATE TABLE IF NOT EXISTS patch_team (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      runbook_id INTEGER NOT NULL,
      name       TEXT NOT NULL,
      role       TEXT,
      email      TEXT,
      phone      TEXT,
      FOREIGN KEY (runbook_id) REFERENCES patch_runbooks(id)
    );
  `);

  // Seed default checklist templates if empty
  const existing = query(`SELECT COUNT(*) as n FROM patch_checklist_templates`);
  if ((existing[0]?.n || 0) === 0) {
    const preItems = [
      'Verify backup completed successfully',
      'Confirm maintenance window approved',
      'Notify application team',
      'Check disk space (>20% free)',
      'Stop dependent services/applications',
      'Take VM snapshot (if applicable)',
      'Verify monitoring alerts suppressed',
    ];
    const postItems = [
      'Verify server is reachable (ping/RDP)',
      'Check all services started successfully',
      'Verify application is responding',
      'Review event logs for errors',
      'Confirm patch applied (check update history)',
      'Re-enable monitoring alerts',
      'Update CMDB / ticket with completion',
    ];
    preItems.forEach(item  => _db.run(`INSERT INTO patch_checklist_templates (type,phase,item) VALUES ('VM','pre',?)`,  [item]));
    postItems.forEach(item => _db.run(`INSERT INTO patch_checklist_templates (type,phase,item) VALUES ('VM','post',?)`, [item]));
  }

  save();
}

function query(sql, params = []) {
  const stmt = _db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function run(sql, params = []) {
  _db.run(sql, params);
  save();
}

// ── Connectors ────────────────────────────────────────
export async function getConnector(platform) {
  await getDB();
  return query(`SELECT * FROM connectors WHERE platform=?`, [platform])[0] || null;
}
export async function getAllConnectors() {
  await getDB();
  return query(`SELECT platform, name, status, connected_at, last_scan FROM connectors`);
}
export async function saveConnector(platform, name, credentials, status = 'connected') {
  await getDB();
  const exists = query(`SELECT id FROM connectors WHERE platform=?`, [platform]);
  if (exists.length > 0) {
    run(`UPDATE connectors SET name=?, credentials=?, status=?, connected_at=datetime('now') WHERE platform=?`,
      [name, JSON.stringify(credentials), status, platform]);
  } else {
    run(`INSERT INTO connectors (platform, name, credentials, status, connected_at) VALUES (?,?,?,?,datetime('now'))`,
      [platform, name, JSON.stringify(credentials), status]);
  }
}
export async function updateConnectorStatus(platform, status) {
  await getDB();
  run(`UPDATE connectors SET status=? WHERE platform=?`, [status, platform]);
}

// ── Infrastructure ────────────────────────────────────
export async function upsertInfra(platform, type, name, rg, location, size, status, props) {
  await getDB();
  const exists = query(`SELECT id FROM infrastructure WHERE platform=? AND resource_type=? AND name=?`, [platform, type, name]);
  if (exists.length > 0) {
    run(`UPDATE infrastructure SET status=?,size=?,resource_group=?,location=?,properties=?,last_updated=datetime('now') WHERE platform=? AND resource_type=? AND name=?`,
      [status||'', size||'', rg||'', location||'', props?JSON.stringify(props):null, platform, type, name]);
  } else {
    run(`INSERT INTO infrastructure (platform,resource_type,name,resource_group,location,size,status,properties) VALUES (?,?,?,?,?,?,?,?)`,
      [platform, type, name, rg||'', location||'', size||'', status||'', props?JSON.stringify(props):null]);
  }
}
export async function getInfraByPlatform(platform) {
  await getDB();
  return query(`SELECT * FROM infrastructure WHERE platform=? ORDER BY resource_type, name`, [platform]);
}

// ── Knowledge ─────────────────────────────────────────
export async function saveKnowledge(platform, category, title, content, priority = 'normal') {
  await getDB();
  run(`INSERT INTO knowledge_base (platform,category,title,content,priority) VALUES (?,?,?,?,?)`,
    [platform, category, title, content, priority]);
}
export async function getKnowledge(platform) {
  await getDB();
  return query(`SELECT * FROM knowledge_base WHERE platform=? OR platform='global' ORDER BY CASE priority WHEN 'critical' THEN 1 WHEN 'high' THEN 2 ELSE 3 END`, [platform]);
}
export async function deleteKnowledge(id) {
  await getDB();
  run(`DELETE FROM knowledge_base WHERE id=?`, [id]);
}

// ── Conversations ─────────────────────────────────────
export async function saveConversation(platform, userMsg, agentResponse) {
  await getDB();
  run(`INSERT INTO conversations (platform,user_message,agent_response) VALUES (?,?,?)`, [platform, userMsg, agentResponse]);
}
export async function getConversations(platform, limit = 8) {
  await getDB();
  return query(`SELECT * FROM conversations WHERE platform=? ORDER BY id DESC LIMIT ?`, [platform, limit]).reverse();
}

// ── Actions ───────────────────────────────────────────
export async function saveAction(platform, type, description, status = 'success') {
  await getDB();
  run(`INSERT INTO actions_log (platform,action_type,description,status) VALUES (?,?,?,?)`, [platform, type, description, status]);
}
export async function getActions(platform, limit = 30) {
  await getDB();
  return query(`SELECT * FROM actions_log WHERE platform=? ORDER BY id DESC LIMIT ?`, [platform, limit]);
}

// ── Assessments ───────────────────────────────────────
export async function saveAssessment(platform, summary, findings, score) {
  await getDB();
  run(`INSERT INTO assessments (platform,summary,findings,score) VALUES (?,?,?,?)`,
    [platform, summary, JSON.stringify(findings), score]);
}
export async function getLatestAssessment(platform) {
  await getDB();
  return query(`SELECT * FROM assessments WHERE platform=? ORDER BY id DESC LIMIT 1`, [platform])[0] || null;
}

// ── Platform Stats ────────────────────────────────────
export async function getPlatformStats(platform) {
  await getDB();
  return {
    infrastructure: query(`SELECT COUNT(*) as n FROM infrastructure WHERE platform=?`, [platform])[0]?.n || 0,
    knowledge:      query(`SELECT COUNT(*) as n FROM knowledge_base WHERE platform=? OR platform='global'`, [platform])[0]?.n || 0,
    conversations:  query(`SELECT COUNT(*) as n FROM conversations WHERE platform=?`, [platform])[0]?.n || 0,
    actions:        query(`SELECT COUNT(*) as n FROM actions_log WHERE platform=?`, [platform])[0]?.n || 0,
  };
}

// ── PATCH MANAGER ─────────────────────────────────────

export async function createRunbook(data) {
  await getDB();
  run(`INSERT INTO patch_runbooks (name,description,platform,patch_type,scheduled_date,scheduled_time,maintenance_window_hours,created_by)
       VALUES (?,?,?,?,?,?,?,?)`,
    [data.name, data.description||'', data.platform||'azure', data.patch_type||'weekend',
     data.scheduled_date||'', data.scheduled_time||'', data.maintenance_window_hours||4, data.created_by||'Administrator']);
  return query(`SELECT last_insert_rowid() as id`)[0]?.id;
}

export async function getRunbooks() {
  await getDB();
  const books = query(`SELECT * FROM patch_runbooks ORDER BY id DESC`);
  return books.map(b => ({
    ...b,
    server_count: query(`SELECT COUNT(*) as n FROM patch_servers WHERE runbook_id=?`, [b.id])[0]?.n || 0,
    team_count:   query(`SELECT COUNT(*) as n FROM patch_team WHERE runbook_id=?`, [b.id])[0]?.n || 0,
  }));
}

export async function getRunbook(id) {
  await getDB();
  const rb = query(`SELECT * FROM patch_runbooks WHERE id=?`, [id])[0];
  if (!rb) return null;
  rb.servers = query(`SELECT * FROM patch_servers WHERE runbook_id=? ORDER BY sequence_no`, [id]);
  rb.team    = query(`SELECT * FROM patch_team WHERE runbook_id=?`, [id]);
  rb.servers = rb.servers.map(srv => ({
    ...srv,
    pre_checks:  query(`SELECT * FROM patch_checklists WHERE server_id=? AND phase='pre'  ORDER BY id`, [srv.id]),
    post_checks: query(`SELECT * FROM patch_checklists WHERE server_id=? AND phase='post' ORDER BY id`, [srv.id]),
  }));
  return rb;
}

export async function updateRunbook(id, data) {
  await getDB();
  run(`UPDATE patch_runbooks SET name=?,description=?,scheduled_date=?,scheduled_time=?,
       maintenance_window_hours=?,patch_type=?,status=?,updated_at=datetime('now') WHERE id=?`,
    [data.name, data.description||'', data.scheduled_date||'', data.scheduled_time||'',
     data.maintenance_window_hours||4, data.patch_type||'weekend', data.status||'draft', id]);
}

export async function deleteRunbook(id) {
  await getDB();
  run(`DELETE FROM patch_checklists WHERE server_id IN (SELECT id FROM patch_servers WHERE runbook_id=?)`, [id]);
  run(`DELETE FROM patch_servers WHERE runbook_id=?`, [id]);
  run(`DELETE FROM patch_team WHERE runbook_id=?`, [id]);
  run(`DELETE FROM patch_runbooks WHERE id=?`, [id]);
}

export async function addServerToRunbook(runbookId, data) {
  await getDB();
  const maxSeq = query(`SELECT MAX(sequence_no) as m FROM patch_servers WHERE runbook_id=?`, [runbookId])[0]?.m || 0;
  run(`INSERT INTO patch_servers (runbook_id,sequence_no,server_name,platform,resource_group,server_type,assigned_to,estimated_mins,patch_notes)
       VALUES (?,?,?,?,?,?,?,?,?)`,
    [runbookId, (maxSeq||0)+1, data.server_name, data.platform||'azure', data.resource_group||'',
     data.server_type||'VM', data.assigned_to||'', data.estimated_mins||30, data.patch_notes||'']);
  const serverId = query(`SELECT last_insert_rowid() as id`)[0]?.id;
  // Auto-seed checklists from templates
  const pre  = query(`SELECT * FROM patch_checklist_templates WHERE phase='pre'`);
  const post = query(`SELECT * FROM patch_checklist_templates WHERE phase='post'`);
  pre.forEach(t  => run(`INSERT INTO patch_checklists (server_id,phase,item) VALUES (?,?,?)`, [serverId, 'pre',  t.item]));
  post.forEach(t => run(`INSERT INTO patch_checklists (server_id,phase,item) VALUES (?,?,?)`, [serverId, 'post', t.item]));
  return serverId;
}

export async function updateServerSequence(serverId, newSeq) {
  await getDB();
  run(`UPDATE patch_servers SET sequence_no=? WHERE id=?`, [newSeq, serverId]);
}

export async function updateServerStatus(serverId, status) {
  await getDB();
  if (status === 'in_progress') {
    run(`UPDATE patch_servers SET status=?, started_at=datetime('now') WHERE id=?`, [status, serverId]);
  } else if (['completed','failed'].includes(status)) {
    run(`UPDATE patch_servers SET status=?, completed_at=datetime('now') WHERE id=?`, [status, serverId]);
  } else {
    run(`UPDATE patch_servers SET status=? WHERE id=?`, [status, serverId]);
  }
}

export async function removeServer(serverId) {
  await getDB();
  run(`DELETE FROM patch_checklists WHERE server_id=?`, [serverId]);
  run(`DELETE FROM patch_servers WHERE id=?`, [serverId]);
}

export async function toggleChecklistItem(checklistId, checked, checkedBy) {
  await getDB();
  if (checked) {
    run(`UPDATE patch_checklists SET checked=1, checked_by=?, checked_at=datetime('now') WHERE id=?`, [checkedBy||'Admin', checklistId]);
  } else {
    run(`UPDATE patch_checklists SET checked=0, checked_by=NULL, checked_at=NULL WHERE id=?`, [checklistId]);
  }
}

export async function addTeamMember(runbookId, data) {
  await getDB();
  run(`INSERT INTO patch_team (runbook_id,name,role,email,phone) VALUES (?,?,?,?,?)`,
    [runbookId, data.name, data.role||'', data.email||'', data.phone||'']);
}

export async function removeTeamMember(memberId) {
  await getDB();
  run(`DELETE FROM patch_team WHERE id=?`, [memberId]);
}

export async function getPatchStats() {
  await getDB();
  return {
    total:         query(`SELECT COUNT(*) as n FROM patch_runbooks`)[0]?.n || 0,
    scheduled:     query(`SELECT COUNT(*) as n FROM patch_runbooks WHERE status='scheduled'`)[0]?.n || 0,
    in_progress:   query(`SELECT COUNT(*) as n FROM patch_runbooks WHERE status='in_progress'`)[0]?.n || 0,
    completed:     query(`SELECT COUNT(*) as n FROM patch_runbooks WHERE status='completed'`)[0]?.n || 0,
    servers_total: query(`SELECT COUNT(*) as n FROM patch_servers`)[0]?.n || 0,
  };
}

// Backfill checklists for servers that were added before templates were seeded
export async function backfillChecklists() {
  await getDB();
  // Find servers with no checklist items at all
  const servers = query(`
    SELECT ps.id FROM patch_servers ps
    WHERE NOT EXISTS (
      SELECT 1 FROM patch_checklists pc WHERE pc.server_id = ps.id
    )
  `);
  const pre  = query(`SELECT * FROM patch_checklist_templates WHERE phase='pre'`);
  const post = query(`SELECT * FROM patch_checklist_templates WHERE phase='post'`);
  let count = 0;
  servers.forEach(srv => {
    pre.forEach(t  => run(`INSERT INTO patch_checklists (server_id,phase,item) VALUES (?,?,?)`, [srv.id, 'pre',  t.item]));
    post.forEach(t => run(`INSERT INTO patch_checklists (server_id,phase,item) VALUES (?,?,?)`, [srv.id, 'post', t.item]));
    count++;
  });
  console.log(`✅ Backfilled checklists for ${count} server(s)`);
  return count;
}
