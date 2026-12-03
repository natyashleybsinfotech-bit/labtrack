import React, { useEffect, useState, useMemo } from 'react';
import {
  Search,
  PlusCircle,
  Eye,
  Wrench,
  AlertTriangle,
  RefreshCw,
  X,
  Play,
  UserCheck,
  Download,
  Printer
} from 'lucide-react';
import type { MaintenanceRecord } from '../../types';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../common/StatusBadge';
import { MaintenanceFormModal } from './MaintenanceFormModal';
import { MaintenanceDetailModal } from './MaintenanceDetailModal';

function csvCell(value: unknown): string {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

function localDateString(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export const MaintenanceList: React.FC = () => {
  const { showToast } = useToast();

  const [records, setRecords] = useState<MaintenanceRecord[]>([]);
  const [technicians, setTechnicians] = useState<Array<{ id: number; full_name: string; username: string }>>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [technicianFilter, setTechnicianFilter] = useState<string>('');

  // Pagination
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Modals
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedRecordId, setSelectedRecordId] = useState<number | null>(null);

  const fetchRecords = async () => {
    try {
      setLoading(true);
      const res = await api.getMaintenanceRecords({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        technicianId: technicianFilter ? Number(technicianFilter) : undefined
      });
      setRecords(res.records);
      setTechnicians(res.technicians);
    } catch (err: any) {
      showToast(err.message || 'Failed to load maintenance records', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, [search, statusFilter, priorityFilter, technicianFilter]);

  const handleClearFilters = () => {
    setSearch('');
    setStatusFilter('');
    setPriorityFilter('');
    setTechnicianFilter('');
    setPage(1);
  };

  const hasActiveFilters = Boolean(search || statusFilter || priorityFilter || technicianFilter);

  // Quick Start maintenance button
  const handleQuickStart = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.startMaintenance(id);
      showToast('Maintenance marked In Progress.', 'success');
      fetchRecords();
    } catch (err: any) {
      showToast(err.message || 'Failed to start maintenance', 'error');
    }
  };

  // Pagination
  const paginatedRecords = useMemo(() => {
    const start = (page - 1) * pageSize;
    return records.slice(start, start + pageSize);
  }, [records, page]);

  const totalPages = Math.ceil(records.length / pageSize) || 1;
  const today = localDateString();

  const handleExportCSV = () => {
    if (records.length === 0) {
      showToast('No maintenance records available to export.', 'warning');
      return;
    }

    const headers = ['Record Number', 'Asset Code', 'Equipment Name', 'Laboratory', 'Issue Title', 'Priority', 'Assigned Technician', 'Status', 'Due Date', 'Reported Date', 'Last Updated'];
    const rows = records.map((record) => [
      record.record_number,
      record.asset_code,
      record.equipment_name,
      record.laboratory_room,
      record.issue_title,
      record.priority,
      record.technician_name || 'Unassigned',
      record.maintenance_status,
      record.due_date,
      record.reported_at,
      record.updated_at
    ]);
    const csvContent = [headers.map(csvCell).join(','), ...rows.map((row) => row.map(csvCell).join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `labtrack_maintenance_${today}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    showToast(`Exported ${records.length} maintenance records to CSV.`, 'success');
  };

  return (
    <div className="print-page p-4 sm:p-8 space-y-6 max-w-7xl mx-auto">
      <h1 className="print-title">LabTrack Maintenance Records</h1>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Maintenance & Repair Tracking</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Monitor reported equipment failures, diagnosis progress, technician assignments, and service completion.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors shadow-2xs"
          >
            <Printer className="w-4 h-4 text-slate-500" />
            <span>Print</span>
          </button>
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors shadow-2xs"
          >
            <Download className="w-4 h-4 text-slate-500" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={fetchRecords}
            className="p-2 text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors shadow-2xs"
            title="Refresh records"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setIsFormOpen(true)}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-xs"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Create Maintenance Report</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3 print:hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search box */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search ticket #, asset code, or issue..."
              className="w-full pl-9 pr-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Status filter */}
          <div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Statuses</option>
              <option value="Reported">Reported</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>

          {/* Priority filter */}
          <div>
            <select
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Priorities</option>
              <option value="High">High Priority</option>
              <option value="Medium">Medium Priority</option>
              <option value="Low">Low Priority</option>
            </select>
          </div>

          {/* Technician filter (for Admin or filtering) */}
          <div>
            <select
              value={technicianFilter}
              onChange={(e) => {
                setTechnicianFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Technicians</option>
              {technicians.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
            <span className="text-slate-500">
              Found <strong className="text-slate-900">{records.length}</strong> matching records
            </span>
            <button
              onClick={handleClearFilters}
              className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear Filters</span>
            </button>
          </div>
        )}
      </div>

      {/* Maintenance Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto print:overflow-visible">
          <table className="print-table w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                <th className="px-5 py-3.5">Record #</th>
                <th className="px-5 py-3.5">Asset Code / Equipment</th>
                <th className="px-5 py-3.5">Issue Title</th>
                <th className="px-5 py-3.5">Priority</th>
                <th className="px-5 py-3.5">Assigned Technician</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Reported Date</th>
                <th className="px-5 py-3.5 text-right print:hidden">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-20" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-36" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-44" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-16" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-28" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-20" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-20" /></td>
                    <td className="px-5 py-4 text-right"><div className="h-4 bg-slate-200 rounded w-16 ml-auto" /></td>
                  </tr>
                ))
              ) : paginatedRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                      <Wrench className="w-6 h-6" />
                    </div>
                    <div className="text-sm font-semibold text-slate-800">No Maintenance Records Found</div>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                      {hasActiveFilters
                        ? 'No tickets match the active search and filter options.'
                        : 'No maintenance records logged in the database yet.'}
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedRecords.map((m) => (
                  <tr
                    key={m.id}
                    onClick={() => setSelectedRecordId(m.id)}
                    className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                  >
                    {/* Record Number */}
                    <td className="px-5 py-3.5 font-mono font-bold text-blue-700">
                      {m.record_number}
                    </td>

                    {/* Asset Info */}
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">{m.asset_code}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-xs">
                        {m.equipment_name} • {m.laboratory_room}
                      </div>
                    </td>

                    {/* Issue Title */}
                    <td className="px-5 py-3.5 max-w-xs">
                      <div className="font-medium text-slate-900 truncate">{m.issue_title}</div>
                      <div className="text-[11px] text-slate-400 truncate">{m.issue_description}</div>
                    </td>

                    {/* Priority */}
                    <td className="px-5 py-3.5">
                      <StatusBadge status={m.priority} size="sm" />
                    </td>

                    {/* Technician */}
                    <td className="px-5 py-3.5">
                      {m.technician_name ? (
                        <div className="flex items-center gap-1.5 font-medium text-slate-800">
                          <UserCheck className="w-3.5 h-3.5 text-teal-600" />
                          <span>{m.technician_name}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Unassigned</span>
                      )}
                    </td>

                    {/* Status */}
                    <td className="px-5 py-3.5">
                      <StatusBadge status={m.maintenance_status} size="sm" />
                      {m.due_date && m.maintenance_status !== 'Completed' && m.maintenance_status !== 'Cancelled' && m.due_date.slice(0, 10) < today && (
                        <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-rose-700">
                          <AlertTriangle className="w-3 h-3" />
                          Overdue
                        </div>
                      )}
                    </td>

                    {/* Date */}
                    <td className="px-5 py-3.5 text-slate-500 text-[11px]">
                      <div>Reported {m.reported_at?.slice(0, 10)}</div>
                      <div className="text-[10px] text-slate-400">Due {m.due_date?.slice(0, 10) || '—'}</div>
                      <div className="text-[10px] text-slate-400">Updated {m.updated_at?.slice(0, 10) || '—'}</div>
                    </td>

                    {/* Actions */}
                    <td className="px-5 py-3.5 text-right print:hidden">
                      <div className="flex items-center justify-end gap-2">
                        {m.maintenance_status === 'Reported' && (
                          <button
                            onClick={(e) => handleQuickStart(m.id, e)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Start Maintenance"
                          >
                            <Play className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedRecordId(m.id);
                          }}
                          className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs text-slate-600 print:hidden">
            <div>
              Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, records.length)} of {records.length} records
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 disabled:opacity-50"
              >
                Previous
              </button>
              <span className="font-semibold px-2">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <MaintenanceFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSuccess={() => fetchRecords()}
      />

      <MaintenanceDetailModal
        recordId={selectedRecordId}
        isOpen={Boolean(selectedRecordId)}
        onClose={() => setSelectedRecordId(null)}
        onRefresh={fetchRecords}
      />
    </div>
  );
};
