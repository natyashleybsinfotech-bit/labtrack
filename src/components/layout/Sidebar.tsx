import React from 'react';
import {
  LayoutDashboard,
  Monitor,
  Wrench,
  Users,
  ShieldCheck,
  DatabaseBackup,
  UserCheck,
  LogOut,
  X,
  Server
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export type NavTab =
  | 'dashboard'
  | 'assets'
  | 'maintenance'
  | 'users'
  | 'audit'
  | 'backup'
  | 'account';

interface SidebarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  isOpenMobile,
  onCloseMobile
}) => {
  const { user, isAdmin, logout } = useAuth();

  const handleNav = (tab: NavTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const navItems = isAdmin
    ? [
        { id: 'dashboard' as NavTab, label: 'Dashboard', icon: LayoutDashboard },
        { id: 'assets' as NavTab, label: 'Asset Management', icon: Monitor },
        { id: 'maintenance' as NavTab, label: 'Maintenance Records', icon: Wrench },
        { id: 'users' as NavTab, label: 'User Management', icon: Users },
        { id: 'audit' as NavTab, label: 'Audit Logs', icon: ShieldCheck },
        { id: 'backup' as NavTab, label: 'Backup & Restore', icon: DatabaseBackup }
      ]
    : [
        { id: 'dashboard' as NavTab, label: 'Dashboard', icon: LayoutDashboard },
        { id: 'assets' as NavTab, label: 'View Assets', icon: Monitor },
        { id: 'maintenance' as NavTab, label: 'Maintenance Records', icon: Wrench }
      ];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#101827] text-slate-100 border-r border-slate-800/80 select-none">
      {/* Brand Header */}
      <div className="p-5 border-b border-white/[0.07] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-500 flex items-center justify-center text-white shadow-lg shadow-blue-950/30 ring-1 ring-white/15">
            <Server className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-lg text-white tracking-tight flex items-center gap-1.5">
              <span>LabTrack</span>
              <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-white/[0.08] text-slate-400 border border-white/10">
                v1.0
              </span>
            </div>
            <p className="text-[10px] text-slate-400 font-medium tracking-wide">LAB OPERATIONS</p>
          </div>
        </div>

        {isOpenMobile && (
          <button
            onClick={onCloseMobile}
            className="md:hidden text-slate-400 hover:text-white p-2 rounded-xl hover:bg-white/10"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Role Indicator Banner */}
      <div className="mx-4 mt-4 px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.07] flex items-center justify-between gap-2">
        <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">Signed in as</span>
        <span
          className={`text-[10px] font-semibold px-2 py-1 rounded-lg ${
            isAdmin
              ? 'bg-amber-400/10 text-amber-300 border border-amber-300/15'
              : 'bg-cyan-400/10 text-cyan-300 border border-cyan-300/15'
          }`}
        >
          {isAdmin ? 'System Administrator' : 'Laboratory Technician'}
        </span>
      </div>

      {/* Navigation Items */}
      <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
        <div className="px-3 pb-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
          Workspace
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNav(item.id)}
              className={`group w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] transition-all ${
                isActive
                  ? 'bg-blue-500/15 text-blue-100 ring-1 ring-inset ring-blue-400/20 font-semibold'
                  : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                isActive ? 'bg-blue-500 text-white shadow-md shadow-blue-950/30' : 'bg-white/[0.04] text-slate-500 group-hover:text-slate-200'
              }`}>
                <Icon className="w-4 h-4" />
              </span>
              <span className="truncate">{item.label}</span>
              {isActive && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-blue-300" />}
            </button>
          );
        })}
      </nav>

      {/* User Info & Footer */}
      <div className="p-4 border-t border-white/[0.07] bg-black/10 space-y-2">
        <button
          onClick={() => handleNav('account')}
          className={`w-full flex items-center gap-3 p-2.5 rounded-xl transition-colors text-left ${
            currentTab === 'account' ? 'bg-white/[0.08] text-white' : 'hover:bg-white/[0.05] text-slate-300'
          }`}
          aria-current={currentTab === 'account' ? 'page' : undefined}
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-slate-600 to-slate-700 ring-1 ring-white/10 flex items-center justify-center text-white font-semibold text-xs shrink-0">
            {user?.fullName?.charAt(0) || 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-white truncate">{user?.fullName}</div>
            <div className="text-[11px] text-slate-400 truncate">@{user?.username}</div>
          </div>
          <UserCheck className="w-4 h-4 text-slate-500 shrink-0" />
        </button>

        <button
          onClick={() => logout()}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 rounded-xl transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden md:flex flex-col w-64 fixed inset-y-0 left-0 z-30 shadow-xl print:hidden">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 md:hidden flex print:hidden">
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs" onClick={onCloseMobile} />
          <div className="relative flex-1 flex flex-col max-w-xs w-full bg-[#101827] z-10 shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
