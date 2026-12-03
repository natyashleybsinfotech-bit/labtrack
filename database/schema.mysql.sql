-- ========================================================
-- LabTrack: Computer Laboratory Asset & Maintenance Management
-- MySQL / MariaDB Production Schema (Engine: InnoDB, Charset: utf8mb4)
-- ========================================================

CREATE DATABASE IF NOT EXISTS labtrack_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE labtrack_db;

-- 1. users Table
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  username VARCHAR(60) NOT NULL UNIQUE,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  must_change_password TINYINT(1) NOT NULL DEFAULT 0,
  role ENUM('Administrator', 'Technician') NOT NULL,
  account_status ENUM('Active', 'Disabled') NOT NULL DEFAULT 'Active',
  last_login_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_username (username),
  INDEX idx_users_email (email),
  INDEX idx_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. assets Table
CREATE TABLE IF NOT EXISTS assets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  asset_code VARCHAR(50) NOT NULL UNIQUE,
  equipment_name VARCHAR(150) NOT NULL,
  category VARCHAR(80) NOT NULL,
  brand VARCHAR(80) NULL,
  model VARCHAR(100) NULL,
  serial_number VARCHAR(100) NULL UNIQUE,
  laboratory_room VARCHAR(80) NOT NULL,
  workstation_number VARCHAR(50) NULL,
  specifications TEXT NULL,
  acquisition_date DATE NULL,
  status ENUM('Operational', 'Under Maintenance', 'Out of Service', 'Retired') NOT NULL DEFAULT 'Operational',
  created_by_user_id INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_assets_created_by FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_assets_code (asset_code),
  INDEX idx_assets_status (status),
  INDEX idx_assets_category (category),
  INDEX idx_assets_laboratory (laboratory_room)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. maintenance_records Table
CREATE TABLE IF NOT EXISTS maintenance_records (
  id INT AUTO_INCREMENT PRIMARY KEY,
  record_number VARCHAR(50) NOT NULL UNIQUE,
  asset_id INT NOT NULL,
  reported_by_user_id INT NOT NULL,
  assigned_technician_id INT NULL,
  issue_title VARCHAR(200) NOT NULL,
  issue_description TEXT NOT NULL,
  priority ENUM('Low', 'Medium', 'High') NOT NULL DEFAULT 'Medium',
  due_date DATE NULL,
  maintenance_status ENUM('Reported', 'In Progress', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Reported',
  diagnosis TEXT NULL,
  actions_taken TEXT NULL,
  resolution_notes TEXT NULL,
  reported_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  started_at DATETIME NULL,
  completed_at DATETIME NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_maint_asset FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE RESTRICT,
  CONSTRAINT fk_maint_reporter FOREIGN KEY (reported_by_user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_maint_technician FOREIGN KEY (assigned_technician_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_maint_record_number (record_number),
  INDEX idx_maint_asset_id (asset_id),
  INDEX idx_maint_status (maintenance_status),
  INDEX idx_maint_assigned (assigned_technician_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. audit_logs Table (Append-only)
CREATE TABLE IF NOT EXISTS audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  actor_user_id INT NULL,
  action VARCHAR(80) NOT NULL,
  module VARCHAR(60) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id INT NULL,
  previous_values JSON NULL,
  new_values JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_audit_actor (actor_user_id),
  INDEX idx_audit_module (module),
  INDEX idx_audit_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. backup_records Table
CREATE TABLE IF NOT EXISTS backup_records (
  id INT AUTO_INCREMENT PRIMARY KEY,
  filename VARCHAR(255) NOT NULL UNIQUE,
  storage_location VARCHAR(255) NOT NULL,
  created_by_user_id INT NULL,
  file_size BIGINT NOT NULL,
  checksum VARCHAR(128) NOT NULL,
  backup_status ENUM('Completed', 'Failed') NOT NULL DEFAULT 'Completed',
  restore_test_status ENUM('Untested', 'Passed', 'Failed') NOT NULL DEFAULT 'Untested',
  restored_test_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_backup_created_by FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_backup_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
