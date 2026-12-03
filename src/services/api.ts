import type {
  User,
  Asset,
  MaintenanceRecord,
  AuditLog,
  BackupRecord,
  BackupStats,
  RestoreTestResult
} from '../types';

class ApiService {
  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(options.headers as Record<string, string> || {})
    };

    // If session token exists in sessionStorage (as a fallback or fast client cache)
    const clientToken = sessionStorage.getItem('labtrack_token');
    if (clientToken) {
      headers['x-session-token'] = clientToken;
    }

    const response = await fetch(`/api${endpoint}`, {
      ...options,
      headers
    });

    if (response.status === 401) {
      sessionStorage.removeItem('labtrack_token');
      // If unauthorized on auth/me or api, throw auth error
      const errorData = await response.json().catch(() => ({ error: 'Unauthorized' }));
      throw new Error(errorData.error || 'Session expired. Please log in.');
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: `Request failed with status ${response.status}` }));
      throw new Error(errorData.error || `HTTP error ${response.status}`);
    }

    return response.json();
  }

  // Auth
  async login(identifier: string, password: string): Promise<{ token: string; user: User }> {
    const res = await this.request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password })
    });
    if (res.token) {
      sessionStorage.setItem('labtrack_token', res.token);
    }
    return res;
  }

  async logout(): Promise<void> {
    try {
      await this.request('/auth/logout', { method: 'POST' });
    } finally {
      sessionStorage.removeItem('labtrack_token');
    }
  }

  async getMe(): Promise<{ user: User }> {
    return this.request<{ user: User }>('/auth/me');
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<{ message: string }> {
    return this.request('/auth/change-password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword })
    });
  }

  async getDemoCredentials(): Promise<any> {
    return this.request('/auth/demo-credentials');
  }

  async getDbInfo(): Promise<{ dbType: string; engine: string; connection: string; isMySql: boolean }> {
    return this.request('/system/db-info');
  }

  async seedDatabase(force: boolean = false): Promise<{ seeded: boolean; message: string }> {
    return this.request('/system/seed', {
      method: 'POST',
      body: JSON.stringify({ force })
    });
  }

  // Assets
  async getAssets(params?: {
    search?: string;
    category?: string;
    laboratory?: string;
    status?: string;
    sort?: string;
    order?: string;
  }): Promise<{ assets: Asset[]; total: number; filterOptions: { categories: string[]; laboratories: string[] } }> {
    const query = new URLSearchParams();
    if (params?.search) query.append('search', params.search);
    if (params?.category) query.append('category', params.category);
    if (params?.laboratory) query.append('laboratory', params.laboratory);
    if (params?.status) query.append('status', params.status);
    if (params?.sort) query.append('sort', params.sort);
    if (params?.order) query.append('order', params.order);

    return this.request(`/assets?${query.toString()}`);
  }

  async getAsset(id: number): Promise<{ asset: Asset }> {
    return this.request(`/assets/${id}`);
  }

  async getAssetMaintenance(id: number): Promise<{ records: MaintenanceRecord[] }> {
    return this.request(`/assets/${id}/maintenance`);
  }

  async createAsset(data: Partial<Asset> & { assetCode: string; equipmentName: string; category: string; laboratoryRoom: string }): Promise<{ asset: Asset; message: string }> {
    return this.request('/assets', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async updateAsset(id: number, data: any): Promise<{ asset: Asset; message: string }> {
    return this.request(`/assets/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  async retireAsset(id: number): Promise<{ asset: Asset; message: string }> {
    return this.request(`/assets/${id}/retire`, {
      method: 'PUT'
    });
  }

  async importAssets(assets: Array<Record<string, string>>): Promise<{ importedCount: number; message: string }> {
    return this.request('/assets/import', {
      method: 'POST',
      body: JSON.stringify({ assets })
    });
  }

  // Maintenance
  async getMaintenanceRecords(params?: {
    search?: string;
    status?: string;
    priority?: string;
    technicianId?: number;
    assetId?: number;
  }): Promise<{ records: MaintenanceRecord[]; total: number; technicians: Array<{ id: number; full_name: string; username: string }> }> {
    const query = new URLSearchParams();
    if (params?.search) query.append('search', params.search);
    if (params?.status) query.append('status', params.status);
    if (params?.priority) query.append('priority', params.priority);
    if (params?.technicianId) query.append('technicianId', String(params.technicianId));
    if (params?.assetId) query.append('assetId', String(params.assetId));

    return this.request(`/maintenance?${query.toString()}`);
  }

  async getMaintenanceRecord(id: number): Promise<{ record: MaintenanceRecord; timeline: AuditLog[] }> {
    return this.request(`/maintenance/${id}`);
  }

  async createMaintenanceRecord(data: {
    assetId: number;
    issueTitle: string;
    issueDescription: string;
    priority: string;
    dueDate?: string;
    assignedTechnicianId?: number | null;
  }): Promise<{ record: MaintenanceRecord; message: string }> {
    return this.request('/maintenance', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async assignTechnician(id: number, assignedTechnicianId: number | null): Promise<{ message: string }> {
    return this.request(`/maintenance/${id}/assign`, {
      method: 'PUT',
      body: JSON.stringify({ assignedTechnicianId })
    });
  }

  async startMaintenance(id: number, data?: { diagnosis?: string; notes?: string }): Promise<{ message: string }> {
    return this.request(`/maintenance/${id}/start`, {
      method: 'PUT',
      body: JSON.stringify(data || {})
    });
  }

  async saveMaintenanceProgress(id: number, data: { diagnosis?: string; actionsTaken?: string; resolutionNotes?: string }): Promise<{ message: string }> {
    return this.request(`/maintenance/${id}/progress`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  async completeMaintenance(id: number, data: { diagnosis?: string; actionsTaken: string; resolutionNotes: string }): Promise<{ message: string; assetStatus: string; activeRemainingIssues: number }> {
    return this.request(`/maintenance/${id}/complete`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  async cancelMaintenance(id: number, reason: string): Promise<{ message: string }> {
    return this.request(`/maintenance/${id}/cancel`, {
      method: 'PUT',
      body: JSON.stringify({ reason })
    });
  }

  // Users (Admin)
  async getUsers(): Promise<{ users: User[] }> {
    return this.request('/users');
  }

  async createUser(data: { fullName: string; username: string; email: string; role: string }): Promise<{ user: User; message: string }> {
    return this.request('/users', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async updateUser(id: number, data: { fullName: string; email: string; role: string }): Promise<{ user: User; message: string }> {
    return this.request(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  async toggleUserStatus(id: number, accountStatus: 'Active' | 'Disabled'): Promise<{ message: string }> {
    return this.request(`/users/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ accountStatus })
    });
  }

  async resetUserPassword(id: number, newPassword: string): Promise<{ message: string }> {
    return this.request(`/users/${id}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword })
    });
  }

  // Audit Logs (Admin)
  async getAuditLogs(params?: {
    module?: string;
    action?: string;
    userId?: number;
    startDate?: string;
    endDate?: string;
  }): Promise<{ logs: AuditLog[]; total: number; modules: string[]; actors: Array<{ id: number; full_name: string; username: string }> }> {
    const query = new URLSearchParams();
    if (params?.module) query.append('module', params.module);
    if (params?.action) query.append('action', params.action);
    if (params?.userId) query.append('userId', String(params.userId));
    if (params?.startDate) query.append('startDate', params.startDate);
    if (params?.endDate) query.append('endDate', params.endDate);

    return this.request(`/audit-logs?${query.toString()}`);
  }

  // Backup & Restore (Admin)
  async getBackups(): Promise<{ backups: BackupRecord[]; stats: BackupStats }> {
    return this.request('/backup');
  }

  async createBackup(): Promise<{ message: string; backup: BackupRecord }> {
    return this.request('/backup/create', { method: 'POST' });
  }

  async testRestore(backupId: number): Promise<RestoreTestResult> {
    return this.request(`/backup/${backupId}/test-restore`, { method: 'POST' });
  }

  getBackupDownloadUrl(backupId: number): string {
    return `/api/backup/${backupId}/download`;
  }

  // Dashboards
  async getDashboardStats(): Promise<any> {
    return this.request('/dashboard/stats');
  }
}

export const api = new ApiService();
