import React, { useState } from 'react';
import {
  X,
  Play,
  CheckCircle2,
  AlertTriangle,
  Database,
  FileCode,
  ShieldCheck,
  Check,
  AlertCircle
} from 'lucide-react';
import type { BackupRecord, RestoreTestResult } from '../../types';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';

interface RestoreTestModalProps {
  backup: BackupRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onTestComplete: () => void;
}

export const RestoreTestModal: React.FC<RestoreTestModalProps> = ({
  backup,
  isOpen,
  onClose,
  onTestComplete
}) => {
  const { showToast } = useToast();
  const [isRunning, setIsRunning] = useState(false);
  const [testResult, setTestResult] = useState<RestoreTestResult | null>(null);

  if (!isOpen || !backup) return null;

  const handleRunTest = async () => {
    try {
      setIsRunning(true);
      setTestResult(null);
      const res = await api.testRestore(backup.id);
      setTestResult(res);
      if (res.resultStatus === 'Passed') {
        showToast(res.message, 'success');
      } else {
        showToast(res.message, 'error');
      }
      onTestComplete();
    } catch (err: any) {
      showToast(err.message || 'Restoration test failed', 'error');
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-100 text-blue-600 rounded-xl">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">Isolated Restoration Testing Sandbox</h3>
              <p className="text-xs text-slate-500">
                Safe dry-run restore validation without modifying production records
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Target Backup Overview Card */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-500 uppercase tracking-wider">Target Backup File</span>
              <span className="font-mono text-blue-600 font-bold">{backup.filename}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Recorded Size</span>
              <span className="font-mono text-slate-800">{(backup.file_size / 1024).toFixed(2)} KB</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">SHA-256 Checksum</span>
              <span className="font-mono text-slate-700 truncate max-w-xs">{backup.checksum}</span>
            </div>
          </div>

          {/* Verification Protocol Details */}
          <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200/80 text-xs text-blue-900 space-y-1.5">
            <div className="font-bold flex items-center gap-1.5 text-blue-900">
              <ShieldCheck className="w-4 h-4 text-blue-700" />
              <span>Isolated Sandbox Safety Protocol</span>
            </div>
            <p className="leading-relaxed text-blue-800">
              The test initializes a completely isolated SQL database sandbox, executes the SQL backup dump, verifies SHA-256 file integrity, counts restored rows across all 5 relational tables, and validates foreign-key relational integrity.
            </p>
            <p className="font-semibold text-blue-950">
              The live production database is 100% untouched and isolated during this test.
            </p>
          </div>

          {/* Test Execution Result */}
          {testResult && (
            <div
              className={`p-4 rounded-xl border space-y-3 animate-in fade-in ${
                testResult.resultStatus === 'Passed'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-rose-50 border-rose-200 text-rose-950'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {testResult.resultStatus === 'Passed' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-bold text-sm">
                    {testResult.resultStatus === 'Passed' ? 'Restoration Test Passed!' : 'Restoration Test Failed'}
                  </div>
                  <p className="text-xs mt-0.5">{testResult.message}</p>
                </div>
              </div>

              {testResult.details && (
                <div className="mt-3 p-3 bg-white/80 rounded-lg border border-emerald-200/60 text-xs space-y-1.5 text-slate-800">
                  <div className="font-bold uppercase tracking-wider text-[10px] text-slate-500">
                    Diagnostics & Restored Counts
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>Users Restored: <strong>{testResult.details.recordCounts.users}</strong></div>
                    <div>Assets Restored: <strong>{testResult.details.recordCounts.assets}</strong></div>
                    <div>Maintenance Records: <strong>{testResult.details.recordCounts.maintenance_records}</strong></div>
                    <div>Audit Log Entries: <strong>{testResult.details.recordCounts.audit_logs}</strong></div>
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <span>Integrity: <strong className="text-emerald-700">{testResult.details.foreignKeyIntegrity}</strong></span>
                    <span>Duration: <strong>{testResult.details.durationMs}ms</strong></span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Trigger action */}
          <div className="pt-2 flex justify-center">
            <button
              onClick={handleRunTest}
              disabled={isRunning}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-md transition-all flex items-center gap-2 disabled:opacity-50"
            >
              {isRunning ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Executing Isolated Sandbox Test...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>Execute Isolated Sandbox Test</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-xl transition-colors"
          >
            Close Sandbox
          </button>
        </div>
      </div>
    </div>
  );
};
