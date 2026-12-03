import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { Login } from './components/auth/Login';
import { ForcePasswordChange } from './components/auth/ForcePasswordChange';
import { Sidebar, NavTab } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { AdminDashboard } from './components/dashboard/AdminDashboard';
import { TechnicianDashboard } from './components/dashboard/TechnicianDashboard';
import { AssetList } from './components/assets/AssetList';
import { AssetFormModal } from './components/assets/AssetFormModal';
import { MaintenanceList } from './components/maintenance/MaintenanceList';
import { MaintenanceFormModal } from './components/maintenance/MaintenanceFormModal';
import { MaintenanceDetailModal } from './components/maintenance/MaintenanceDetailModal';
import { UserManagement } from './components/users/UserManagement';
import { UserFormModal } from './components/users/UserFormModal';
import { AuditLogs } from './components/audit/AuditLogs';
import { BackupManagement } from './components/backup/BackupManagement';
import { MyAccount } from './components/account/MyAccount';
import { DatabaseInfoModal } from './components/common/DatabaseInfoModal';
import type { Asset } from './types';

function MainApp() {
  const { user, loading, isAdmin } = useAuth();
  const [currentTab, setCurrentTab] = useState<NavTab>('dashboard');
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(
    () => localStorage.getItem('labtrack-theme') === 'dark'
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
    document.documentElement.style.colorScheme = isDarkMode ? 'dark' : 'light';
    localStorage.setItem('labtrack-theme', isDarkMode ? 'dark' : 'light');
  }, [isDarkMode]);

  // Global Modals State
  const [isDbModalOpen, setIsDbModalOpen] = useState(false);
  const [isAddAssetOpen, setIsAddAssetOpen] = useState(false);
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [isReportIssueOpen, setIsReportIssueOpen] = useState(false);
  const [preselectedAsset, setPreselectedAsset] = useState<Asset | null>(null);
  const [selectedRecordId, setSelectedRecordId] = useState<number | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white">
        <div className="w-12 h-12 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
        <div className="text-sm font-semibold tracking-wide text-slate-300 mt-4">Initializing LabTrack...</div>
        <div className="text-xs text-slate-500 mt-1">Verifying persistent session credentials</div>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  if (user.mustChangePassword) {
    return <ForcePasswordChange />;
  }

  // Ensure technicians cannot open admin-only tabs
  const activeTab: NavTab =
    !isAdmin && ['users', 'audit', 'backup'].includes(currentTab)
      ? 'dashboard'
      : currentTab;

  const handleOpenReportIssueWithAsset = (asset: Asset) => {
    setPreselectedAsset(asset);
    setIsReportIssueOpen(true);
  };

  return (
    <div className="app-shell min-h-screen flex">
      {/* Sidebar (Desktop fixed + Mobile drawer) */}
      <Sidebar
        currentTab={activeTab}
        onSelectTab={setCurrentTab}
        isOpenMobile={isMobileNavOpen}
        onCloseMobile={() => setIsMobileNavOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        <Header
          currentTab={activeTab}
          onOpenMobile={() => setIsMobileNavOpen(true)}
          onOpenDbModal={() => setIsDbModalOpen(true)}
          isDarkMode={isDarkMode}
          onToggleDarkMode={() => setIsDarkMode((darkMode) => !darkMode)}
        />

        <main className="flex-1 pb-16">
          {activeTab === 'dashboard' && (
            isAdmin ? (
              <AdminDashboard
                onNavigate={setCurrentTab}
                onOpenAddAsset={() => setIsAddAssetOpen(true)}
                onOpenAddUser={() => setIsAddUserOpen(true)}
              />
            ) : (
              <TechnicianDashboard
                onNavigate={setCurrentTab}
                onOpenReportIssue={() => {
                  setPreselectedAsset(null);
                  setIsReportIssueOpen(true);
                }}
                onSelectMaintenanceRecord={(recId) => setSelectedRecordId(recId)}
              />
            )
          )}

          {activeTab === 'assets' && (
            <AssetList onOpenReportIssue={handleOpenReportIssueWithAsset} />
          )}

          {activeTab === 'maintenance' && (
            <MaintenanceList />
          )}

          {activeTab === 'users' && isAdmin && (
            <UserManagement />
          )}

          {activeTab === 'audit' && isAdmin && (
            <AuditLogs />
          )}

          {activeTab === 'backup' && isAdmin && (
            <BackupManagement />
          )}

          {activeTab === 'account' && (
            <MyAccount />
          )}
        </main>
      </div>

      {/* Global Modals */}
      <DatabaseInfoModal
        isOpen={isDbModalOpen}
        onClose={() => setIsDbModalOpen(false)}
        onRefreshData={() => window.location.reload()}
      />

      <AssetFormModal
        isOpen={isAddAssetOpen}
        onClose={() => setIsAddAssetOpen(false)}
        onSuccess={() => {
          // If on assets tab, page will refresh via state
          setCurrentTab('assets');
        }}
      />

      <UserFormModal
        isOpen={isAddUserOpen}
        onClose={() => setIsAddUserOpen(false)}
        onSuccess={() => {
          setCurrentTab('users');
        }}
      />

      <MaintenanceFormModal
        isOpen={isReportIssueOpen}
        onClose={() => {
          setIsReportIssueOpen(false);
          setPreselectedAsset(null);
        }}
        preselectedAsset={preselectedAsset}
        onSuccess={(newId) => {
          if (newId) {
            setSelectedRecordId(newId);
          }
          setCurrentTab('maintenance');
        }}
      />

      <MaintenanceDetailModal
        recordId={selectedRecordId}
        isOpen={Boolean(selectedRecordId)}
        onClose={() => setSelectedRecordId(null)}
        onRefresh={() => {}}
      />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <MainApp />
      </AuthProvider>
    </ToastProvider>
  );
}
