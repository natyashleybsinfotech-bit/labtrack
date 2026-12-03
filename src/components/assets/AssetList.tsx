import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  Search,
  Filter,
  Download,
  PlusCircle,
  Eye,
  Edit2,
  Archive,
  RefreshCw,
  X,
  ChevronDown,
  ChevronUp,
  Monitor,
  Upload,
  Printer
} from 'lucide-react';
import type { Asset } from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../common/StatusBadge';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { AssetFormModal } from './AssetFormModal';
import { AssetDetailModal } from './AssetDetailModal';

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"' && cell.length === 0) {
      quoted = true;
    } else if (character === ',') {
      row.push(cell);
      cell = '';
    } else if (character === '\n' || character === '\r') {
      row.push(cell);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      cell = '';
      if (character === '\r' && text[index + 1] === '\n') index += 1;
    } else {
      cell += character;
    }
  }

  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  if (quoted) throw new Error('The CSV file has an unclosed quoted field.');
  return rows;
}

function csvCell(value: unknown): string {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

interface AssetListProps {
  onOpenReportIssue?: (asset: Asset) => void;
}

export const AssetList: React.FC<AssetListProps> = ({ onOpenReportIssue }) => {
  const { isAdmin } = useAuth();
  const { showToast } = useToast();

  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterOptions, setFilterOptions] = useState<{ categories: string[]; laboratories: string[] }>({
    categories: [],
    laboratories: []
  });

  // Filters
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedLab, setSelectedLab] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [sortField, setSortField] = useState<'asset_code' | 'equipment_name' | 'laboratory_room' | 'status' | 'created_at'>('created_at');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('DESC');

  // Pagination
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Modals state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [detailAssetId, setDetailAssetId] = useState<number | null>(null);
  const [retireAsset, setRetireAsset] = useState<Asset | null>(null);
  const [isRetiring, setIsRetiring] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isPrintMode, setIsPrintMode] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  const fetchAssets = async () => {
    try {
      setLoading(true);
      const res = await api.getAssets({
        search: search.trim() || undefined,
        category: selectedCategory || undefined,
        laboratory: selectedLab || undefined,
        status: selectedStatus || undefined,
        sort: sortField,
        order: sortOrder
      });
      setAssets(res.assets);
      setFilterOptions(res.filterOptions);
    } catch (err: any) {
      showToast(err.message || 'Failed to load assets', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssets();
  }, [search, selectedCategory, selectedLab, selectedStatus, sortField, sortOrder]);

  const handleClearFilters = () => {
    setSearch('');
    setSelectedCategory('');
    setSelectedLab('');
    setSelectedStatus('');
    setPage(1);
  };

  const hasActiveFilters = Boolean(search || selectedCategory || selectedLab || selectedStatus);

  const handleSort = (field: typeof sortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'ASC' ? 'DESC' : 'ASC');
    } else {
      setSortField(field);
      setSortOrder('ASC');
    }
    setPage(1);
  };

  // CSV Export
  const handleExportCSV = () => {
    if (assets.length === 0) {
      showToast('No assets available to export.', 'warning');
      return;
    }

    const headers = [
      'Asset Code',
      'Equipment Name',
      'Category',
      'Brand',
      'Model',
      'Serial Number',
      'Laboratory Location',
      'Workstation',
      'Status',
      'Acquisition Date',
      'Total Maintenance Count',
      'Specifications',
      'Last Updated'
    ];

    const rows = assets.map((a) => [
      csvCell(a.asset_code),
      csvCell(a.equipment_name),
      csvCell(a.category),
      csvCell(a.brand),
      csvCell(a.model),
      csvCell(a.serial_number),
      csvCell(a.laboratory_room),
      csvCell(a.workstation_number),
      csvCell(a.status),
      csvCell(a.acquisition_date),
      a.maintenance_count || 0,
      csvCell(a.specifications),
      csvCell(a.updated_at)
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `labtrack_assets_inventory_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    showToast(`Exported ${assets.length} assets to CSV.`, 'success');
  };

  const handleImportCSV = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setIsImporting(true);
      const rows = parseCsv((await file.text()).replace(/^\uFEFF/, ''));
      if (rows.length < 2) throw new Error('The CSV file must contain a header and at least one asset row.');

      const headers = rows[0].map((header) => header.trim().toLowerCase());
      const requiredHeaders = ['asset code', 'equipment name', 'category', 'laboratory location'];
      const missingHeaders = requiredHeaders.filter((header) => !headers.includes(header));
      if (missingHeaders.length > 0) {
        throw new Error(`Missing required CSV columns: ${missingHeaders.join(', ')}.`);
      }

      const column = (header: string) => headers.indexOf(header);
      const assetsToImport = rows.slice(1).map((cells) => ({
        assetCode: cells[column('asset code')] || '',
        equipmentName: cells[column('equipment name')] || '',
        category: cells[column('category')] || '',
        brand: cells[column('brand')] || '',
        model: cells[column('model')] || '',
        serialNumber: cells[column('serial number')] || '',
        laboratoryRoom: cells[column('laboratory location')] || '',
        workstationNumber: cells[column('workstation')] || '',
        status: cells[column('status')] || '',
        acquisitionDate: cells[column('acquisition date')] || '',
        specifications: cells[column('specifications')] || ''
      }));

      const result = await api.importAssets(assetsToImport);
      showToast(result.message, 'success');
      setPage(1);
      await fetchAssets();
    } catch (err: any) {
      showToast(err.message || 'Failed to import assets from CSV.', 'error');
    } finally {
      setIsImporting(false);
      event.target.value = '';
    }
  };

  // Retire Asset Execution
  const handleConfirmRetire = async () => {
    if (!retireAsset) return;
    try {
      setIsRetiring(true);
      const res = await api.retireAsset(retireAsset.id);
      showToast(res.message, 'success');
      setRetireAsset(null);
      fetchAssets();
    } catch (err: any) {
      showToast(err.message || 'Failed to retire asset', 'error');
    } finally {
      setIsRetiring(false);
    }
  };

  // Client-side pagination
  const paginatedAssets = useMemo(() => {
    const startIndex = (page - 1) * pageSize;
    return assets.slice(startIndex, startIndex + pageSize);
  }, [assets, page]);

  const totalPages = Math.ceil(assets.length / pageSize) || 1;
  const handlePrintReport = () => {
    setIsPrintMode(true);
    window.setTimeout(() => {
      window.print();
      setIsPrintMode(false);
    }, 100);
  };

  return (
    <div className="print-page p-4 sm:p-8 space-y-6 max-w-7xl mx-auto">
      <h1 className="print-title">LabTrack Asset Inventory</h1>
      {/* Header and Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Computer Laboratory Asset Registry</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            View, search, audit, and manage equipment across all university laboratory facilities.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={handlePrintReport}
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
          {isAdmin && (
            <>
              <input
                ref={importInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleImportCSV}
                className="hidden"
              />
              <button
                onClick={() => importInputRef.current?.click()}
                disabled={isImporting}
                className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors shadow-2xs disabled:opacity-50"
              >
                <Upload className="w-4 h-4 text-slate-500" />
                <span>{isImporting ? 'Importing...' : 'Import CSV'}</span>
              </button>
              <button
                onClick={() => {
                  setEditingAsset(null);
                  setIsFormOpen(true);
                }}
                className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-xs"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Add Asset</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3 print:hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Search box */}
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search code, equipment, serial, or room..."
              className="w-full pl-9 pr-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
            />
          </div>

          {/* Laboratory Room filter */}
          <div>
            <select
              value={selectedLab}
              onChange={(e) => {
                setSelectedLab(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Laboratories</option>
              {filterOptions.laboratories.map((lab) => (
                <option key={lab} value={lab}>
                  {lab}
                </option>
              ))}
            </select>
          </div>

          {/* Category filter */}
          <div>
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Categories</option>
              {filterOptions.categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Status filter */}
          <div>
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Statuses</option>
              <option value="Operational">Operational</option>
              <option value="Under Maintenance">Under Maintenance</option>
              <option value="Out of Service">Out of Service</option>
              <option value="Retired">Retired</option>
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
            <span className="text-slate-500">
              Found <strong className="text-slate-900">{assets.length}</strong> matching records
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

      {/* Main Asset Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto print:overflow-visible">
          <table className="print-table w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                <th
                  onClick={() => handleSort('asset_code')}
                  className="px-5 py-3.5 cursor-pointer hover:bg-slate-100 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>Asset Code</span>
                    {sortField === 'asset_code' && (sortOrder === 'ASC' ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />)}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('equipment_name')}
                  className="px-5 py-3.5 cursor-pointer hover:bg-slate-100 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>Equipment Name</span>
                    {sortField === 'equipment_name' && (sortOrder === 'ASC' ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />)}
                  </div>
                </th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Brand / Model</th>
                <th
                  onClick={() => handleSort('laboratory_room')}
                  className="px-5 py-3.5 cursor-pointer hover:bg-slate-100 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>Laboratory / Location</span>
                    {sortField === 'laboratory_room' && (sortOrder === 'ASC' ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />)}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('status')}
                  className="px-5 py-3.5 cursor-pointer hover:bg-slate-100 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>Status</span>
                    {sortField === 'status' && (sortOrder === 'ASC' ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />)}
                  </div>
                </th>
                <th className="px-5 py-3.5 text-right print:hidden">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-24" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-40" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-28" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-32" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-32" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-20" /></td>
                    <td className="px-5 py-4 text-right"><div className="h-4 bg-slate-200 rounded w-16 ml-auto" /></td>
                  </tr>
                ))
              ) : (isPrintMode ? assets : paginatedAssets).length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                      <Monitor className="w-6 h-6" />
                    </div>
                    <div className="text-sm font-semibold text-slate-800">No Assets Found</div>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                      {hasActiveFilters
                        ? 'No assets match your search and filter criteria. Try clearing filters.'
                        : 'No assets currently registered in the database.'}
                    </p>
                    {hasActiveFilters && (
                      <button
                        onClick={handleClearFilters}
                        className="mt-3 px-3.5 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors"
                      >
                        Reset Search Filters
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                (isPrintMode ? assets : paginatedAssets).map((asset) => (
                  <tr key={asset.id} className="hover:bg-slate-50/80 transition-colors">
                    {/* Asset Code */}
                    <td className="px-5 py-3.5 font-mono font-semibold text-blue-700">
                      {asset.asset_code}
                    </td>

                    {/* Equipment Name */}
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">{asset.equipment_name}</div>
                      {asset.serial_number && (
                        <div className="text-[11px] text-slate-400 font-mono">SN: {asset.serial_number}</div>
                      )}
                    </td>

                    {/* Category */}
                    <td className="px-5 py-3.5 text-slate-600">{asset.category}</td>

                    {/* Brand / Model */}
                    <td className="px-5 py-3.5">
                      <div className="text-slate-800">{asset.brand || 'N/A'}</div>
                      <div className="text-[11px] text-slate-400">{asset.model || ''}</div>
                    </td>

                    {/* Laboratory Room */}
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-800">{asset.laboratory_room}</div>
                      {asset.workstation_number && (
                        <div className="text-[11px] text-slate-500 font-mono">WS: {asset.workstation_number}</div>
                      )}
                      <div className="text-[10px] text-slate-400 mt-0.5">Updated {asset.updated_at?.slice(0, 10) || '—'}</div>
                    </td>

                    {/* Status Badge */}
                    <td className="px-5 py-3.5">
                      <StatusBadge status={asset.status} size="sm" />
                    </td>

                    {/* Actions */}
                    <td className="px-5 py-3.5 text-right print:hidden">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setDetailAssetId(asset.id)}
                          className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="View Details & Maintenance History"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {isAdmin && (
                          <>
                            <button
                              onClick={() => {
                                setEditingAsset(asset);
                                setIsFormOpen(true);
                              }}
                              className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                              title="Edit Asset"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>

                            {asset.status !== 'Retired' && (
                              <button
                                onClick={() => setRetireAsset(asset)}
                                className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                title="Mark as Retired"
                              >
                                <Archive className="w-4 h-4" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination controls */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs text-slate-600 print:hidden">
            <div>
              Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, assets.length)} of {assets.length} assets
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
      <AssetFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSuccess={fetchAssets}
        assetToEdit={editingAsset}
      />

      <AssetDetailModal
        assetId={detailAssetId}
        isOpen={Boolean(detailAssetId)}
        onClose={() => setDetailAssetId(null)}
        onOpenReportIssue={onOpenReportIssue}
      />

      <ConfirmDialog
        isOpen={Boolean(retireAsset)}
        title={`Retire Asset ${retireAsset?.asset_code}?`}
        message={`Are you sure you want to retire '${retireAsset?.equipment_name}'? The asset will be marked as Retired and decommissioned. Historical maintenance logs and audit records will be fully preserved in the database.`}
        confirmLabel="Retire Asset"
        variant="warning"
        isLoading={isRetiring}
        onConfirm={handleConfirmRetire}
        onCancel={() => setRetireAsset(null)}
      />
    </div>
  );
};
