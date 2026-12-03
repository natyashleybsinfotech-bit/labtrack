import fs from 'node:fs';
import path from 'node:path';
import initSqlJs, { Database } from 'sql.js';
import mysql from 'mysql2/promise';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'labtrack.sqlite');
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');

// Ensure data directories exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(BACKUPS_DIR)) {
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
}

let dbInstance: Database | null = null;
let SQL_MODULE: any = null;
let mysqlPool: mysql.Pool | null = null;
let activeDbType: 'mysql' | 'sqlite' = 'sqlite';

export function isMySqlActive(): boolean {
  return activeDbType === 'mysql' && mysqlPool !== null;
}

export function getMySqlPool(): mysql.Pool | null {
  return mysqlPool;
}

export function getActiveDbType(): 'mysql' | 'sqlite' {
  return activeDbType;
}

export async function initDatabase(): Promise<{ type: 'mysql' | 'sqlite'; message: string }> {
  const dbType = (process.env.DB_TYPE || 'sqlite').toLowerCase();

  if (dbType === 'mysql') {
    const host = process.env.MYSQL_HOST || 'localhost';
    const port = Number(process.env.MYSQL_PORT) || 3306;
    const user = process.env.MYSQL_USER || 'root';
    const password = process.env.MYSQL_PASSWORD || '';
    const database = process.env.MYSQL_DATABASE || 'labtrack_db';
    const sslEnabled = process.env.MYSQL_SSL?.toLowerCase() === 'true';
    const isRemoteHost = !['localhost', '127.0.0.1', '::1'].includes(host.toLowerCase());

    if (isRemoteHost && !password) {
      throw new Error('MYSQL_PASSWORD is required for remote MySQL connections.');
    }
    if (isRemoteHost && !sslEnabled) {
      throw new Error('MYSQL_SSL=true is required for remote MySQL connections. Use an encrypted tunnel if the server does not support TLS.');
    }

    let pool: mysql.Pool | null = null;
    try {
      console.log(`[LabTrack] Connecting to MySQL at ${host}:${port}/${database}...`);
      pool = mysql.createPool({
        host,
        port,
        user,
        password,
        database,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        charset: 'utf8mb4',
        dateStrings: true,
        ...(sslEnabled ? { ssl: {} } : {})
      });

      // Test connection
      await pool.query('SELECT 1 as test');

      // Ensure MySQL schema exists
      await ensureMySqlSchema(pool);

      mysqlPool = pool;
      activeDbType = 'mysql';
      const msg = `Connected to MySQL database '${database}' on ${host}:${port}`;
      return { type: 'mysql', message: msg };
    } catch (err) {
      await pool?.end();
      mysqlPool = null;
      activeDbType = 'sqlite';
      const message = err instanceof Error ? err.message : String(err);
      throw new Error(`MySQL initialization failed: ${message}`);
    }
  }

  if (dbType !== 'sqlite') {
    throw new Error(`Unsupported DB_TYPE '${dbType}'. Use 'mysql' or 'sqlite'.`);
  }

  await getDb();
  activeDbType = 'sqlite';
  return { type: 'sqlite', message: 'Connected to persistent SQLite database (data/labtrack.sqlite)' };
}

async function ensureMySqlSchema(pool: mysql.Pool) {
  const requiredTables = ['users', 'assets', 'maintenance_records', 'audit_logs', 'backup_records'];
  const [tableRows] = await pool.query(
    `SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'`
  );
  const existingTables = new Set(
    (tableRows as Array<{ TABLE_NAME?: string; table_name?: string }>).map((row) =>
      (row.TABLE_NAME || row.table_name || '').toLowerCase()
    )
  );

  const schemaPath = path.resolve(process.cwd(), 'database', 'schema.mysql.sql');
  if (!fs.existsSync(schemaPath)) {
    throw new Error(`MySQL schema file not found: ${schemaPath}`);
  }

  const sql = fs.readFileSync(schemaPath, 'utf-8');
  const statements = sql
    .split(';')
    .map((statement) =>
      statement
        .split(/\r?\n/)
        .filter((line) => !line.trimStart().startsWith('--'))
        .join('\n')
        .trim()
    )
    .filter((statement) => statement.length > 0)
    .filter((statement) => !/^(CREATE DATABASE|USE)\b/i.test(statement));

  for (const statement of statements) {
    await pool.query(statement);
  }

  const [verifiedRows] = await pool.query(
    `SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'`
  );
  const verifiedTables = new Set(
    (verifiedRows as Array<{ TABLE_NAME?: string; table_name?: string }>).map((row) =>
      (row.TABLE_NAME || row.table_name || '').toLowerCase()
    )
  );
  const missingTables = requiredTables.filter((table) => !verifiedTables.has(table));
  if (missingTables.length > 0) {
    throw new Error(`MySQL schema is incomplete. Missing tables: ${missingTables.join(', ')}`);
  }

  const [userColumns] = await pool.query(
    `SELECT column_name FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'users'`
  );
  const existingUserColumns = new Set(
    (userColumns as Array<{ COLUMN_NAME?: string; column_name?: string }>).map((column) =>
      (column.COLUMN_NAME || column.column_name || '').toLowerCase()
    )
  );
  if (!existingUserColumns.has('must_change_password')) {
    await pool.query(
      'ALTER TABLE users ADD COLUMN must_change_password TINYINT(1) NOT NULL DEFAULT 0 AFTER password_hash'
    );
  }

  const [maintenanceColumns] = await pool.query(
    `SELECT column_name FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'maintenance_records'`
  );
  const existingMaintenanceColumns = new Set(
    (maintenanceColumns as Array<{ COLUMN_NAME?: string; column_name?: string }>).map((column) =>
      (column.COLUMN_NAME || column.column_name || '').toLowerCase()
    )
  );
  if (!existingMaintenanceColumns.has('due_date')) {
    await pool.query('ALTER TABLE maintenance_records ADD COLUMN due_date DATE NULL AFTER priority');
  }
}

export async function getDb(): Promise<Database> {
  if (dbInstance) {
    return dbInstance;
  }

  if (!SQL_MODULE) {
    SQL_MODULE = await initSqlJs();
  }

  const instance: Database = fs.existsSync(DB_FILE)
    ? new SQL_MODULE.Database(fs.readFileSync(DB_FILE))
    : new SQL_MODULE.Database();

  // Enable foreign keys
  instance.run('PRAGMA foreign_keys = ON;');
  initSchema(instance);
  dbInstance = instance;
  saveDb();
  return instance;
}

export function saveDb(): void {
  if (!dbInstance) return;
  const data = dbInstance.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_FILE, buffer);
}

export function getBackupsDir(): string {
  return BACKUPS_DIR;
}

export async function getSqlModule(): Promise<any> {
  if (!SQL_MODULE) {
    SQL_MODULE = await initSqlJs();
  }
  return SQL_MODULE;
}

export function initSchema(db: Database) {
  // 1. users
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      must_change_password INTEGER NOT NULL DEFAULT 0,
      role TEXT NOT NULL CHECK(role IN ('Administrator', 'Technician')),
      account_status TEXT NOT NULL DEFAULT 'Active' CHECK(account_status IN ('Active', 'Disabled')),
      last_login_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  const userColumns = db.exec('PRAGMA table_info(users)')[0]?.values ?? [];
  if (!userColumns.some((column) => column[1] === 'must_change_password')) {
    db.run('ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0');
  }

  // 2. assets
  db.run(`
    CREATE TABLE IF NOT EXISTS assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_code TEXT NOT NULL UNIQUE,
      equipment_name TEXT NOT NULL,
      category TEXT NOT NULL,
      brand TEXT,
      model TEXT,
      serial_number TEXT UNIQUE,
      laboratory_room TEXT NOT NULL,
      workstation_number TEXT,
      specifications TEXT,
      acquisition_date TEXT,
      status TEXT NOT NULL DEFAULT 'Operational' CHECK(status IN ('Operational', 'Under Maintenance', 'Out of Service', 'Retired')),
      created_by_user_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY(created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );
  `);

  // 3. maintenance_records
  db.run(`
    CREATE TABLE IF NOT EXISTS maintenance_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      record_number TEXT NOT NULL UNIQUE,
      asset_id INTEGER NOT NULL,
      reported_by_user_id INTEGER NOT NULL,
      assigned_technician_id INTEGER,
      issue_title TEXT NOT NULL,
      issue_description TEXT NOT NULL,
      priority TEXT NOT NULL CHECK(priority IN ('Low', 'Medium', 'High')),
      maintenance_status TEXT NOT NULL DEFAULT 'Reported' CHECK(maintenance_status IN ('Reported', 'In Progress', 'Completed', 'Cancelled')),
      due_date TEXT,
      diagnosis TEXT,
      actions_taken TEXT,
      resolution_notes TEXT,
      reported_at TEXT NOT NULL DEFAULT (datetime('now')),
      started_at TEXT,
      completed_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY(asset_id) REFERENCES assets(id) ON DELETE RESTRICT,
      FOREIGN KEY(reported_by_user_id) REFERENCES users(id) ON DELETE RESTRICT,
      FOREIGN KEY(assigned_technician_id) REFERENCES users(id) ON DELETE SET NULL
    );
  `);
  const maintenanceColumns = db.exec('PRAGMA table_info(maintenance_records)')[0]?.values ?? [];
  if (!maintenanceColumns.some((column) => column[1] === 'due_date')) {
    db.run('ALTER TABLE maintenance_records ADD COLUMN due_date TEXT');
  }

  // 4. audit_logs
  db.run(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER,
      action TEXT NOT NULL,
      module TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id INTEGER,
      previous_values TEXT,
      new_values TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY(actor_user_id) REFERENCES users(id) ON DELETE SET NULL
    );
  `);

  // 5. backup_records
  db.run(`
    CREATE TABLE IF NOT EXISTS backup_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL UNIQUE,
      storage_location TEXT NOT NULL,
      created_by_user_id INTEGER,
      file_size INTEGER NOT NULL,
      checksum TEXT NOT NULL,
      backup_status TEXT NOT NULL DEFAULT 'Completed' CHECK(backup_status IN ('Completed', 'Failed')),
      restore_test_status TEXT NOT NULL DEFAULT 'Untested' CHECK(restore_test_status IN ('Untested', 'Passed', 'Failed')),
      restored_test_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY(created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );
  `);

  db.run(`CREATE INDEX IF NOT EXISTS idx_assets_code ON assets(asset_code);`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_assets_status ON assets(status);`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_assets_lab ON assets(laboratory_room);`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_maintenance_asset ON maintenance_records(asset_id);`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_maintenance_status ON maintenance_records(maintenance_status);`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_logs(actor_user_id);`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_audit_module ON audit_logs(module);`);
}
