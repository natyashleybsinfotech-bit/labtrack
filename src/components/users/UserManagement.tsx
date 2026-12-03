import React, { useEffect, useState, useMemo } from 'react';
import {
  Users,
  Search,
  PlusCircle,
  Edit2,
  KeyRound,
  UserCheck,
  UserX,
  RefreshCw,
  Shield,
  Wrench,
  X
} from 'lucide-react';
import type { User, UserRole, AccountStatus } from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../common/StatusBadge';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { UserFormModal } from './UserFormModal';
import { ResetPasswordModal } from './ResetPasswordModal';

export const UserManagement: React.FC = () => {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modals
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [resetPassUser, setResetPassUser] = useState<User | null>(null);

  // Toggle status confirmation
  const [statusToggleTarget, setStatusToggleTarget] = useState<User | null>(null);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const res = await api.getUsers();
      setUsers(res.users);
    } catch (err: any) {
      showToast(err.message || 'Failed to load users', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleToggleStatus = async () => {
    if (!statusToggleTarget) return;
    const currentStatus = statusToggleTarget.accountStatus || statusToggleTarget.account_status || 'Active';
    const newStatus: AccountStatus = currentStatus === 'Active' ? 'Disabled' : 'Active';

    try {
      setIsTogglingStatus(true);
      const res = await api.toggleUserStatus(statusToggleTarget.id, newStatus);
      showToast(res.message, 'success');
      setStatusToggleTarget(null);
      fetchUsers();
    } catch (err: any) {
      showToast(err.message || 'Failed to update account status', 'error');
    } finally {
      setIsTogglingStatus(false);
    }
  };

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const fullName = (u.fullName || u.full_name || '').toLowerCase();
      const username = (u.username || '').toLowerCase();
      const email = (u.email || '').toLowerCase();
      const q = search.trim().toLowerCase();
      const matchesSearch = !q || fullName.includes(q) || username.includes(q) || email.includes(q);
      const matchesRole = roleFilter ? u.role === roleFilter : true;
      const status = u.accountStatus || u.account_status || 'Active';
      const matchesStatus = statusFilter ? status === statusFilter : true;
      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, search, roleFilter, statusFilter]);

  const hasActiveFilters = Boolean(search || roleFilter || statusFilter);

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">User & Technician Accounts</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage system administrators and laboratory technicians with role-based access control.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchUsers}
            className="p-2 text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors shadow-2xs"
            title="Refresh users list"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => {
              setEditingUser(null);
              setIsFormOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-xs"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Create Account</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, username, or email..."
              className="w-full pl-9 pr-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Roles</option>
              <option value="Administrator">Administrator</option>
              <option value="Technician">Technician</option>
            </select>
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Account Statuses</option>
              <option value="Active">Active</option>
              <option value="Disabled">Disabled</option>
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
            <span className="text-slate-500">
              Found <strong className="text-slate-900">{filteredUsers.length}</strong> matching accounts
            </span>
            <button
              onClick={() => {
                setSearch('');
                setRoleFilter('');
                setStatusFilter('');
              }}
              className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear Filters</span>
            </button>
          </div>
        )}
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                <th className="px-5 py-3.5">User Details</th>
                <th className="px-5 py-3.5">Username</th>
                <th className="px-5 py-3.5">Email</th>
                <th className="px-5 py-3.5">System Role</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Last Login</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-32" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-24" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-36" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-20" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-16" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-slate-200 rounded w-24" /></td>
                    <td className="px-5 py-4 text-right"><div className="h-4 bg-slate-200 rounded w-20 ml-auto" /></td>
                  </tr>
                ))
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-slate-500">
                    No accounts found matching filters.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const name = u.fullName || u.full_name || u.username;
                  const status = (u.accountStatus || u.account_status || 'Active') as AccountStatus;
                  const lastLogin = u.lastLoginAt || u.last_login_at;
                  const createdAt = u.createdAt || u.created_at;
                  const isActive = status === 'Active';

                  return (
                    <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900 flex items-center gap-2">
                          <span>{name}</span>
                          {currentUser?.id === u.id && (
                            <span className="text-[10px] font-semibold bg-blue-100 text-blue-700 px-1.5 py-0.2 rounded">
                              You
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">Created: {createdAt ? createdAt.slice(0, 10) : 'N/A'}</div>
                      </td>

                      <td className="px-5 py-3.5 font-mono text-slate-800">@{u.username}</td>

                      <td className="px-5 py-3.5 text-slate-600">{u.email}</td>

                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 font-medium rounded-full px-2.5 py-1 text-xs border ${
                            u.role === 'Administrator'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-teal-50 text-teal-700 border-teal-200'
                          }`}
                        >
                          {u.role === 'Administrator' ? <Shield className="w-3.5 h-3.5" /> : <Wrench className="w-3.5 h-3.5" />}
                          <span>{u.role}</span>
                        </span>
                      </td>

                      <td className="px-5 py-3.5">
                        <StatusBadge status={status} size="sm" />
                      </td>

                      <td className="px-5 py-3.5 text-[11px] text-slate-500">
                        {lastLogin ? lastLogin.slice(0, 16) : 'Never'}
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setEditingUser(u);
                              setIsFormOpen(true);
                            }}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Edit Information"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => setResetPassUser(u)}
                            className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                            title="Reset Password"
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => setStatusToggleTarget(u)}
                            className={`p-1.5 rounded-lg transition-colors ${
                              isActive
                                ? 'text-slate-500 hover:text-rose-600 hover:bg-rose-50'
                                : 'text-slate-500 hover:text-emerald-600 hover:bg-emerald-50'
                            }`}
                            title={isActive ? 'Deactivate Account' : 'Activate Account'}
                          >
                            {isActive ? (
                              <UserX className="w-4 h-4" />
                            ) : (
                              <UserCheck className="w-4 h-4 text-emerald-600" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modals */}
      <UserFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSuccess={fetchUsers}
        userToEdit={editingUser}
      />

      <ResetPasswordModal
        isOpen={Boolean(resetPassUser)}
        user={resetPassUser}
        onClose={() => setResetPassUser(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(statusToggleTarget)}
        title={`${(statusToggleTarget?.accountStatus || statusToggleTarget?.account_status) === 'Active' ? 'Deactivate' : 'Activate'} ${statusToggleTarget?.username}?`}
        message={
          (statusToggleTarget?.accountStatus || statusToggleTarget?.account_status) === 'Active'
            ? `Are you sure you want to deactivate ${statusToggleTarget?.fullName || statusToggleTarget?.full_name}? The user will no longer be able to log in. Historical maintenance records and audit entries are preserved.`
            : `Are you sure you want to reactivate ${statusToggleTarget?.fullName || statusToggleTarget?.full_name}? The user will be permitted to authenticate again.`
        }
        confirmLabel={(statusToggleTarget?.accountStatus || statusToggleTarget?.account_status) === 'Active' ? 'Deactivate Account' : 'Activate Account'}
        variant={(statusToggleTarget?.accountStatus || statusToggleTarget?.account_status) === 'Active' ? 'danger' : 'primary'}
        isLoading={isTogglingStatus}
        onConfirm={handleToggleStatus}
        onCancel={() => setStatusToggleTarget(null)}
      />
    </div>
  );
};
