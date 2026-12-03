import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { getBackupsDir, getSqlModule } from './db.js';
import { queryAll, queryOne, run } from './dbHelper.js';
import { logAuditEvent } from './audit.js';

function escapeSqlValue(val: any): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return String(val);
  if (typeof val === 'boolean') return val ? '1' : '0';
  // Escape single quotes for SQL
  const str = String(val).replace(/'/g, "''");
  return `'${str}'`;
}

export async function createDatabaseBackup(userId: number): Promise<{ success: boolean; backupRecord?: any; error?: string }> {
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').slice(0, 19);
    const filename = `labtrack_backup_${timestamp}.sql`;
    const backupsDir = getBackupsDir();
    const filePath = path.join(backupsDir, filename);

    // Read all records from the 5 core tables
    const users = await queryAll('SELECT * FROM users');
    const assets = await queryAll('SELECT * FROM assets');
    const maintenance = await queryAll('SELECT * FROM maintenance_records');
    const auditLogs = await queryAll('SELECT * FROM audit_logs');
    const backups = await queryAll('SELECT * FROM backup_records');

    const sqlLines: string[] = [];
    sqlLines.push('-- ========================================================');
    sqlLines.push(`-- LabTrack Automated Database Backup: ${filename}`);
    sqlLines.push(`-- Generated At: ${new Date().toISOString()}`);
    sqlLines.push(`-- System Administration & Maintenance Safe SQL Dump`);
    sqlLines.push('-- ========================================================');
    sqlLines.push('PRAGMA foreign_keys = OFF;');
    sqlLines.push('BEGIN TRANSACTION;');
    sqlLines.push('');

    // DDL and data for users
    sqlLines.push('-- Table: users');
    sqlLines.push(`CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('Administrator', 'Technician')),
  account_status TEXT NOT NULL DEFAULT 'Active' CHECK(account_status IN ('Active', 'Disabled')),
  last_login_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);`);
    for (const u of users) {
      sqlLines.push(`INSERT OR REPLACE INTO users (id, full_name, username, email, password_hash, role, account_status, last_login_at, created_at, updated_at) VALUES (${u.id}, ${escapeSqlValue(u.full_name)}, ${escapeSqlValue(u.username)}, ${escapeSqlValue(u.email)}, ${escapeSqlValue(u.password_hash)}, ${escapeSqlValue(u.role)}, ${escapeSqlValue(u.account_status)}, ${escapeSqlValue(u.last_login_at)}, ${escapeSqlValue(u.created_at)}, ${escapeSqlValue(u.updated_at)});`);
    }
    sqlLines.push('');

    // DDL and data for assets
    sqlLines.push('-- Table: assets');
    sqlLines.push(`CREATE TABLE IF NOT EXISTS assets (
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
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);`);
    for (const a of assets) {
      sqlLines.push(`INSERT OR REPLACE INTO assets (id, asset_code, equipment_name, category, brand, model, serial_number, laboratory_room, workstation_number, specifications, acquisition_date, status, created_by_user_id, created_at, updated_at) VALUES (${a.id}, ${escapeSqlValue(a.asset_code)}, ${escapeSqlValue(a.equipment_name)}, ${escapeSqlValue(a.category)}, ${escapeSqlValue(a.brand)}, ${escapeSqlValue(a.model)}, ${escapeSqlValue(a.serial_number)}, ${escapeSqlValue(a.laboratory_room)}, ${escapeSqlValue(a.workstation_number)}, ${escapeSqlValue(a.specifications)}, ${escapeSqlValue(a.acquisition_date)}, ${escapeSqlValue(a.status)}, ${escapeSqlValue(a.created_by_user_id)}, ${escapeSqlValue(a.created_at)}, ${escapeSqlValue(a.updated_at)});`);
    }
    sqlLines.push('');

    // DDL and data for maintenance_records
    sqlLines.push('-- Table: maintenance_records');
    sqlLines.push(`CREATE TABLE IF NOT EXISTS maintenance_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  record_number TEXT NOT NULL UNIQUE,
  asset_id INTEGER NOT NULL,
  reported_by_user_id INTEGER NOT NULL,
  assigned_technician_id INTEGER,
  issue_title TEXT NOT NULL,
  issue_description TEXT NOT NULL,
  priority TEXT NOT NULL CHECK(priority IN ('Low', 'Medium', 'High')),
  maintenance_status TEXT NOT NULL DEFAULT 'Reported' CHECK(maintenance_status IN ('Reported', 'In Progress', 'Completed', 'Cancelled')),
  diagnosis TEXT,
  actions_taken TEXT,
  resolution_notes TEXT,
  reported_at TEXT NOT NULL DEFAULT (datetime('now')),
  started_at TEXT,
  completed_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);`);
    for (const m of maintenance) {
      sqlLines.push(`INSERT OR REPLACE INTO maintenance_records (id, record_number, asset_id, reported_by_user_id, assigned_technician_id, issue_title, issue_description, priority, maintenance_status, diagnosis, actions_taken, resolution_notes, reported_at, started_at, completed_at, updated_at) VALUES (${m.id}, ${escapeSqlValue(m.record_number)}, ${m.asset_id}, ${m.reported_by_user_id}, ${escapeSqlValue(m.assigned_technician_id)}, ${escapeSqlValue(m.issue_title)}, ${escapeSqlValue(m.issue_description)}, ${escapeSqlValue(m.priority)}, ${escapeSqlValue(m.maintenance_status)}, ${escapeSqlValue(m.diagnosis)}, ${escapeSqlValue(m.actions_taken)}, ${escapeSqlValue(m.resolution_notes)}, ${escapeSqlValue(m.reported_at)}, ${escapeSqlValue(m.started_at)}, ${escapeSqlValue(m.completed_at)}, ${escapeSqlValue(m.updated_at)});`);
    }
    sqlLines.push('');

    // DDL and data for audit_logs
    sqlLines.push('-- Table: audit_logs');
    sqlLines.push(`CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_user_id INTEGER,
  action TEXT NOT NULL,
  module TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id INTEGER,
  previous_values TEXT,
  new_values TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);`);
    for (const l of auditLogs) {
      sqlLines.push(`INSERT OR REPLACE INTO audit_logs (id, actor_user_id, action, module, entity_type, entity_id, previous_values, new_values, created_at) VALUES (${l.id}, ${escapeSqlValue(l.actor_user_id)}, ${escapeSqlValue(l.action)}, ${escapeSqlValue(l.module)}, ${escapeSqlValue(l.entity_type)}, ${escapeSqlValue(l.entity_id)}, ${escapeSqlValue(l.previous_values)}, ${escapeSqlValue(l.new_values)}, ${escapeSqlValue(l.created_at)});`);
    }
    sqlLines.push('');

    // DDL and data for backup_records
    sqlLines.push('-- Table: backup_records');
    sqlLines.push(`CREATE TABLE IF NOT EXISTS backup_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  filename TEXT NOT NULL UNIQUE,
  storage_location TEXT NOT NULL,
  created_by_user_id INTEGER,
  file_size INTEGER NOT NULL,
  checksum TEXT NOT NULL,
  backup_status TEXT NOT NULL DEFAULT 'Completed' CHECK(backup_status IN ('Completed', 'Failed')),
  restore_test_status TEXT NOT NULL DEFAULT 'Untested' CHECK(restore_test_status IN ('Untested', 'Passed', 'Failed')),
  restored_test_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);`);
    for (const b of backups) {
      sqlLines.push(`INSERT OR REPLACE INTO backup_records (id, filename, storage_location, created_by_user_id, file_size, checksum, backup_status, restore_test_status, restored_test_at, created_at) VALUES (${b.id}, ${escapeSqlValue(b.filename)}, ${escapeSqlValue(b.storage_location)}, ${escapeSqlValue(b.created_by_user_id)}, ${b.file_size}, ${escapeSqlValue(b.checksum)}, ${escapeSqlValue(b.backup_status)}, ${escapeSqlValue(b.restore_test_status)}, ${escapeSqlValue(b.restored_test_at)}, ${escapeSqlValue(b.created_at)});`);
    }
    sqlLines.push('');
    sqlLines.push('COMMIT;');
    sqlLines.push('PRAGMA foreign_keys = ON;');

    const sqlContent = sqlLines.join('\n');
    const checksum = crypto.createHash('sha256').update(sqlContent).digest('hex');
    fs.writeFileSync(filePath, sqlContent, 'utf-8');
    const fileSize = Buffer.byteLength(sqlContent, 'utf-8');

    const result = await run(
      `INSERT INTO backup_records (filename, storage_location, created_by_user_id, file_size, checksum, backup_status, restore_test_status, created_at)
       VALUES (?, ?, ?, ?, ?, 'Completed', 'Untested', datetime('now'))`,
      [filename, filePath, userId, fileSize, checksum]
    );

    const backupRecord = await queryOne('SELECT * FROM backup_records WHERE id = ?', [result.lastInsertRowid]);

    await logAuditEvent({
      actorUserId: userId,
      action: 'DATABASE_BACKUP_CREATED',
      module: 'BACKUP',
      entityType: 'backup_records',
      entityId: result.lastInsertRowid,
      newValues: { filename, fileSize, checksum, storageLocation: filePath }
    });

    return { success: true, backupRecord };
  } catch (err: any) {
    console.error('Backup creation failed:', err);
    return { success: false, error: err.message || 'Database backup generation encountered a fatal error.' };
  }
}

export async function runIsolatedRestoreTest(backupId: number, userId: number): Promise<{
  success: boolean;
  resultStatus: 'Passed' | 'Failed';
  message: string;
  details?: any;
}> {
  const startTime = Date.now();
  const backup = await queryOne('SELECT * FROM backup_records WHERE id = ?', [backupId]);
  if (!backup) {
    return { success: false, resultStatus: 'Failed', message: 'Backup record not found.' };
  }

  const filePath = backup.storage_location;
  if (!fs.existsSync(filePath)) {
    await run(
      `UPDATE backup_records SET restore_test_status = 'Failed', restored_test_at = datetime('now') WHERE id = ?`,
      [backupId]
    );
    await logAuditEvent({
      actorUserId: userId,
      action: 'RESTORE_TEST_FAILED',
      module: 'BACKUP',
      entityType: 'backup_records',
      entityId: backupId,
      newValues: { error: 'Backup file missing on disk' }
    });
    return {
      success: false,
      resultStatus: 'Failed',
      message: `Backup file ${backup.filename} does not exist at storage location.`
    };
  }

  try {
    const sqlContent = fs.readFileSync(filePath, 'utf-8');

    // 1. Checksum integrity verification
    const computedChecksum = crypto.createHash('sha256').update(sqlContent).digest('hex');
    if (computedChecksum !== backup.checksum) {
      throw new Error(`Checksum mismatch! Recorded: ${backup.checksum.slice(0, 10)}..., Computed: ${computedChecksum.slice(0, 10)}... Possible data corruption.`);
    }

    // 2. Initialize an isolated sandbox SQL database instance (NEVER touching production database)
    const SQL = await getSqlModule();
    const testDb = new SQL.Database();

    // 3. Import SQL into isolated database sandbox
    testDb.run(sqlContent);

    // 4. Verification queries on isolated database
    const userCount = testDb.exec('SELECT COUNT(*) FROM users;')[0]?.values[0][0] || 0;
    const assetCount = testDb.exec('SELECT COUNT(*) FROM assets;')[0]?.values[0][0] || 0;
    const maintCount = testDb.exec('SELECT COUNT(*) FROM maintenance_records;')[0]?.values[0][0] || 0;
    const auditCount = testDb.exec('SELECT COUNT(*) FROM audit_logs;')[0]?.values[0][0] || 0;

    // 5. Foreign Key integrity test inside isolated sandbox
    const orphanCheck = testDb.exec(`
      SELECT COUNT(*) FROM maintenance_records m
      LEFT JOIN assets a ON m.asset_id = a.id
      WHERE a.id IS NULL;
    `);
    const orphanCount = orphanCheck[0]?.values[0][0] || 0;
    if (Number(orphanCount) > 0) {
      throw new Error(`Integrity check failed: ${orphanCount} orphaned maintenance records found with non-existent asset foreign key.`);
    }

    testDb.close();

    const durationMs = Date.now() - startTime;
    const testDetails = {
      verifiedAt: new Date().toISOString(),
      durationMs,
      checksumVerified: true,
      tablesVerified: ['users', 'assets', 'maintenance_records', 'audit_logs', 'backup_records'],
      recordCounts: {
        users: Number(userCount),
        assets: Number(assetCount),
        maintenance_records: Number(maintCount),
        audit_logs: Number(auditCount)
      },
      foreignKeyIntegrity: 'Passed (0 orphan relationships)'
    };

    // Update backup test status
    await run(
      `UPDATE backup_records SET restore_test_status = 'Passed', restored_test_at = datetime('now') WHERE id = ?`,
      [backupId]
    );

    await logAuditEvent({
      actorUserId: userId,
      action: 'RESTORE_TEST_PASSED',
      module: 'BACKUP',
      entityType: 'backup_records',
      entityId: backupId,
      newValues: testDetails
    });

    return {
      success: true,
      resultStatus: 'Passed',
      message: `Isolated restoration test successfully verified ${userCount} users, ${assetCount} assets, and ${maintCount} maintenance records without errors.`,
      details: testDetails
    };
  } catch (err: any) {
    console.error('Isolated restoration test failed:', err);
    await run(
      `UPDATE backup_records SET restore_test_status = 'Failed', restored_test_at = datetime('now') WHERE id = ?`,
      [backupId]
    );
    await logAuditEvent({
      actorUserId: userId,
      action: 'RESTORE_TEST_FAILED',
      module: 'BACKUP',
      entityType: 'backup_records',
      entityId: backupId,
      newValues: { error: err.message }
    });
    return {
      success: false,
      resultStatus: 'Failed',
      message: `Restoration test failed verification: ${err.message}`
    };
  }
}
