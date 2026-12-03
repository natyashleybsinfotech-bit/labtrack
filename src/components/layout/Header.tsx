import React from 'react';
import { Menu, HardDrive, Moon, Sun } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { NavTab } from './Sidebar';

interface HeaderProps {
  currentTab: NavTab;
  onOpenMobile: () => void;
  onOpenDbModal: () => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  onOpenMobile,
  onOpenDbModal,
  isDarkMode,
  onToggleDarkMode
}) => {
  const { user, isAdmin } = useAuth();

  const titles: Record<NavTab, { title: string; subtitle: string }> = {
    dashboard: {
      title: isAdmin ? 'Admin Dashboard' : 'Technician Dashboard',
      subtitle: 'Real-time laboratory asset status and maintenance operations'
    },
    assets: {
      title: isAdmin ? 'Asset Management & Inventory' : 'Laboratory Equipment Assets',
      subtitle: 'Centralized registry of workstations, network gear, and lab peripherals'
    },
    maintenance: {
      title: 'Maintenance Records & Service Tracking',
      subtitle: 'Equipment diagnostics, repair progress, and technician assignments'
    },
    users: {
      title: 'User & Technician Management',
      subtitle: 'Control administrative roles, technician accounts, and access status'
    },
    audit: {
      title: 'System Audit Logs & Security History',
      subtitle: 'Immutable record of user actions, database mutations, and state changes'
    },
    backup: {
      title: 'Database Backup & Restore Testing',
      subtitle: 'Generate SQL backup dumps and run isolated sandbox restoration tests'
    },
    account: {
      title: 'My Profile & Account Security',
      subtitle: 'Review credentials, session parameters, and change password'
    }
  };

  const currentMeta = titles[currentTab] || { title: 'LabTrack', subtitle: '' };

  return (
    <header className="sticky top-0 z-20 bg-white/85 backdrop-blur-xl border-b border-slate-200/70 px-4 sm:px-8 py-3.5 transition-all print:hidden">
      <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-4">
        {/* Left: Mobile hamburger + Page Title */}
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenMobile}
            className="md:hidden p-2.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors"
            aria-label="Open navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <span>{currentMeta.title}</span>
            </h1>
            <p className="text-[11px] text-slate-500 hidden sm:block mt-0.5">{currentMeta.subtitle}</p>
          </div>
        </div>

        {/* Right: Database Status Pill + User Profile */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={onToggleDarkMode}
            className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            title={`Switch to ${isDarkMode ? 'light' : 'dark'} mode`}
            aria-label={`Switch to ${isDarkMode ? 'light' : 'dark'} mode`}
          >
            {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Database info trigger */}
          <button
            onClick={onOpenDbModal}
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-[11px] font-semibold bg-emerald-50/80 text-emerald-800 border border-emerald-200/80 hover:bg-emerald-100 transition-colors"
            title="View database status and architecture"
            aria-label="View database status and architecture"
          >
            <HardDrive className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="font-mono">Database</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          </button>

          {/* User status */}
          <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-semibold text-slate-900">{user?.fullName}</div>
              <div className="text-[11px] text-slate-500">{user?.role}</div>
            </div>
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold text-white shadow-sm ring-2 ring-white ${
              isAdmin ? 'bg-amber-600' : 'bg-teal-600'
            }`}>
              {user?.fullName?.charAt(0) || 'U'}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
