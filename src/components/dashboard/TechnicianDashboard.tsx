import React, { useEffect, useState } from 'react';
import {
  Wrench,
  CheckCircle2,
  AlertTriangle,
  Clock,
  PlusCircle,
  Play,
  ArrowRight,
  RefreshCw,
  FolderOpen,
  CalendarDays,
  LoaderCircle
} from 'lucide-react';
import { api } from '../../services/api';
import { StatusBadge } from '../common/StatusBadge';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import type { NavTab } from '../layout/Sidebar';
import { formatDate } from '../../utils/formatDate';

interface TechnicianDashboardProps {
  onNavigate: (tab: NavTab) => void;
  onOpenReportIssue: () => void;
  onSelectMaintenanceRecord: (recordId: number) => void;
}

export const TechnicianDashboard: React.FC<TechnicianDashboardProps> = ({
  onNavigate,
  onOpenReportIssue,
  onSelectMaintenanceRecord
}) => {
  const { showToast } = useToast();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [startingRecordId, setStartingRecordId] = useState<number | null>(null);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await api.getDashboardStats();
      setData(res);
    } catch (err: any) {
      showToast(err.message || 'Failed to fetch technician metrics', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const handleQuickStart = async (recordId: number) => {
    try {
      setStartingRecordId(recordId);
      await api.startMaintenance(recordId);
      showToast('Maintenance marked In Progress', 'success');
      await fetchStats();
    } catch (err: any) {
      showToast(err.message || 'Failed to start maintenance', 'error');
    } finally {
      setStartingRecordId(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="p-6 sm:p-8 space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-slate-200/80 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  const {
    overview = {},
    myAssignedTasks = [],
    attentionAssets = []
  } = data || {};
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const firstName = user?.fullName?.trim().split(/\s+/)[0] || 'Technician';
  const dateNow = new Date();
  const today = `${dateNow.getFullYear()}-${String(dateNow.getMonth() + 1).padStart(2, '0')}-${String(dateNow.getDate()).padStart(2, '0')}`;
  const overdueTaskCount = myAssignedTasks.filter((task: any) =>
    task.due_date && task.due_date.slice(0, 10) < today
  ).length;
  const metrics = [
    { label: 'My assigned tasks', value: overview.myAssignedMaintenance || 0, detail: overdueTaskCount ? `${overdueTaskCount} past due` : 'Ready for your attention', icon: Wrench, accent: '#2563eb', tint: 'bg-blue-50 text-blue-700', tab: 'maintenance' as NavTab },
    { label: 'Under maintenance', value: overview.assetsUnderMaintenance || 0, detail: 'Equipment currently in service', icon: Clock, accent: '#f59e0b', tint: 'bg-amber-50 text-amber-700', tab: 'assets' as NavTab },
    { label: 'Open lab issues', value: overview.openMaintenanceIssues || 0, detail: 'Active tickets to resolve', icon: AlertTriangle, accent: '#ef4444', tint: 'bg-rose-50 text-rose-700', tab: 'maintenance' as NavTab },
    { label: 'Completed repairs', value: overview.completedRepairs || 0, detail: 'Successfully restored', icon: CheckCircle2, accent: '#10b981', tint: 'bg-emerald-50 text-emerald-700', tab: 'maintenance' as NavTab }
  ];

  return (
    <div className="p-4 sm:p-7 lg:p-8 space-y-6 sm:space-y-7 max-w-[1600px] mx-auto">
      {/* Top Banner with Quick Action */}
      <section className="dashboard-hero rounded-[1.4rem] px-5 py-6 sm:px-7 sm:py-7 lg:px-8 text-white">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-cyan-300/10 border border-cyan-200/15 px-3 py-1 text-[10px] font-semibold tracking-wide text-cyan-100">
              <Wrench className="w-3.5 h-3.5" />
              TECHNICIAN WORKSPACE
            </div>
            <h2 className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight">{greeting}, {firstName}</h2>
            <p className="mt-2 text-sm text-blue-100/80">
              Your work queue, lab equipment status, and repair progress at a glance.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 text-xs font-medium text-slate-200/80">
              <CalendarDays className="w-4 h-4 text-blue-200" />
              {new Intl.DateTimeFormat(undefined, { month: 'short', day: '2-digit', year: 'numeric' }).format(new Date())}
              <span className="w-1 h-1 rounded-full bg-emerald-300 ml-1" />
              <span>Work queue</span>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              onClick={fetchStats}
              disabled={loading}
              className="p-2.5 text-white/90 hover:text-white bg-white/10 hover:bg-white/15 border border-white/10 rounded-xl"
              title="Refresh queue"
              aria-label="Refresh technician queue"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={onOpenReportIssue}
              className="flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-900 bg-white hover:bg-blue-50 rounded-xl shadow-sm"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Report an issue</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4 Focused Technician Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <button
              key={metric.label}
              type="button"
              onClick={() => onNavigate(metric.tab)}
              className="dashboard-kpi min-h-[132px] p-5 flex items-center justify-between gap-4 text-left"
              style={{ '--kpi-accent': metric.accent } as React.CSSProperties}
              aria-label={`${metric.label}: ${metric.value}. Open ${metric.tab}.`}
            >
              <span className="min-w-0">
                <span className="block text-[11px] font-bold text-slate-500 uppercase tracking-[0.12em]">{metric.label}</span>
                <span className="block mt-2 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">{metric.value}</span>
                <span className="block mt-1 text-xs text-slate-500">{metric.detail}</span>
              </span>
              <span className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${metric.tint}`}>
                <Icon className="w-5 h-5" />
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Section: My Assigned Tasks Table */}
      <div className="dashboard-card overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-sm sm:text-base">My Assigned Maintenance Tasks</h3>
            <p className="text-xs text-slate-500">Service requests assigned to your account</p>
          </div>
          <button
            onClick={() => onNavigate('maintenance')}
            className="text-xs font-semibold text-blue-700 hover:text-blue-800 hover:bg-blue-50 flex items-center gap-1 px-2.5 py-2 rounded-lg"
          >
            <span>All Maintenance</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {myAssignedTasks.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <FolderOpen className="w-6 h-6" />
            </div>
            <div className="text-sm font-semibold text-slate-700">No Pending Tasks Assigned</div>
            <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
              You are currently caught up with your assigned repairs. You can take on unassigned tickets or report new equipment issues.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {myAssignedTasks.map((t: any) => (
              <article
                key={t.id}
                className="p-5 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                      {t.record_number}
                    </span>
                    <StatusBadge status={t.priority} size="sm" />
                    <StatusBadge status={t.maintenance_status} size="sm" />
                    {t.due_date && t.maintenance_status !== 'Completed' && t.maintenance_status !== 'Cancelled' && t.due_date.slice(0, 10) < today && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-1 rounded-full">
                        <AlertTriangle className="w-3 h-3" />
                        Overdue
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 mt-2">{t.issue_title}</h4>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2">{t.issue_description}</p>
                  <div className="text-[11px] text-slate-400 mt-2 flex flex-wrap items-center gap-3">
                    <span>Asset: <strong className="text-slate-700">{t.asset_code}</strong> ({t.equipment_name})</span>
                    <span>•</span>
                    <span>Location: <strong className="text-slate-700">{t.laboratory_room}</strong></span>
                    <span>•</span>
                    <span>Reported: {formatDate(t.reported_at)}</span>
                    {t.due_date && <span>Due: <strong className="text-slate-700">{formatDate(t.due_date)}</strong></span>}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                  {t.maintenance_status === 'Reported' && (
                    <button
                      onClick={() => handleQuickStart(t.id)}
                      disabled={startingRecordId !== null}
                      className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-sm"
                    >
                      {startingRecordId === t.id ? <LoaderCircle className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{startingRecordId === t.id ? 'Starting...' : 'Start work'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectMaintenanceRecord(t.id)}
                    className="text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl"
                  >
                    View details
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Secondary Section: Assets Requiring Attention */}
      <div className="dashboard-card overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-sm sm:text-base">Assets Requiring Attention</h3>
            <p className="text-xs text-slate-500">Hardware currently marked Under Maintenance or Out of Service</p>
          </div>
          <button
            onClick={() => onNavigate('assets')}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1"
          >
            <span>All Assets</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="divide-y divide-slate-100 overflow-x-auto">
          {attentionAssets.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">All laboratory assets are currently Operational!</div>
          ) : (
            attentionAssets.map((a: any) => (
              <div key={a.id} className="p-4 hover:bg-slate-50/80 transition-colors flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-900">{a.asset_code}</span>
                    <span className="text-xs text-slate-400">•</span>
                    <span className="text-xs font-medium text-slate-700">{a.equipment_name}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {a.laboratory_room} {a.workstation_number ? `(${a.workstation_number})` : ''} • Category: {a.category} • {a.open_issues} active issues
                  </div>
                </div>
                <div className="shrink-0">
                  <StatusBadge status={a.status} size="sm" />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
