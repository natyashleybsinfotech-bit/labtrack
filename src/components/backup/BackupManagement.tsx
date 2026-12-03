import React, { useEffect, useState } from 'react';
import {
  Database,
  DatabaseBackup,
  Download,
  Play,
  ShieldCheck,
  HardDrive,
  RefreshCw,
  PlusCircle,
  FileCode,
  CheckCircle2,
  AlertTriangle,
  Server
} from 'lucide-react';
import type { BackupRecord, BackupStats } from '../../types';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../common/StatusBadge';
import { RestoreTestModal } from './RestoreTestModal';

export const BackupManagement: React.FC = () => {
  const { showToast } = useToast();
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [stats, setStats] = useState<BackupStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);

  // Restore test modal target
  const [selectedBackupForTest, setSelectedBackupForTest] = useState<BackupRecord | null>(null);

  const fetchBackups = async () => {
    try {
      setLoading(true);
      const res = await api.getBackups();
      setBackups(res.backups);
      setStats(res.stats);
    } catch (err: any) {
      showToast(err.message || 'Failed to load database backups', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBackups();
  }, []);

  const handleCreateBackup = async () => {
    try {
      setIsCreating(true);
      const res = await api.createBackup();
      showToast(res.message, 'success');
      fetchBackups();
    } catch (err: any) {
      showToast(err.message || 'Backup generation failed', 'error');
    } finally {
      setIsCreating(false);
    }
  };

  const handleDownload = (backup: BackupRecord) => {
    const url = api.getBackupDownloadUrl(backup.id);
    const link = document.createElement('a');
    link.href = url;
    link.download = backup.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Downloading ${backup.filename}...`, 'info');
  };

  return (
    <div className="p-4 sm:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Database Backup & Disaster Recovery</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Generate timestamped SQL database dumps, download cryptographically verified archives, and run isolated sandbox restore tests.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchBackups}
            className="p-2 text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors shadow-2xs"
            title="Refresh backups"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={handleCreateBackup}
            disabled={isCreating}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-xs disabled:opacity-50"
          >
            <PlusCircle className={`w-4 h-4 ${isCreating ? 'animate-spin' : ''}`} />
            <span>{isCreating ? 'Generating SQL Dump...' : 'Create Database Backup'}</span>
          </button>
        </div>
      </div>

      {/* 4 Dashboard Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Total Backups */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Backups</span>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              {stats?.totalBackups || 0}
            </div>
            <div className="text-xs text-slate-400 mt-1">Archived SQL dumps</div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <DatabaseBackup className="w-6 h-6" />
          </div>
        </div>

        {/* Latest Backup */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Latest Backup</span>
            <div className="text-sm font-bold text-slate-900 mt-1 truncate">
              {stats?.latestBackupDate ? stats.latestBackupDate.slice(0, 16) : 'Never'}
            </div>
            <div className="text-xs text-slate-400 mt-1">Most recent dump</div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
            <Database className="w-6 h-6" />
          </div>
        </div>

        {/* Latest Restore Test */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Latest Restore Test</span>
            <div className="text-sm font-bold text-slate-900 mt-1 truncate">
              {stats?.latestRestoreTestDate ? stats.latestRestoreTestDate.slice(0, 16) : 'Untested'}
            </div>
            <div className="text-xs text-emerald-600 font-semibold mt-1">
              {stats?.passedRestoreTests || 0} verified tests
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
        </div>

        {/* Storage Usage */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Backup Storage Usage</span>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              {stats?.totalBytes ? `${(stats.totalBytes / 1024).toFixed(1)} KB` : '0 KB'}
            </div>
            <div className="text-xs text-slate-400 mt-1">Disk storage utilized</div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
            <HardDrive className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Production Safety Protocol Notice */}
      <div className="p-4 rounded-xl bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-blue-500/20 text-blue-400 shrink-0 mt-0.5">
            <Server className="w-5 h-5" />
          </div>
          <div className="text-xs">
            <div className="font-bold text-sm text-blue-300">Enterprise System Administration Safety Rule</div>
            <p className="text-slate-300 mt-0.5 leading-relaxed">
              LabTrack enforces a non-destructive restoration policy. Tests run in an isolated memory database sandbox to verify checksums and integrity. One-click production overwrites are strictly barred to prevent catastrophic data loss.
            </p>
          </div>
        </div>
        <div className="shrink-0 font-mono text-xs bg-slate-950 px-3 py-2 rounded-lg text-teal-400 border border-slate-800">
          SHA-256 Verified
        </div>
      </div>

      {/* Backups Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-sm sm:text-base">Backup History & Verification Log</h3>
            <p className="text-xs text-slate-500">All registered SQL dumps stored in protected server-side repository</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                <th className="px-5 py-3.5">Filename</th>
                <th className="px-5 py-3.5">Creation Date</th>
                <th className="px-5 py-3.5">Created By</th>
                <th className="px-5 py-3.5">File Size</th>
                <th className="px-5 py-3.5">Backup Status</th>
                <th className="px-5 py-3.5">Restore Test Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-48" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-28" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-24" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-16" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-20" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-20" /></td>
                    <td className="px-5 py-4 text-right"><div className="h-4 bg-slate-200 rounded w-28 ml-auto" /></td>
                  </tr>
                ))
              ) : backups.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-slate-500">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                      <DatabaseBackup className="w-6 h-6" />
                    </div>
                    <div className="text-sm font-semibold text-slate-800">No Backups Yet</div>
                    <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                      Click 'Create Database Backup' above to generate your first timestamped SQL dump.
                    </p>
                  </td>
                </tr>
              ) : (
                backups.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                    {/* Filename */}
                    <td className="px-5 py-3.5 font-mono font-semibold text-blue-700">
                      <div className="flex items-center gap-2">
                        <FileCode className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>{b.filename}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono truncate max-w-xs mt-0.5">
                        SHA256: {b.checksum}
                      </div>
                    </td>

                    {/* Date */}
                    <td className="px-5 py-3.5 text-slate-600 font-mono text-[11px]">
                      {b.created_at}
                    </td>

                    {/* Created by */}
                    <td className="px-5 py-3.5 font-medium text-slate-900">
                      {b.created_by_name || 'System Administrator'}
                    </td>

                    {/* Size */}
                    <td className="px-5 py-3.5 font-mono text-slate-700">
                      {(b.file_size / 1024).toFixed(2)} KB
                    </td>

                    {/* Status */}
                    <td className="px-5 py-3.5">
                      <StatusBadge status={b.backup_status} size="sm" />
                    </td>

                    {/* Restore Test */}
                    <td className="px-5 py-3.5">
                      <div className="flex flex-col gap-1">
                        <StatusBadge status={b.restore_test_status} size="sm" />
                        {b.restored_test_at && (
                          <span className="text-[10px] text-slate-400">
                            Tested {b.restored_test_at.slice(0, 10)}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setSelectedBackupForTest(b)}
                          className="px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors flex items-center gap-1.5"
                          title="Run Isolated Restoration Test"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Test Restore</span>
                        </button>

                        <button
                          onClick={() => handleDownload(b)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                          title="Download SQL File"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Restore Test Modal */}
      <RestoreTestModal
        backup={selectedBackupForTest}
        isOpen={Boolean(selectedBackupForTest)}
        onClose={() => setSelectedBackupForTest(null)}
        onTestComplete={fetchBackups}
      />
    </div>
  );
};
