import React, { useEffect, useState } from 'react';
import {
  X,
  Monitor,
  Wrench,
  Clock,
  Calendar,
  MapPin,
  Cpu,
  Hash,
  AlertTriangle,
  PlusCircle,
  CheckCircle2,
  ChevronRight
} from 'lucide-react';
import type { Asset, MaintenanceRecord } from '../../types';
import { api } from '../../services/api';
import { StatusBadge } from '../common/StatusBadge';
import { useToast } from '../../context/ToastContext';

interface AssetDetailModalProps {
  assetId: number | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenReportIssue?: (asset: Asset) => void;
}

export const AssetDetailModal: React.FC<AssetDetailModalProps> = ({
  assetId,
  isOpen,
  onClose,
  onOpenReportIssue
}) => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<'overview' | 'history'>('overview');
  const [loading, setLoading] = useState(true);
  const [asset, setAsset] = useState<Asset | null>(null);
  const [records, setRecords] = useState<MaintenanceRecord[]>([]);

  useEffect(() => {
    if (!assetId || !isOpen) return;

    const fetchDetails = async () => {
      try {
        setLoading(true);
        const [assetRes, recordsRes] = await Promise.all([
          api.getAsset(assetId),
          api.getAssetMaintenance(assetId)
        ]);
        setAsset(assetRes.asset);
        setRecords(recordsRes.records);
      } catch (err: any) {
        showToast(err.message || 'Failed to load asset details', 'error');
      } finally {
        setLoading(false);
      }
    };

    fetchDetails();
    setActiveTab('overview');
  }, [assetId, isOpen]);

  if (!isOpen || !assetId) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header with Large Status Badge */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between bg-slate-50/80">
          <div className="flex items-start gap-3.5">
            <div className="p-3 bg-blue-100 text-blue-600 rounded-2xl shrink-0 mt-0.5">
              <Monitor className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                  {asset?.asset_code}
                </span>
                <StatusBadge status={asset?.status || 'Operational'} />
                {asset?.active_issues_count ? (
                  <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                    {asset.active_issues_count} active ticket(s)
                  </span>
                ) : null}
              </div>
              <h3 className="text-xl font-bold text-slate-900 mt-1">{asset?.equipment_name}</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {asset?.category} • Location: {asset?.laboratory_room} {asset?.workstation_number ? `(${asset.workstation_number})` : ''}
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
              onClick={() => setActiveTab('overview')}
              className={`py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${
                activeTab === 'overview'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
            >
              Hardware Overview
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all flex items-center gap-1.5 ${
                activeTab === 'history'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
            >
              <span>Maintenance History</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-100 text-slate-600 font-semibold">
                {records.length}
              </span>
            </button>
          </div>

          {onOpenReportIssue && asset && asset.status !== 'Retired' && (
            <button
              onClick={() => {
                onOpenReportIssue(asset);
                onClose();
              }}
              className="my-1.5 flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-2xs"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Report Issue</span>
            </button>
          )}
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-24 bg-slate-100 rounded-xl" />
              <div className="h-40 bg-slate-100 rounded-xl" />
            </div>
          ) : activeTab === 'overview' ? (
            <div className="space-y-6">
              {/* Key Metrics Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50">
                  <div className="text-[11px] font-semibold uppercase text-slate-400">Total Services</div>
                  <div className="text-xl font-bold text-slate-900 mt-1">{asset?.maintenance_count || 0}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Recorded tickets</div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50">
                  <div className="text-[11px] font-semibold uppercase text-slate-400">Last Maintenance</div>
                  <div className="text-sm font-bold text-slate-900 mt-1 truncate">
                    {asset?.last_maintenance_date ? asset.last_maintenance_date.slice(0, 10) : 'None Recorded'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Most recent service</div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50">
                  <div className="text-[11px] font-semibold uppercase text-slate-400">Acquisition Date</div>
                  <div className="text-sm font-bold text-slate-900 mt-1">
                    {asset?.acquisition_date || 'Unspecified'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Procurement date</div>
                </div>
              </div>

              {/* Hardware Information Table */}
              <div className="rounded-xl border border-slate-200 overflow-hidden text-xs">
                <div className="bg-slate-50 px-4 py-2.5 font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  Technical Specifications & Identity
                </div>
                <div className="divide-y divide-slate-100">
                  <div className="grid grid-cols-3 p-3.5">
                    <span className="font-semibold text-slate-500">Brand / Manufacturer</span>
                    <span className="col-span-2 text-slate-900 font-medium">{asset?.brand || 'N/A'}</span>
                  </div>
                  <div className="grid grid-cols-3 p-3.5">
                    <span className="font-semibold text-slate-500">Model Name / Number</span>
                    <span className="col-span-2 text-slate-900 font-medium">{asset?.model || 'N/A'}</span>
                  </div>
                  <div className="grid grid-cols-3 p-3.5">
                    <span className="font-semibold text-slate-500">Serial Number</span>
                    <span className="col-span-2 font-mono text-slate-900 font-semibold">{asset?.serial_number || 'None'}</span>
                  </div>
                  <div className="grid grid-cols-3 p-3.5">
                    <span className="font-semibold text-slate-500">Laboratory Room</span>
                    <span className="col-span-2 text-slate-900 font-medium">{asset?.laboratory_room}</span>
                  </div>
                  <div className="grid grid-cols-3 p-3.5">
                    <span className="font-semibold text-slate-500">Workstation Tag</span>
                    <span className="col-span-2 text-slate-900 font-medium">{asset?.workstation_number || 'General Lab'}</span>
                  </div>
                  <div className="grid grid-cols-3 p-3.5">
                    <span className="font-semibold text-slate-500">Specifications</span>
                    <span className="col-span-2 text-slate-700 leading-relaxed font-mono text-[11px]">
                      {asset?.specifications || 'No hardware specifications logged.'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 p-3.5">
                    <span className="font-semibold text-slate-500">Registered By</span>
                    <span className="col-span-2 text-slate-900">{asset?.created_by_name || 'System Administrator'} on {asset?.created_at?.slice(0, 10)}</span>
                  </div>
                  <div className="grid grid-cols-3 p-3.5">
                    <span className="font-semibold text-slate-500">Last Updated</span>
                    <span className="col-span-2 text-slate-900">{asset?.updated_at?.slice(0, 10) || 'N/A'}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Maintenance History Tab */
            <div className="space-y-4">
              {records.length === 0 ? (
                <div className="p-12 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                    <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                  </div>
                  <h4 className="text-sm font-semibold text-slate-800">Clean Maintenance Record</h4>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
                    No repairs or failure reports have ever been recorded for this equipment.
                  </p>
                </div>
              ) : (
                <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                  {records.map((rec) => (
                    <div key={rec.id} className="relative group">
                      <div className="absolute -left-6 top-1.5 w-4 h-4 rounded-full bg-white border-2 border-blue-600 flex items-center justify-center" />
                      <div className="bg-slate-50/80 hover:bg-slate-100/80 p-4 rounded-xl border border-slate-200 transition-colors">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-blue-700">{rec.record_number}</span>
                            <StatusBadge status={rec.priority} size="sm" />
                            <StatusBadge status={rec.maintenance_status} size="sm" />
                          </div>
                          <span className="text-[11px] text-slate-400">
                            Reported {rec.reported_at?.slice(0, 16)}
                          </span>
                        </div>

                        <h4 className="text-sm font-bold text-slate-900 mt-2">{rec.issue_title}</h4>
                        <p className="text-xs text-slate-600 mt-1">{rec.issue_description}</p>

                        {rec.diagnosis && (
                          <div className="mt-2 text-xs bg-white p-2.5 rounded-lg border border-slate-200">
                            <strong className="text-slate-700">Diagnosis:</strong> {rec.diagnosis}
                          </div>
                        )}

                        {rec.actions_taken && (
                          <div className="mt-1 text-xs bg-emerald-50 text-emerald-900 p-2.5 rounded-lg border border-emerald-200">
                            <strong>Actions Taken:</strong> {rec.actions_taken}
                          </div>
                        )}

                        {rec.resolution_notes && (
                          <div className="mt-1 text-xs bg-white p-2.5 rounded-lg border border-slate-200">
                            <strong className="text-slate-700">Resolution Notes:</strong> {rec.resolution_notes}
                          </div>
                        )}

                        <div className="mt-3 text-[11px] text-slate-500 flex flex-wrap gap-3 pt-2 border-t border-slate-200/60">
                          <span>Reporter: <strong>{rec.reporter_name || 'Staff'}</strong></span>
                          <span>•</span>
                          <span>Technician: <strong>{rec.technician_name || 'Unassigned'}</strong></span>
                          {rec.completed_at && (
                            <>
                              <span>•</span>
                              <span className="text-emerald-600 font-semibold">Completed: {rec.completed_at.slice(0, 16)}</span>
                            </>
                          )}
                        </div>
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
            Close Details
          </button>
        </div>
      </div>
    </div>
  );
};
