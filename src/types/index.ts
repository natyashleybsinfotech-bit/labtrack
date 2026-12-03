export type UserRole = 'Administrator' | 'Technician';
export type AccountStatus = 'Active' | 'Disabled';

export interface User {
  id: number;
  fullName: string;
  username: string;
  email: string;
  role: UserRole;
  mustChangePassword?: boolean;
  accountStatus?: AccountStatus;
  lastLoginAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  full_name?: string;
  account_status?: AccountStatus;
  last_login_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export type AssetStatus = 'Operational' | 'Under Maintenance' | 'Out of Service' | 'Retired';

export interface Asset {
  id: number;
  asset_code: string;
  equipment_name: string;
  category: string;
  brand?: string | null;
  model?: string | null;
  serial_number?: string | null;
  laboratory_room: string;
  workstation_number?: string | null;
  specifications?: string | null;
  acquisition_date?: string | null;
  status: AssetStatus;
  created_by_user_id?: number | null;
  created_by_name?: string | null;
  created_at: string;
  updated_at: string;
  maintenance_count?: number;
  last_maintenance_date?: string | null;
  active_issues_count?: number;
}

export type MaintenancePriority = 'Low' | 'Medium' | 'High';
export type MaintenanceStatus = 'Reported' | 'In Progress' | 'Completed' | 'Cancelled';

export interface MaintenanceRecord {
  id: number;
  record_number: string;
  asset_id: number;
  reported_by_user_id: number;
  assigned_technician_id?: number | null;
  issue_title: string;
  issue_description: string;
  priority: MaintenancePriority;
  maintenance_status: MaintenanceStatus;
  due_date?: string | null;
  diagnosis?: string | null;
  actions_taken?: string | null;
  resolution_notes?: string | null;
  reported_at: string;
  started_at?: string | null;
  completed_at?: string | null;
  updated_at: string;

  // Joined fields
  asset_code?: string;
  equipment_name?: string;
  laboratory_room?: string;
  asset_category?: string;
  asset_current_status?: AssetStatus;
  brand?: string | null;
  model?: string | null;
  workstation_number?: string | null;
  reporter_name?: string;
  reporter_username?: string;
  technician_name?: string;
  technician_username?: string;
}

export interface AuditLog {
  id: number;
  actor_user_id?: number | null;
  action: string;
  module: 'AUTH' | 'ASSETS' | 'MAINTENANCE' | 'USERS' | 'BACKUP' | 'SYSTEM';
  entity_type: string;
  entity_id?: number | null;
  previous_values?: string | null;
  new_values?: string | null;
  created_at: string;
  actor_name?: string | null;
  actor_username?: string | null;
  actor_role?: UserRole | null;
}

export interface BackupRecord {
  id: number;
  filename: string;
  storage_location: string;
  created_by_user_id?: number | null;
  created_by_name?: string | null;
  file_size: number;
  checksum: string;
  backup_status: 'Completed' | 'Failed';
  restore_test_status: 'Untested' | 'Passed' | 'Failed';
  restored_test_at?: string | null;
  created_at: string;
}

export interface BackupStats {
  totalBackups: number;
  totalBytes: number;
  latestBackupDate?: string | null;
  latestRestoreTestDate?: string | null;
  passedRestoreTests: number;
}

export interface RestoreTestResult {
  success: boolean;
  resultStatus: 'Passed' | 'Failed';
  message: string;
  details?: {
    verifiedAt: string;
    durationMs: number;
    checksumVerified: boolean;
    tablesVerified: string[];
    recordCounts: {
      users: number;
      assets: number;
      maintenance_records: number;
      audit_logs: number;
    };
    foreignKeyIntegrity: string;
  };
}
