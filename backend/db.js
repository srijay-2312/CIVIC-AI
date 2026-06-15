const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'civicai.db');

let db;

async function getDb() {
  if (db) return db;
  const SQL = await initSqlJs();
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }
  db.run('PRAGMA foreign_keys = ON;');
  initSchema();
  seedData();
  return db;
}

function saveDb() {
  if (!db) return;
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function run(sql, params = []) {
  db.run(sql, params);
  saveDb();
}

function get(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  if (stmt.step()) {
    const row = stmt.getAsObject();
    stmt.free();
    return row;
  }
  stmt.free();
  return null;
}

function all(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function initSchema() {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      name      TEXT NOT NULL,
      email     TEXT UNIQUE NOT NULL,
      password  TEXT NOT NULL,
      role      TEXT NOT NULL DEFAULT 'citizen',
      dept      TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS reports (
      id              TEXT PRIMARY KEY,
      citizen_id      INTEGER NOT NULL,
      issue_type      TEXT NOT NULL,
      severity_score  INTEGER NOT NULL,
      department      TEXT NOT NULL,
      notify_police   INTEGER DEFAULT 0,
      low_confidence  INTEGER DEFAULT 0,
      status          TEXT NOT NULL DEFAULT 'Open',
      location        TEXT,
      landmark        TEXT,
      citizen_summary TEXT,
      reasoning       TEXT,
      citizen_note    TEXT,
      duplicate_count INTEGER DEFAULT 0,
      created_at      TEXT DEFAULT (datetime('now')),
      updated_at      TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS status_history (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      report_id  TEXT NOT NULL,
      old_status TEXT,
      new_status TEXT NOT NULL,
      changed_by INTEGER,
      changed_at TEXT DEFAULT (datetime('now'))
    );
  `);
  saveDb();
}

function seedData() {
  const count = get('SELECT COUNT(*) as c FROM users');
  if (count && count.c > 0) return;

  const hash = pw => bcrypt.hashSync(pw, 10);
  const ins = (name, email, pw, role, dept) =>
    run('INSERT INTO users (name,email,password,role,dept) VALUES (?,?,?,?,?)',
      [name, email, hash(pw), role, dept || null]);

  ins('Aarav Sharma',   'aarav@city.gov',   'demo1234',  'citizen',          null);
  ins('Priya Nair',     'priya@city.gov',   'demo1234',  'citizen',          null);
  ins('Super Admin',    'admin@city.gov',   'admin2024', 'super_admin',      null);
  ins('Roads Admin',    'roads@city.gov',   'admin2024', 'department_admin', 'Roads Department');
  ins('Police Officer', 'police@city.gov',  'admin2024', 'police',           null);

  const aarav = get("SELECT id FROM users WHERE email='aarav@city.gov'");
  const priya = get("SELECT id FROM users WHERE email='priya@city.gov'");

  const ir = (id, cid, type, sev, dept, police, low, status, loc, lm, summary, reason, dupes, date) =>
    run(`INSERT INTO reports (id,citizen_id,issue_type,severity_score,department,notify_police,low_confidence,status,location,landmark,citizen_summary,reasoning,duplicate_count,created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, cid, type, sev, dept, police, low, status, loc, lm, summary, reason, dupes, date]);

  ir('RPT-001', aarav.id, 'pothole',          9, 'Roads Department',       1,0,'In Progress','28.6139, 77.2090','MG Road, Near Bus Stop 12',   'A large, deep pothole has been identified on MG Road near Bus Stop 12, posing a significant risk to vehicles and pedestrians.','Detected pothole; SEV 9.',5,'2026-06-10');
  ir('RPT-002', aarav.id, 'streetlight',      5, 'Electrical Department',  0,0,'Open',       '28.6200, 77.2100','Sector 14, Main Avenue',      'A streetlight is non-functional on Main Avenue in Sector 14, reducing visibility at night.','Moderate severity.',1,'2026-06-11');
  ir('RPT-003', aarav.id, 'garbage_overflow', 7, 'Sanitation Department',  0,0,'Open',       '28.6100, 77.2050','Park Avenue, Gate 3',         'Garbage bins near Park Avenue Gate 3 are overflowing, creating unsanitary conditions.','High severity with 3 duplicates.',3,'2026-06-12');
  ir('RPT-004', aarav.id, 'water_leak',       4, 'Water Department',       0,0,'Resolved',   '28.6080, 77.2030','Main Street Junction',        'A minor water pipe leak was reported at Main Street Junction. The issue has since been resolved.','Minor leak; low severity.',0,'2026-06-08');
  ir('RPT-005', priya.id, 'road_sign',        8, 'Roads Department',       1,0,'Open',       '28.6300, 77.2200','Highway NH-48',               'A critical road sign is damaged on NH-48, creating confusion and safety risk for highway users.','Damaged road sign on highway.',2,'2026-06-13');
  ir('RPT-006', priya.id, 'other',            3, 'General Grievance Cell', 0,1,'Open',       '28.6250, 77.2150','City Park',                   'An unidentified civic issue was reported near City Park and forwarded to the General Grievance Cell.','Low confidence.',0,'2026-06-12');
  ir('RPT-007', priya.id, 'water_leak',       8, 'Water Department',       1,0,'In Progress','28.6190, 77.2080','Rajiv Chowk',                 'A major water main burst near Rajiv Chowk is causing road waterlogging and traffic disruption.','Major water burst; police notified.',4,'2026-06-13');
  ir('RPT-008', priya.id, 'streetlight',      6, 'Electrical Department',  0,0,'Resolved',   '28.6120, 77.2060','Green Park Colony',           'A faulty streetlight in Green Park Colony has been repaired and is now functional.','Moderate streetlight; resolved.',1,'2026-06-09');

  console.log('✅ Database seeded');
}

module.exports = { getDb, run, get, all, saveDb };
