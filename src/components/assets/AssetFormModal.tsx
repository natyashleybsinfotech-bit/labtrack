import React, { useState, useEffect } from 'react';
import { X, Monitor, AlertCircle } from 'lucide-react';
import type { Asset, AssetStatus } from '../../types';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';

interface AssetFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  assetToEdit?: Asset | null;
}

const CATEGORY_OPTIONS = [
  'Desktop Computer',
  'Workstation',
  'Laptop',
  'Monitor',
  'Printer',
  'Network Equipment',
  'Server',
  'Power / UPS',
  'Display / AV',
  'Laboratory Tool'
];

const LAB_OPTIONS = [
  'Computer Lab 101',
  'Networking Lab 102',
  'Multimedia Lab 201',
  'Software Engineering Lab 202',
  'Server Room',
  'Hardware Repair Depot'
];

export const AssetFormModal: React.FC<AssetFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  assetToEdit
}) => {
  const { showToast } = useToast();
  const isEditing = Boolean(assetToEdit);

  const [assetCode, setAssetCode] = useState('');
  const [equipmentName, setEquipmentName] = useState('');
  const [category, setCategory] = useState(CATEGORY_OPTIONS[0]);
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [laboratoryRoom, setLaboratoryRoom] = useState(LAB_OPTIONS[0]);
  const [workstationNumber, setWorkstationNumber] = useState('');
  const [specifications, setSpecifications] = useState('');
  const [acquisitionDate, setAcquisitionDate] = useState('');
  const [status, setStatus] = useState<AssetStatus>('Operational');

  const [isLoading, setIsLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (assetToEdit) {
      setAssetCode(assetToEdit.asset_code || '');
      setEquipmentName(assetToEdit.equipment_name || '');
      setCategory(assetToEdit.category || CATEGORY_OPTIONS[0]);
      setBrand(assetToEdit.brand || '');
      setModel(assetToEdit.model || '');
      setSerialNumber(assetToEdit.serial_number || '');
      setLaboratoryRoom(assetToEdit.laboratory_room || LAB_OPTIONS[0]);
      setWorkstationNumber(assetToEdit.workstation_number || '');
      setSpecifications(assetToEdit.specifications || '');
      setAcquisitionDate(assetToEdit.acquisition_date || '');
      setStatus(assetToEdit.status || 'Operational');
    } else {
      // Auto-suggest next asset code format e.g. AST-LAB1-010
      const randSuffix = Math.floor(100 + Math.random() * 900);
      setAssetCode(`AST-LAB1-${randSuffix}`);
      setEquipmentName('');
      setCategory(CATEGORY_OPTIONS[0]);
      setBrand('Dell');
      setModel('');
      setSerialNumber('');
      setLaboratoryRoom(LAB_OPTIONS[0]);
      setWorkstationNumber('WS-01');
      setSpecifications('');
      setAcquisitionDate(new Date().toISOString().slice(0, 10));
      setStatus('Operational');
    }
    setFormError(null);
  }, [assetToEdit, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetCode.trim() || !equipmentName.trim() || !category || !laboratoryRoom) {
      setFormError('Asset code, equipment name, category, and laboratory location are required.');
      return;
    }

    try {
      setIsLoading(true);
      setFormError(null);

      const payload = {
        assetCode: assetCode.trim().toUpperCase(),
        equipmentName: equipmentName.trim(),
        category,
        brand: brand.trim() || undefined,
        model: model.trim() || undefined,
        serialNumber: serialNumber.trim() || undefined,
        laboratoryRoom,
        workstationNumber: workstationNumber.trim() || undefined,
        specifications: specifications.trim() || undefined,
        acquisitionDate: acquisitionDate || undefined,
        status
      };

      if (isEditing && assetToEdit) {
        await api.updateAsset(assetToEdit.id, payload);
        showToast(`Asset ${payload.assetCode} updated successfully.`, 'success');
      } else {
        await api.createAsset(payload);
        showToast(`Asset ${payload.assetCode} registered successfully.`, 'success');
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setFormError(err.message || 'Failed to save asset. Please verify input.');
      showToast(err.message || 'Operation failed', 'error');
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
            <div className="p-2.5 bg-blue-100 text-blue-600 rounded-xl">
              <Monitor className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">
                {isEditing ? `Edit Asset: ${assetToEdit?.asset_code}` : 'Register New Laboratory Asset'}
              </h3>
              <p className="text-xs text-slate-500">Provide complete hardware specs and location assignment</p>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Asset Code */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Asset Code <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={assetCode}
                onChange={(e) => setAssetCode(e.target.value)}
                placeholder="e.g. AST-LAB1-001"
                className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
              <p className="text-[11px] text-slate-400 mt-0.5">Must be globally unique.</p>
            </div>

            {/* Equipment Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Equipment Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={equipmentName}
                onChange={(e) => setEquipmentName(e.target.value)}
                placeholder="e.g. Desktop Workstation 05"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            {/* Category */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Category <span className="text-rose-500">*</span>
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
              >
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Status */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Condition Status <span className="text-rose-500">*</span>
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AssetStatus)}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
              >
                <option value="Operational">Operational</option>
                <option value="Under Maintenance">Under Maintenance</option>
                <option value="Out of Service">Out of Service</option>
                <option value="Retired">Retired</option>
              </select>
            </div>

            {/* Brand */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Brand / Manufacturer
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Dell, HP, Cisco, ASUS"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            {/* Model */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Model
              </label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="e.g. OptiPlex 7090 Tower"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            {/* Serial Number */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Serial Number
              </label>
              <input
                type="text"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                placeholder="e.g. SN-8849-0112"
                className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            {/* Acquisition Date */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Acquisition Date
              </label>
              <input
                type="date"
                value={acquisitionDate}
                onChange={(e) => setAcquisitionDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            {/* Laboratory Location */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Laboratory Room <span className="text-rose-500">*</span>
              </label>
              <select
                value={laboratoryRoom}
                onChange={(e) => setLaboratoryRoom(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
              >
                {LAB_OPTIONS.map((lab) => (
                  <option key={lab} value={lab}>
                    {lab}
                  </option>
                ))}
              </select>
            </div>

            {/* Workstation Number */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Workstation / Desk Tag
              </label>
              <input
                type="text"
                value={workstationNumber}
                onChange={(e) => setWorkstationNumber(e.target.value)}
                placeholder="e.g. WS-05 or Rack A1"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Specifications */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Technical Specifications & Hardware Notes
            </label>
            <textarea
              rows={3}
              value={specifications}
              onChange={(e) => setSpecifications(e.target.value)}
              placeholder="e.g. Intel Core i7-11700, 16GB DDR4 RAM, 512GB NVMe SSD, Windows 11 Enterprise"
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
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
              <span>{isEditing ? 'Save Changes' : 'Register Asset'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
