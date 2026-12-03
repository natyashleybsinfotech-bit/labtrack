import React, { useEffect, useState } from 'react';
import {
  Monitor,
  CheckCircle2,
  Wrench,
  AlertTriangle,
  PlusCircle,
  Users,
  DatabaseBackup,
  ArrowUpRight,
  RefreshCw,
  ShieldCheck,
  ChevronRight,
  CalendarDays,
  LoaderCircle
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend
} from 'recharts';
import { api } from '../../services/api';
import { StatusBadge } from '../common/StatusBadge';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import type { NavTab } from '../layout/Sidebar';
import { formatDate } from '../../utils/formatDate';

interface AdminDashboardProps {
  onNavigate: (tab: NavTab) => void;
  onOpenAddAsset: () => void;
  onOpenAddUser: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onNavigate,
  onOpenAddAsset,
  onOpenAddUser
}) => {
  const { showToast } = useToast();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [backupLoading, setBackupLoading] = useState(false);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await api.getDashboardStats();
      setData(res);
    } catch (err: any) {
      showToast(err.message || 'Failed to fetch dashboard statistics', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const handleQuickBackup = async () => {
    try {
      setBackupLoading(true);
      const res = await api.createBackup();
      showToast(res.message, 'success');
      fetchStats();
    } catch (err: any) {
      showToast(err.message || 'Backup failed', 'error');
    } finally {
      setBackupLoading(false);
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
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 bg-slate-200/80 rounded-2xl" />
          <div className="h-80 bg-slate-200/80 rounded-2xl" />
        </div>
      </div>
    );
  }

  const {
    overview = {},
    statusDistribution = [],
    maintenanceTrends = [],
    recentMaintenance = [],
    recentAudit = [],
    roomSummaries = []
  } = data || {};
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const firstName = user?.fullName?.trim().split(/\s+/)[0] || 'Administrator';
  const metricCards = [
    { label: 'Total assets', value: overview.totalAssets || 0, detail: 'Registered across all labs', icon: Monitor, accent: '#2563eb', tint: 'bg-blue-50 text-blue-700', tab: 'assets' as NavTab },
    { label: 'Operational', value: overview.operationalAssets || 0, detail: `${overview.totalAssets ? Math.round(((overview.operationalAssets || 0) / overview.totalAssets) * 100) : 0}% fleet readiness`, icon: CheckCircle2, accent: '#10b981', tint: 'bg-emerald-50 text-emerald-700', tab: 'assets' as NavTab },
    { label: 'Under maintenance', value: overview.underMaintenance || 0, detail: `${overview.openTickets || 0} open repair ticket(s)`, icon: Wrench, accent: '#f59e0b', tint: 'bg-amber-50 text-amber-700', tab: 'maintenance' as NavTab },
    { label: 'Out of service', value: overview.outOfService || 0, detail: `${overview.retired || 0} retired assets`, icon: AlertTriangle, accent: '#ef4444', tint: 'bg-rose-50 text-rose-700', tab: 'assets' as NavTab }
  ];

  return (
    <div className="p-4 sm:p-7 lg:p-8 space-y-6 sm:space-y-7 max-w-[1600px] mx-auto">
      {/* Top Banner / Quick Action Bar */}
      <section className="dashboard-hero rounded-[1.4rem] px-5 py-6 sm:px-7 sm:py-7 lg:px-8 text-white">
        <div className="relative z-10 flex flex-col xl:flex-row xl:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/10 px-3 py-1 text-[10px] font-semibold tracking-wide text-blue-100">
              <ShieldCheck className="w-3.5 h-3.5" />
              ADMINISTRATOR WORKSPACE
            </div>
            <h2 className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight">{greeting}, {firstName}</h2>
            <p className="mt-2 text-sm text-blue-100/80">
              Here&apos;s your live overview of laboratory equipment and maintenance activity.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 text-xs font-medium text-slate-200/80">
              <CalendarDays className="w-4 h-4 text-blue-200" />
              {new Intl.DateTimeFormat(undefined, { month: 'short', day: '2-digit', year: 'numeric' }).format(new Date())}
              <span className="w-1 h-1 rounded-full bg-emerald-300 ml-1" />
              <span>System overview</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={fetchStats}
              disabled={loading}
              className="p-2.5 text-white/90 hover:text-white bg-white/10 hover:bg-white/15 border border-white/10 rounded-xl"
              title="Refresh statistics"
              aria-label="Refresh dashboard statistics"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={onOpenAddAsset}
              className="flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-900 bg-white hover:bg-blue-50 rounded-xl shadow-sm"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Add Asset</span>
            </button>
            <button
              onClick={onOpenAddUser}
              className="flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-white/10 hover:bg-white/15 border border-white/10 rounded-xl"
            >
              <Users className="w-4 h-4" />
              <span>New Technician</span>
            </button>
            <button
              onClick={handleQuickBackup}
              disabled={backupLoading}
              className="flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-500/80 hover:bg-blue-400 border border-blue-300/20 rounded-xl"
            >
              {backupLoading ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <DatabaseBackup className="w-4 h-4" />}
              <span>{backupLoading ? 'Creating backup...' : 'Create backup'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4 Primary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {metricCards.map((metric) => {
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

      <div className="dashboard-card overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <h3 className="font-bold text-slate-900 text-sm sm:text-base">Laboratory Room Summary</h3>
          <p className="text-xs text-slate-500">Asset counts and condition by laboratory</p>
        </div>
        {roomSummaries.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">No laboratory assets recorded.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold">
                  <th className="px-5 py-3">Laboratory</th>
                  <th className="px-5 py-3">Total Assets</th>
                  <th className="px-5 py-3">Operational</th>
                  <th className="px-5 py-3">Under Maintenance</th>
                  <th className="px-5 py-3">Out of Service</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {roomSummaries.map((room: any) => (
                  <tr key={room.laboratory_room}>
                    <td className="px-5 py-3 font-semibold text-slate-900">{room.laboratory_room}</td>
                    <td className="px-5 py-3 font-mono tabular-nums">{room.total_assets}</td>
                    <td className="px-5 py-3 font-mono tabular-nums text-emerald-700">{room.operational}</td>
                    <td className="px-5 py-3 font-mono tabular-nums text-amber-700">{room.under_maintenance}</td>
                    <td className="px-5 py-3 font-mono tabular-nums text-rose-700">{room.out_of_service}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Analytics Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Asset Status Distribution Donut Chart */}
        <div className="dashboard-card p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">Asset Status Distribution</h3>
              <p className="text-xs text-slate-500">Breakdown of inventory condition</p>
            </div>
            <button
              onClick={() => onNavigate('assets')}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 hover:bg-blue-50 flex items-center gap-1 px-2.5 py-2 rounded-lg"
            >
              <span>Inventory</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-64 w-full flex items-center justify-center">
            {statusDistribution.every((s: any) => s.value === 0) ? (
              <div className="text-xs text-slate-400">No assets recorded in database</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusDistribution}
                    innerRadius={60}
                    outerRadius={95}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {statusDistribution.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      borderRadius: '12px',
                      border: 'none',
                      color: '#FFF',
                      fontSize: '12px'
                    }}
                  />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Maintenance Activity Monthly Trends Chart */}
        <div className="dashboard-card p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">Maintenance Activity Trends</h3>
              <p className="text-xs text-slate-500">Reported issues vs completed repairs</p>
            </div>
            <button
              onClick={() => onNavigate('maintenance')}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 hover:bg-blue-50 flex items-center gap-1 px-2.5 py-2 rounded-lg"
            >
              <span>Records</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-64 w-full flex items-center justify-center">
            {maintenanceTrends.length === 0 ? (
              <div className="text-xs text-slate-400">No maintenance trends recorded</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={maintenanceTrends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      borderRadius: '12px',
                      border: 'none',
                      color: '#FFF',
                      fontSize: '12px'
                    }}
                  />
                  <Legend iconType="circle" />
                  <Bar dataKey="total" name="Total Issues" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="completed" name="Completed" fill="#16A34A" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="open" name="Unresolved" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Grid: Recent Maintenance & Recent Audit Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Maintenance Records Compact Table */}
        <div className="dashboard-card overflow-hidden flex flex-col">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">Recent Maintenance Records</h3>
              <p className="text-xs text-slate-500">Latest technical service requests</p>
            </div>
            <button
              onClick={() => onNavigate('maintenance')}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 hover:bg-blue-50 flex items-center gap-1 px-2.5 py-2 rounded-lg"
            >
              <span>View All</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 overflow-x-auto">
            {recentMaintenance.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">No maintenance records yet.</div>
            ) : (
              recentMaintenance.map((m: any) => (
                <div key={m.id} className="p-4 hover:bg-slate-50/80 transition-colors flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-blue-600">{m.record_number}</span>
                      <StatusBadge status={m.priority} size="sm" />
                    </div>
                    <div className="text-xs font-semibold text-slate-900 mt-1 truncate max-w-xs">{m.issue_title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {m.asset_code} • {m.laboratory_room} • {m.technician_name ? `Assigned to ${m.technician_name}` : 'Unassigned'}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <StatusBadge status={m.maintenance_status} size="sm" />
                    <div className="text-[10px] text-slate-400 mt-1">{formatDate(m.reported_at)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Administrative Activity (Audit Preview) */}
        <div className="dashboard-card overflow-hidden flex flex-col">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">System Audit Trail Preview</h3>
              <p className="text-xs text-slate-500">Security and configuration operations</p>
            </div>
            <button
              onClick={() => onNavigate('audit')}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 hover:bg-blue-50 flex items-center gap-1 px-2.5 py-2 rounded-lg"
            >
              <span>Full Audit</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {recentAudit.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">No audit activity logged.</div>
            ) : (
              recentAudit.map((log: any) => (
                <div key={log.id} className="p-3.5 hover:bg-slate-50/80 transition-colors flex items-start gap-3">
                  <div className="p-2 rounded-xl bg-slate-100 text-slate-600 shrink-0 mt-0.5">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {log.action.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">{formatDate(log.created_at, true)}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Module: <span className="font-mono font-medium text-slate-700">{log.module}</span> • Actor: {log.actor_name || 'System'}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
