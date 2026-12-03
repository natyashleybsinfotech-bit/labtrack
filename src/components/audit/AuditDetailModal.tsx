import React from 'react';
import { X, ShieldCheck, ArrowRight } from 'lucide-react';
import type { AuditLog } from '../../types';

interface AuditDetailModalProps {
  log: AuditLog | null;
  isOpen: boolean;
  onClose: () => void;
}

export const AuditDetailModal: React.FC<AuditDetailModalProps> = ({ log, isOpen, onClose }) => {
  if (!isOpen || !log) return null;

  let parsedPrev: any = null;
  let parsedNew: any = null;

  try {
    if (log.previous_values) parsedPrev = JSON.parse(log.previous_values);
  } catch {
    parsedPrev = log.previous_values;
  }

  try {
    if (log.new_values) parsedNew = JSON.parse(log.new_values);
  } catch {
    parsedNew = log.new_values;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-100 text-blue-600 rounded-xl">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">Audit Log State Inspection</h3>
              <p className="text-xs text-slate-500">Immutable record of mutation parameters and before/after values</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4 overflow-y-auto">
          {/* Metadata Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs">
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Action</span>
              <span className="font-semibold text-slate-900">{log.action}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Module</span>
              <span className="font-mono text-slate-900">{log.module}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Actor</span>
              <span className="font-medium text-slate-900">{log.actor_name || 'System Auto'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Timestamp</span>
              <span className="text-slate-700 font-mono text-[11px]">{log.created_at}</span>
            </div>
          </div>

          {/* Diffs / State Changes */}
          <div className="space-y-3">
            {parsedPrev && (
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                  Previous Database Values
                </span>
                <pre className="p-3 bg-slate-900 text-rose-300 rounded-xl text-xs font-mono overflow-x-auto max-h-48">
                  {typeof parsedPrev === 'object' ? JSON.stringify(parsedPrev, null, 2) : String(parsedPrev)}
                </pre>
              </div>
            )}

            {parsedNew && (
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                  New Recorded Values
                </span>
                <pre className="p-3 bg-slate-900 text-emerald-300 rounded-xl text-xs font-mono overflow-x-auto max-h-48">
                  {typeof parsedNew === 'object' ? JSON.stringify(parsedNew, null, 2) : String(parsedNew)}
                </pre>
              </div>
            )}

            {!parsedPrev && !parsedNew && (
              <div className="p-6 text-center text-xs text-slate-400">
                No payload mutation values recorded for this system event.
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-xl transition-colors"
          >
            Close Inspector
          </button>
        </div>
      </div>
    </div>
  );
};
