import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { initDatabase, saveDb, getBackupsDir, isMySqlActive } from '../server/db.js';
import { queryAll, queryOne, run } from '../server/dbHelper.js';
import { hashPassword } from '../server/auth.js';

async function cleanData() {
  console.log('=== CLEANING LABTRACK DATABASE (RESET TO ZERO) ===');

  const dbStatus = await initDatabase();
  console.log(`[LabTrack] Active DB: ${dbStatus.message}`);

  const isMySql = isMySqlActive();

  // Disable FK temporarily to allow clean cascade
  if (isMySql) {
    await run('SET FOREIGN_KEY_CHECKS = 0;');
  } else {
    await run('PRAGMA foreign_keys = OFF;');
  }

  // 1. Delete all maintenance records
  await run('DELETE FROM maintenance_records');

  // 2. Delete all assets
  await run('DELETE FROM assets');

  // 3. Delete all backup records
  await run('DELETE FROM backup_records');

  // 4. Delete all audit logs
  await run('DELETE FROM audit_logs');

  // 5. Keep exactly the local demo Administrator and Technician accounts
  await run(`DELETE FROM users WHERE username NOT IN ('admin', 'ash.tech')`);
  const adminPassHash = await hashPassword('admin123');
  const techPassHash = await hashPassword('ash123');
  const existingAdmin = await queryOne(`SELECT id FROM users WHERE username = 'admin'`);
  const existingTechnician = await queryOne(`SELECT id FROM users WHERE username = 'ash.tech'`);

  if (existingAdmin) {
    await run(
      `UPDATE users SET full_name = ?, email = ?, password_hash = ?, role = 'Administrator', account_status = 'Active', updated_at = datetime('now') WHERE id = ?`,
      ['System Administrator', 'admin', adminPassHash, existingAdmin.id]
    );
  } else {
    await run(
      `INSERT INTO users (full_name, username, email, password_hash, role, account_status)
       VALUES ('System Administrator', 'admin', 'admin', ?, 'Administrator', 'Active')`,
      [adminPassHash]
    );
  }

  if (existingTechnician) {
    await run(
      `UPDATE users SET full_name = ?, email = ?, password_hash = ?, role = 'Technician', account_status = 'Active', updated_at = datetime('now') WHERE id = ?`,
      ['Ash Technician', 'ash.tech', techPassHash, existingTechnician.id]
    );
  } else {
    await run(
      `INSERT INTO users (full_name, username, email, password_hash, role, account_status)
       VALUES ('Ash Technician', 'ash.tech', 'ash.tech', ?, 'Technician', 'Active')`,
      [techPassHash]
    );
  }

  // 6. Reset autoincrement sequences
  if (!isMySql) {
    await run(`DELETE FROM sqlite_sequence WHERE name IN ('assets', 'maintenance_records', 'backup_records', 'audit_logs')`);
  } else {
    try {
      await run('ALTER TABLE assets AUTO_INCREMENT = 1;');
      await run('ALTER TABLE maintenance_records AUTO_INCREMENT = 1;');
      await run('ALTER TABLE backup_records AUTO_INCREMENT = 1;');
      await run('ALTER TABLE audit_logs AUTO_INCREMENT = 1;');
    } catch {
      // Ignore if not supported
    }
  }

  // Re-enable FK
  if (isMySql) {
    await run('SET FOREIGN_KEY_CHECKS = 1;');
  } else {
    await run('PRAGMA foreign_keys = ON;');
  }

  // 7. Get admin user id
  const admin = await queryOne(`SELECT id FROM users WHERE username = 'admin'`);
  const adminId = admin ? admin.id : 1;

  // 8. Insert clean initial audit log
  await run(
    `INSERT INTO audit_logs (actor_user_id, action, module, entity_type, entity_id, new_values)
     VALUES (?, 'SYSTEM_INITIALIZED', 'SYSTEM', 'system', 1, ?)`,
    [adminId, JSON.stringify({ message: 'LabTrack system initialized. Clean zero-data state ready for presentation.' })]
  );

  // 9. Remove all backup dump files from data/backups/
  const backupsDir = getBackupsDir();
  if (fs.existsSync(backupsDir)) {
    const files = fs.readdirSync(backupsDir);
    for (const file of files) {
      if (file.endsWith('.sql')) {
        fs.unlinkSync(path.join(backupsDir, file));
        console.log(`Deleted backup file: ${file}`);
      }
    }
  }

  // 10. Persist SQLite changes to disk if sqlite
  saveDb();

  // 11. Verify final counts
  const usersCount = (await queryOne('SELECT COUNT(*) as count FROM users')).count;
  const assetsCount = (await queryOne('SELECT COUNT(*) as count FROM assets')).count;
  const maintCount = (await queryOne('SELECT COUNT(*) as count FROM maintenance_records')).count;
  const auditCount = (await queryOne('SELECT COUNT(*) as count FROM audit_logs')).count;
  const backupCount = (await queryOne('SELECT COUNT(*) as count FROM backup_records')).count;

  const users = await queryAll('SELECT id, full_name, username, role, account_status FROM users ORDER BY id ASC');

  console.log('\n--- VERIFICATION RESULTS ---');
  console.log(`Users remaining: ${usersCount}`);
  console.log('User list:', users);
  console.log(`Assets remaining: ${assetsCount}`);
  console.log(`Maintenance records remaining: ${maintCount}`);
  console.log(`Audit logs remaining: ${auditCount}`);
  console.log(`Backup records remaining: ${backupCount}`);
  console.log('\n=== DATABASE RESET TO ZERO SUCCESSFUL ===');
  process.exit(0);
}

cleanData().catch((err) => {
  console.error('Error cleaning database:', err);
  process.exit(1);
});
