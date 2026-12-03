-- ========================================================
-- LabTrack: SQLite Development Database Schema
-- Compatible abstraction for local development & demonstration
-- ========================================================

PRAGMA foreign_keys = ON;

-- 1. users
CREATE TABLE IF NOT EXISTS users (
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
);

-- 2. assets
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

-- 3. maintenance_records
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

-- 4. audit_logs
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

-- 5. backup_records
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

CREATE INDEX IF NOT EXISTS idx_assets_code ON assets(asset_code);
CREATE INDEX IF NOT EXISTS idx_assets_status ON assets(status);
CREATE INDEX IF NOT EXISTS idx_assets_lab ON assets(laboratory_room);
CREATE INDEX IF NOT EXISTS idx_maintenance_asset ON maintenance_records(asset_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_status ON maintenance_records(maintenance_status);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_logs(actor_user_id);
CREATE INDEX IF NOT EXISTS idx_audit_module ON audit_logs(module);
