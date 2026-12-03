import React, { useEffect, useState } from 'react';
import {
  X,
  Wrench,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Play,
  Save,
  Check,
  Ban,
  User,
  Monitor,
  ShieldCheck,
  Calendar,
  AlertCircle
} from 'lucide-react';
import type { MaintenanceRecord, AuditLog } from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../common/StatusBadge';
import { ConfirmDialog } from '../common/ConfirmDialog';

interface MaintenanceDetailModalProps {
  recordId: number | null;
  isOpen: boolean;
  onClose: () => void;
  onRefresh: () => void;
}

export const MaintenanceDetailModal: React.FC<MaintenanceDetailModalProps> = ({
  recordId,
  isOpen,
  onClose,
  onRefresh
}) => {
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<MaintenanceRecord | null>(null);
  const [timeline, setTimeline] = useState<AuditLog[]>([]);
  const [technicians, setTechnicians] = useState<Array<{ id: number; full_name: string; username: string }>>([]);

  // Active sub-actions / forms
  const [activeTab, setActiveTab] = useState<'details' | 'timeline'>('details');
  const [diagnosis, setDiagnosis] = useState('');
  const [actionsTaken, setActionsTaken] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [assignedTechId, setAssignedTechId] = useState<number | ''>('');

  const [isUpdating, setIsUpdating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Cancellation modal state
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  // Complete repair dialog
  const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(false);

  const fetchRecordDetails = async () => {
    if (!recordId) return;
    try {
      setLoading(true);
      const [detailRes, maintListRes] = await Promise.all([
        api.getMaintenanceRecord(recordId),
        api.getMaintenanceRecords()
      ]);
      setRecord(detailRes.record);
      setTimeline(detailRes.timeline);
      setTechnicians(maintListRes.technicians);

      setDiagnosis(detailRes.record.diagnosis || '');
      setActionsTaken(detailRes.record.actions_taken || '');
      setResolutionNotes(detailRes.record.resolution_notes || '');
      setAssignedTechId(detailRes.record.assigned_technician_id || '');
    } catch (err: any) {
      showToast(err.message || 'Failed to load maintenance record', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && recordId) {
      fetchRecordDetails();
      setActiveTab('details');
      setActionError(null);
    }
  }, [isOpen, recordId]);

  if (!isOpen || !recordId) return null;

  // Lifecycle Action 1: Start Maintenance
  const handleStartMaintenance = async () => {
    try {
      setIsUpdating(true);
      setActionError(null);
      await api.startMaintenance(recordId, { diagnosis, notes: resolutionNotes });
      showToast('Maintenance started and status updated to In Progress.', 'success');
      fetchRecordDetails();
      onRefresh();
    } catch (err: any) {
      setActionError(err.message || 'Failed to start maintenance.');
    } finally {
      setIsUpdating(false);
    }
  };

  // Lifecycle Action 2: Save Progress
  const handleSaveProgress = async () => {
    try {
      setIsUpdating(true);
      setActionError(null);
      await api.saveMaintenanceProgress(recordId, {
        diagnosis,
        actionsTaken,
        resolutionNotes
      });
      showToast('Diagnostic details and work progress saved.', 'success');
      fetchRecordDetails();
      onRefresh();
    } catch (err: any) {
      setActionError(err.message || 'Failed to save progress.');
    } finally {
      setIsUpdating(false);
    }
  };

  // Lifecycle Action 3: Complete Repair
  const handleCompleteRepair = async () => {
    if (!diagnosis.trim() || !actionsTaken.trim() || !resolutionNotes.trim()) {
      setActionError('Diagnosis, actions taken, and resolution notes are required before marking repair as Completed.');
      return;
    }

    try {
      setIsUpdating(true);
      setActionError(null);
      const res = await api.completeMaintenance(recordId, {
        diagnosis,
        actionsTaken,
        resolutionNotes
      });
      showToast(res.message, 'success');
      setIsCompleteModalOpen(false);
      fetchRecordDetails();
      onRefresh();
    } catch (err: any) {
      setActionError(err.message || 'Failed to complete repair.');
    } finally {
      setIsUpdating(false);
    }
  };

  // Lifecycle Action 4: Cancel Record (Admin only)
  const handleCancelRecord = async () => {
    if (!cancelReason.trim()) {
      showToast('A cancellation reason is required.', 'error');
      return;
    }

    try {
      setIsUpdating(true);
      await api.cancelMaintenance(recordId, cancelReason.trim());
      showToast('Maintenance record cancelled.', 'success');
      setIsCancelModalOpen(false);
      setCancelReason('');
      fetchRecordDetails();
      onRefresh();
    } catch (err: any) {
      showToast(err.message || 'Failed to cancel record.', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  // Reassign technician
  const handleReassign = async (newTechId: number | null) => {
    try {
      setIsUpdating(true);
      await api.assignTechnician(recordId, newTechId);
      showToast('Technician assignment updated.', 'success');
      fetchRecordDetails();
      onRefresh();
    } catch (err: any) {
      showToast(err.message || 'Failed to assign technician.', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  const isClosed = record?.maintenance_status === 'Completed' || record?.maintenance_status === 'Cancelled';
  const today = new Date();
  const todayString = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const isOverdue = Boolean(
    record?.due_date &&
    record.maintenance_status !== 'Completed' &&
    record.maintenance_status !== 'Cancelled' &&
    record.due_date.slice(0, 10) < todayString
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between bg-slate-50/80">
          <div className="flex items-start gap-3.5">
            <div className="p-3 bg-amber-100 text-amber-600 rounded-2xl shrink-0 mt-0.5">
              <Wrench className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                  {record?.record_number}
                </span>
                <StatusBadge status={record?.priority || 'Medium'} />
                <StatusBadge status={record?.maintenance_status || 'Reported'} />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mt-1">{record?.issue_title}</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Asset: <strong className="text-slate-800">{record?.asset_code}</strong> ({record?.equipment_name}) • Location: {record?.laboratory_room}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Controls */}
        <div className="px-6 border-b border-slate-200 flex items-center justify-between bg-white">
          <div className="flex gap-6">
            <button
              onClick={() => setActiveTab('details')}
              className={`py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${
                activeTab === 'details'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
            >
              Ticket Details & Work Notes
            </button>
            <button
              onClick={() => setActiveTab('timeline')}
              className={`py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all flex items-center gap-1.5 ${
                activeTab === 'timeline'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
            >
              <span>Activity Timeline</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-100 text-slate-600 font-semibold">
                {timeline.length}
              </span>
            </button>
          </div>

          {/* Cancellation button for Admin */}
          {isAdmin && !isClosed && (
            <button
              onClick={() => setIsCancelModalOpen(true)}
              className="my-1.5 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-xl transition-colors flex items-center gap-1.5"
            >
              <Ban className="w-3.5 h-3.5" />
              <span>Cancel Ticket</span>
            </button>
          )}
        </div>

        {/* Main Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {actionError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-rose-800 text-xs">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{actionError}</span>
            </div>
          )}

          {loading ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-20 bg-slate-100 rounded-xl" />
              <div className="h-40 bg-slate-100 rounded-xl" />
            </div>
          ) : activeTab === 'details' ? (
            <>
              {/* Status Stepper Progression */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="flex items-center justify-between max-w-md mx-auto">
                  {/* Step 1: Reported */}
                  <div className="flex flex-col items-center">
                    <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                      ✓
                    </div>
                    <span className="text-[11px] font-semibold text-slate-800 mt-1">Reported</span>
                    <span className="text-[10px] text-slate-400">{record?.reported_at?.slice(0, 10)}</span>
                  </div>

                  <div className={`h-1 flex-1 mx-2 rounded ${record?.started_at ? 'bg-blue-600' : 'bg-slate-200'}`} />

                  {/* Step 2: In Progress */}
                  <div className="flex flex-col items-center">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shadow-xs ${
                      record?.maintenance_status === 'In Progress'
                        ? 'bg-amber-500 text-white animate-pulse'
                        : record?.completed_at
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-200 text-slate-500'
                    }`}>
                      {record?.started_at ? '✓' : '2'}
                    </div>
                    <span className="text-[11px] font-semibold text-slate-800 mt-1">In Progress</span>
                    <span className="text-[10px] text-slate-400">
                      {record?.started_at ? record.started_at.slice(0, 10) : 'Pending'}
                    </span>
                  </div>

                  <div className={`h-1 flex-1 mx-2 rounded ${record?.completed_at ? 'bg-emerald-600' : 'bg-slate-200'}`} />

                  {/* Step 3: Completed */}
                  <div className="flex flex-col items-center">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shadow-xs ${
                      record?.maintenance_status === 'Completed'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-500'
                    }`}>
                      {record?.completed_at ? '✓' : '3'}
                    </div>
                    <span className="text-[11px] font-semibold text-slate-800 mt-1">Completed</span>
                    <span className="text-[10px] text-slate-400">
                      {record?.completed_at ? record.completed_at.slice(0, 10) : 'Pending'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Problem Description & Assignment Card */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2 p-4 rounded-xl border border-slate-200 space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Problem Description</span>
                  <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                    {record?.issue_description}
                  </p>
                  <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-slate-400" />
                    <span>Reported by: <strong>{record?.reporter_name}</strong> (@{record?.reporter_username})</span>
                  </div>
                  <div className={`text-[11px] font-semibold ${isOverdue ? 'text-rose-700' : 'text-slate-500'}`}>
                    Due date: {record?.due_date?.slice(0, 10) || 'Not set'}
                    {isOverdue && ' — OVERDUE'}
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Assignment</span>
                  <div>
                    <label className="text-[11px] text-slate-600 block mb-1">Assigned Technician</label>
                    {isAdmin && !isClosed ? (
                      <select
                        value={assignedTechId}
                        onChange={(e) => {
                          const val = e.target.value ? Number(e.target.value) : null;
                          setAssignedTechId(val || '');
                          handleReassign(val);
                        }}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">-- Unassigned --</option>
                        {technicians.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.full_name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="text-xs font-semibold text-slate-900">
                        {record?.technician_name || 'Unassigned'}
                      </div>
                    )}
                  </div>

                  {!isAdmin && !record?.assigned_technician_id && !isClosed && (
                    <button
                      onClick={() => handleReassign(user!.id)}
                      className="w-full py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors border border-blue-200"
                    >
                      Assign to Myself
                    </button>
                  )}

                  <div className="pt-2 border-t border-slate-200 text-[11px] text-slate-500 space-y-1">
                    <div>Hardware: <strong className="text-slate-700">{record?.asset_code}</strong></div>
                    <div>Room: <strong className="text-slate-700">{record?.laboratory_room}</strong></div>
                  </div>
                </div>
              </div>

              {/* Work Notes / Diagnosis / Resolution Section */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Technician Diagnosis & Service Log
                  </h4>
                  {!isClosed && (
                    <span className="text-[11px] text-slate-400">
                      Fill diagnosis and actions before completing repair
                    </span>
                  )}
                </div>

                {/* Diagnosis */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Equipment Diagnosis / Root Cause <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={2}
                    disabled={isClosed}
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    placeholder="Describe findings, test diagnostic results, component failures..."
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600 resize-none"
                  />
                </div>

                {/* Actions Taken */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Actions Taken / Repairs Conducted <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={2}
                    disabled={isClosed}
                    value={actionsTaken}
                    onChange={(e) => setActionsTaken(e.target.value)}
                    placeholder="List specific steps performed, replaced parts (RAM, cable, PSU), cleaning, or OS reinstallation..."
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600 resize-none"
                  />
                </div>

                {/* Resolution Notes */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Resolution Notes & Operational Verification <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={2}
                    disabled={isClosed}
                    value={resolutionNotes}
                    onChange={(e) => setResolutionNotes(e.target.value)}
                    placeholder="Document post-repair burn-in tests, benchmarks, or recommendations for faculty..."
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600 resize-none"
                  />
                </div>

                {/* Action Buttons */}
                {!isClosed && (
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <div className="text-xs text-slate-500">
                      Current Ticket Status: <strong>{record?.maintenance_status}</strong>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      {record?.maintenance_status === 'Reported' && (
                        <button
                          type="button"
                          onClick={handleStartMaintenance}
                          disabled={isUpdating}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-xs flex items-center gap-1.5"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Start Maintenance</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleSaveProgress}
                        disabled={isUpdating}
                        className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors shadow-2xs flex items-center gap-1.5"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save Progress</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsCompleteModalOpen(true)}
                        disabled={isUpdating}
                        className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors shadow-xs flex items-center gap-1.5"
                      >
                        <Check className="w-4 h-4" />
                        <span>Complete Repair</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Activity Timeline Tab */
            <div className="space-y-4">
              {timeline.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">No activity recorded for this ticket.</div>
              ) : (
                <div className="relative pl-6 space-y-5 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                  {timeline.map((item) => (
                    <div key={item.id} className="relative group">
                      <div className="absolute -left-6 top-1 w-4 h-4 rounded-full bg-white border-2 border-blue-600" />
                      <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">{item.action.replace(/_/g, ' ')}</span>
                          <span className="text-[10px] text-slate-400">{item.created_at?.slice(0, 19)}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1">
                          Actor: <strong>{item.actor_name || 'System'}</strong> ({item.actor_role || 'Auto'})
                        </div>
                        {item.new_values && (
                          <pre className="mt-2 text-[10px] font-mono bg-white p-2 rounded border border-slate-200 overflow-x-auto text-slate-700">
                            {item.new_values}
                          </pre>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-xl transition-colors"
          >
            Back to Records
          </button>
        </div>
      </div>

      {/* Complete Repair Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isCompleteModalOpen}
        title="Complete Maintenance and Restore Asset?"
        message="Completing this ticket requires verified actions taken and resolution notes. If no other active maintenance tickets exist for this asset, its condition will automatically return to Operational."
        confirmLabel="Confirm Repair Completion"
        variant="primary"
        isLoading={isUpdating}
        onConfirm={handleCompleteRepair}
        onCancel={() => setIsCompleteModalOpen(false)}
      />

      {/* Cancellation Dialog for Administrator */}
      {isCancelModalOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-100 text-rose-600 shrink-0">
                <Ban className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-900">Cancel Maintenance Record</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Provide an administrative audit reason (e.g. invalid report, duplicate ticket, user error).
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Cancellation Reason <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Enter formal justification for audit record..."
                className="w-full p-2.5 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-rose-500 focus:outline-none resize-none"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
              >
                Abort
              </button>
              <button
                type="button"
                onClick={handleCancelRecord}
                disabled={isUpdating || !cancelReason.trim()}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl disabled:opacity-50"
              >
                Cancel Ticket
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
