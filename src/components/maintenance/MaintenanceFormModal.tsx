import React, { useState, useEffect } from 'react';
import { X, Wrench, AlertCircle, Search, Monitor } from 'lucide-react';
import type { Asset, MaintenancePriority } from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

function localDateString(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

interface MaintenanceFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newRecordId?: number) => void;
  preselectedAsset?: Asset | null;
}

export const MaintenanceFormModal: React.FC<MaintenanceFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  preselectedAsset
}) => {
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [assets, setAssets] = useState<Asset[]>([]);
  const [technicians, setTechnicians] = useState<Array<{ id: number; full_name: string; username: string }>>([]);
  const [loadingInit, setLoadingInit] = useState(false);

  // Form Fields
  const [selectedAssetId, setSelectedAssetId] = useState<number | ''>('');
  const [assetSearch, setAssetSearch] = useState('');
  const [issueTitle, setIssueTitle] = useState('');
  const [issueDescription, setIssueDescription] = useState('');
  const [priority, setPriority] = useState<MaintenancePriority>('Medium');
  const [dueDate, setDueDate] = useState('');
  const [assignedTechnicianId, setAssignedTechnicianId] = useState<number | ''>('');

  const [isLoading, setIsLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const loadData = async () => {
      try {
        setLoadingInit(true);
        const [assetRes, maintRes] = await Promise.all([
          api.getAssets(),
          api.getMaintenanceRecords()
        ]);
        // Filter out Retired assets
        const activeAssets = assetRes.assets.filter((a) => a.status !== 'Retired');
        setAssets(activeAssets);
        setTechnicians(maintRes.technicians);

        if (preselectedAsset) {
          setSelectedAssetId(preselectedAsset.id);
        } else if (activeAssets.length > 0) {
          setSelectedAssetId(activeAssets[0].id);
        }

        // If technician, default assigned to current user
        if (user && user.role === 'Technician') {
          setAssignedTechnicianId(user.id);
        } else {
          setAssignedTechnicianId('');
        }
      } catch (err: any) {
        showToast(err.message || 'Failed to load assets', 'error');
      } finally {
        setLoadingInit(false);
      }
    };

    loadData();
    setIssueTitle('');
    setIssueDescription('');
    setPriority('Medium');
    setDueDate('');
    setFormError(null);
  }, [isOpen, preselectedAsset, user]);

  if (!isOpen) return null;

  const filteredAssets = assets.filter(
    (a) =>
      a.asset_code.toLowerCase().includes(assetSearch.toLowerCase()) ||
      a.equipment_name.toLowerCase().includes(assetSearch.toLowerCase()) ||
      a.laboratory_room.toLowerCase().includes(assetSearch.toLowerCase())
  );

  const selectedAsset = assets.find((a) => a.id === selectedAssetId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAssetId) {
      setFormError('Please select an affected laboratory asset.');
      return;
    }
    if (!issueTitle.trim() || !issueDescription.trim()) {
      setFormError('Issue title and detailed problem description are required.');
      return;
    }

    try {
      setIsLoading(true);
      setFormError(null);

      const res = await api.createMaintenanceRecord({
        assetId: Number(selectedAssetId),
        issueTitle: issueTitle.trim(),
        issueDescription: issueDescription.trim(),
        priority,
        dueDate,
        assignedTechnicianId: assignedTechnicianId ? Number(assignedTechnicianId) : null
      });

      showToast(res.message, 'success');
      onSuccess(res.record.id);
      onClose();
    } catch (err: any) {
      setFormError(err.message || 'Failed to submit maintenance report.');
      showToast(err.message || 'Failed to create report', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-100 text-amber-600 rounded-xl">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">Create Laboratory Maintenance Report</h3>
              <p className="text-xs text-slate-500">Record equipment fault, set priority, and schedule technical repair</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {formError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-rose-800 text-xs">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {/* Asset Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Select Affected Equipment Asset <span className="text-rose-500">*</span>
            </label>

            {assets.length > 5 && (
              <div className="relative mb-2">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={assetSearch}
                  onChange={(e) => setAssetSearch(e.target.value)}
                  placeholder="Filter asset list by name, code, or room..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}

            <select
              value={selectedAssetId}
              onChange={(e) => setSelectedAssetId(Number(e.target.value))}
              required
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white font-mono"
            >
              <option value="">-- Choose Hardware Asset --</option>
              {filteredAssets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.asset_code} — {a.equipment_name} ({a.laboratory_room} {a.workstation_number || ''}) [{a.status}]
                </option>
              ))}
            </select>

            {selectedAsset && (
              <div className="mt-2 p-2.5 rounded-lg bg-blue-50/60 border border-blue-100 text-xs text-blue-900 flex items-center justify-between">
                <span>
                  Location: <strong>{selectedAsset.laboratory_room}</strong> ({selectedAsset.workstation_number || 'General'})
                </span>
                <span className="text-[11px] text-blue-700">
                  Current Status: <strong>{selectedAsset.status}</strong> (Will transition to <em>Under Maintenance</em>)
                </span>
              </div>
            )}
          </div>

          {/* Issue Title */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Issue Summary / Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={issueTitle}
              onChange={(e) => setIssueTitle(e.target.value)}
              placeholder="e.g. CPU fan failure, memory parity fault, paper jam in tray 2"
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Priority */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Priority Level <span className="text-rose-500">*</span>
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as MaintenancePriority)}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
              >
                <option value="Low">Low — Routine check, minor cosmetic issue</option>
                <option value="Medium">Medium — Degraded performance, single user affected</option>
                <option value="High">High — Critical hardware failure, lab workstation inoperable</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Due Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                min={localDateString()}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
              />
            </div>

            {/* Assigned Technician */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Assigned Technician
              </label>
              <select
                value={assignedTechnicianId}
                onChange={(e) => setAssignedTechnicianId(e.target.value ? Number(e.target.value) : '')}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
              >
                <option value="">-- Unassigned (Open to Any Technician) --</option>
                {technicians.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name} (@{t.username})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Problem Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Detailed Problem Description <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={4}
              required
              value={issueDescription}
              onChange={(e) => setIssueDescription(e.target.value)}
              placeholder="Describe symptoms, error codes, circumstances of failure, or student reports in detail..."
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none"
            />
          </div>

          {/* Business rule explanation */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-500 text-[11px] leading-relaxed">
            <strong>System Administration Rule:</strong> Submitting this maintenance report will automatically transition the affected hardware status to <strong className="text-amber-700">Under Maintenance</strong> and log the action to the immutable audit trail.
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-xs flex items-center gap-2 disabled:opacity-50"
            >
              {isLoading && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
              <span>Submit Maintenance Report</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
