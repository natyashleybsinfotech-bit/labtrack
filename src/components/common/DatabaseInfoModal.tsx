import React, { useState } from 'react';
import { Database, ShieldCheck, FileCode, CheckCircle2, RefreshCw, X, Server } from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';

interface DatabaseInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRefreshData?: () => void;
}

export const DatabaseInfoModal: React.FC<DatabaseInfoModalProps> = ({ isOpen, onClose, onRefreshData }) => {
  const { showToast } = useToast();
  const [seeding, setSeeding] = useState(false);
  if (!isOpen) return null;

  const handleSeed = async (force: boolean) => {
    try {
      setSeeding(true);
      const res = await api.seedDatabase(force);
      showToast(res.message, 'success');
      if (onRefreshData) onRefreshData();
    } catch (err: any) {
      showToast(err.message || 'Seeding failed', 'error');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-100 text-blue-600 rounded-xl">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">Database Engine & Architecture</h3>
              <p className="text-xs text-slate-500">System Administration & Maintenance Data Abstraction</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Status badge */}
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <div className="font-semibold text-emerald-900">
                Active Relational Database
              </div>
              <div className="text-emerald-700 mt-1">
                Connected to the active database with ACID transactions, foreign keys, and indexes.
              </div>
            </div>
          </div>

          {/* Tables Overview */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">5 Core Relational Tables</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                <span className="font-semibold text-slate-900 font-mono">1. users</span>
                <p className="text-slate-500 mt-0.5">Admin & Tech accounts, bcrypt passwords, role verification.</p>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                <span className="font-semibold text-slate-900 font-mono">2. assets</span>
                <p className="text-slate-500 mt-0.5">Hardware codes, lab rooms, workstation assignments, status.</p>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                <span className="font-semibold text-slate-900 font-mono">3. maintenance_records</span>
                <p className="text-slate-500 mt-0.5">Tickets, diagnosis, actions, technician assignments, history.</p>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                <span className="font-semibold text-slate-900 font-mono">4. audit_logs</span>
                <p className="text-slate-500 mt-0.5">Append-only audit trail with sanitized JSON state diffs.</p>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50 col-span-1 md:col-span-2">
                <span className="font-semibold text-slate-900 font-mono">5. backup_records</span>
                <p className="text-slate-500 mt-0.5">Timestamped SQL backup dumps, SHA-256 checksums, and isolated sandbox restore verification tests.</p>
              </div>
            </div>
          </div>

          {/* Production MySQL Migration */}
          <div className="p-4 rounded-xl bg-slate-900 text-white space-y-2">
            <div className="flex items-center gap-2 font-semibold text-sm text-teal-400">
              <Server className="w-4 h-4" />
              <span>Production MySQL / MariaDB Migration Files</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              LabTrack includes production DDL in <code className="text-teal-300 font-mono">database/schema.mysql.sql</code> and step-by-step connection instructions in <code className="text-teal-300 font-mono">database/MIGRATION_GUIDE.md</code>.
            </p>
            <div className="text-xs text-slate-400 font-mono bg-slate-950 p-2.5 rounded-lg overflow-x-auto">
              mysql -h localhost -u root -p &lt; database/schema.mysql.sql
            </div>
          </div>

          {/* Seed Tools */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-800">Development Seed Data</div>
              <div className="text-xs text-slate-500">Reset or populate standard college laboratory demo stations</div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => handleSeed(true)}
                disabled={seeding}
                className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${seeding ? 'animate-spin' : ''}`} />
                Reset & Re-seed Sample Data
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-xl transition-colors"
          >
            Close Overview
          </button>
        </div>
      </div>
    </div>
  );
};
