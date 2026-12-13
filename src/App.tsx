import React, { useCallback, useEffect, useState } from 'react';
import { AdminConsole } from './components/AdminConsole';
import { LandingPortal } from './components/LandingPortal';
import { StudentWorkspace } from './components/StudentWorkspace';
import { VerificationLockView } from './components/VerificationLockView';
import type { College, NotificationItem, UserAccount } from './shared/types';
import { apiFetch } from './utils/api';

interface DirectoryResponse {
  colleges: College[];
  demoAccounts: {
    id: string;
    fullName: string;
    username: string;
    role: UserAccount['role'];
    collegeId: string;
    verificationStatus: UserAccount['verificationStatus'];
    programmeId: string;
    admissionYear: number;
    semester: number;
  }[];
}

const SESSION_STORAGE_KEY = 'duconnect_active_user_id';

export default function App() {
  const [directory, setDirectory] = useState<DirectoryResponse | null>(null);
  const [activeUser, setActiveUser] = useState<UserAccount | null>(null);
  const [activeCollege, setActiveCollege] = useState<College | undefined>(undefined);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [bootstrapping, setBootstrapping] = useState(true);

  const loadDirectory = useCallback(async () => {
    const dir = await apiFetch<DirectoryResponse>('/api/directory');
    setDirectory(dir);
    return dir;
  }, []);

  const restoreSession = useCallback(async (userId: string) => {
    try {
      const me = await apiFetch<{
        user: UserAccount;
        college?: College;
        notifications: NotificationItem[];
      }>('/api/me', { userId });
      setActiveUser(me.user);
      setActiveCollege(me.college);
      setNotifications(me.notifications || []);
      localStorage.setItem(SESSION_STORAGE_KEY, me.user.id);
    } catch {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      setActiveUser(null);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const dir = await loadDirectory();
        if (!mounted) return;
        const params = new URLSearchParams(window.location.search);
        const autostart = params.get('autostart') === '1';
        const savedId = localStorage.getItem(SESSION_STORAGE_KEY);

        if (autostart) {
          const targetId = savedId || 'u-aarav';
          await restoreSession(targetId);
        } else if (savedId) {
          await restoreSession(savedId);
        } else if (dir.colleges.length === 0) {
          setActiveUser(null);
        }
      } finally {
        if (mounted) setBootstrapping(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [loadDirectory, restoreSession]);

  async function handleAuthenticated(user: UserAccount) {
    await loadDirectory();
    await restoreSession(user.id);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }

  function handleLogout() {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    setActiveUser(null);
    setActiveCollege(undefined);
    setNotifications([]);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    loadDirectory();
  }

  function handleAccountDeleted() {
    handleLogout();
  }

  if (bootstrapping || !directory) {
    return (
      <div className="min-h-screen bg-[#F1F5F2] flex items-center justify-center p-6">
        <div className="text-sm font-medium text-[#17231D]/70">
          Loading DU Connect...
        </div>
      </div>
    );
  }

  if (!activeUser) {
    return (
      <LandingPortal
        colleges={directory.colleges}
        demoAccounts={directory.demoAccounts}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const isAdmin =
    activeUser.role === 'super_admin' ||
    activeUser.role === 'assistant_super_admin' ||
    activeUser.role === 'college_admin';

  if (isAdmin) {
    return <AdminConsole user={activeUser} onLogout={handleLogout} />;
  }

  const isApprovedInActiveCollege =
    activeUser.verificationStatus === 'Approved' &&
    (activeCollege?.status === 'Active' ||
      directory.colleges.find((c) => c.id === activeUser.collegeId)?.status === 'Active');

  if (!isApprovedInActiveCollege) {
    return (
      <VerificationLockView
        user={activeUser}
        college={
          activeCollege || directory.colleges.find((c) => c.id === activeUser.collegeId)
        }
        onUserUpdated={(u) => setActiveUser(u)}
        onAccountDeleted={handleAccountDeleted}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <StudentWorkspace
      user={activeUser}
      college={activeCollege || directory.colleges.find((c) => c.id === activeUser.collegeId)}
      notifications={notifications}
      onUserUpdated={(u) => setActiveUser(u)}
      onAccountDeleted={handleAccountDeleted}
      onRevoked={() => restoreSession(activeUser.id)}
      onLogout={handleLogout}
    />
  );
}
