import React from 'react';
import type { AssetStatus, MaintenanceStatus, MaintenancePriority, AccountStatus } from '../../types';

interface StatusBadgeProps {
  status: AssetStatus | MaintenanceStatus | MaintenancePriority | AccountStatus | string;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs';

  let colorClasses = 'bg-slate-100 text-slate-700 border-slate-200';
  let dotColor = 'bg-slate-400';

  switch (status) {
    // Asset statuses
    case 'Operational':
    case 'Active':
    case 'Completed':
    case 'Passed':
      colorClasses = 'bg-emerald-50 text-emerald-700 border-emerald-200';
      dotColor = 'bg-emerald-500';
      break;

    case 'Under Maintenance':
    case 'In Progress':
    case 'Medium':
      colorClasses = 'bg-amber-50 text-amber-700 border-amber-200';
      dotColor = 'bg-amber-500';
      break;

    case 'Out of Service':
    case 'High':
    case 'Failed':
    case 'Disabled':
      colorClasses = 'bg-rose-50 text-rose-700 border-rose-200';
      dotColor = 'bg-rose-500';
      break;

    case 'Reported':
    case 'Low':
      colorClasses = 'bg-blue-50 text-blue-700 border-blue-200';
      dotColor = 'bg-blue-500';
      break;

    case 'Retired':
    case 'Cancelled':
    case 'Untested':
      colorClasses = 'bg-slate-100 text-slate-600 border-slate-300';
      dotColor = 'bg-slate-400';
      break;
  }

  return (
    <span className={`inline-flex items-center gap-1.5 font-medium rounded-full border ${sizeClasses} ${colorClasses}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
      <span>{status}</span>
    </span>
  );
};
