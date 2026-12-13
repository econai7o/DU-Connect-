import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Building2,
  CheckCircle2,
  Crown,
  Database,
  FileCheck2,
  History,
  Lock,
  LogOut,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { calculateStorageEstimate, hasAdminCapability } from '../shared/accessControl';
import {
  ADMIN_CAPABILITY_META,
  MANDATORY_ACCEPTANCE_CRITERIA,
  MASTER_TRACKER_SECTIONS,
  getProgrammeById,
} from '../shared/catalog';
import type {
  AcademicResource,
  AdminCapabilityKey,
  AssistantSuperAdminConfig,
  AuditLogEntry,
  College,
  CollegeFeatureConfig,
  Post,
  ReportRecord,
  UserAccount,
  VerificationStatus,
} from '../shared/types';
import { apiFetch, formatRelativeTime } from '../utils/api';
import { DuConnectLogo, SimulatedIdCard } from './BrandArtwork';

type AdminSection =
  | 'overview'
  | 'verification'
  | 'assistants'
  | 'colleges'
  | 'moderation'
  | 'audit'
  | 'qa';

interface AdminBootstrapResponse {
  colleges: College[];
  users: UserAccount[];
  assistants: AssistantSuperAdminConfig[];
  reports: ReportRecord[];
  resources: AcademicResource[];
  posts: Post[];
  auditLogs: AuditLogEntry[];
  trackerChecks: Record<string, boolean>;
  acceptanceChecks: Record<string, boolean>;
}

interface AdminConsoleProps {
  user: UserAccount;
  onLogout: () => void;
}

export function AdminConsole({ user, onLogout }: AdminConsoleProps) {
  const [mfaVerified, setMfaVerified] = useState(false);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaError, setMfaError] = useState('');

  const [section, setSection] = useState<AdminSection>('overview');
  const [data, setData] = useState<AdminBootstrapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Verification Centre State
  const [verFilter, setVerFilter] = useState<'All' | VerificationStatus>('All');
  const [selectedApplicantId, setSelectedApplicantId] = useState<string | null>(null);
  const [decisionReason, setDecisionReason] = useState('');

  // Assistant Super Admin State
  const [selectedAsaId, setSelectedAsaId] = useState<string>('');
  const [newAsaName, setNewAsaName] = useState('');
  const [newAsaRole, setNewAsaRole] = useState('');

  // Moderation reason
  const [modReason, setModReason] = useState('');

  // Interactive Storage Estimator State (Blueprint Page 35)
  const [estStudents, setEstStudents] = useState(100);
  const [estPhotosPerMonth, setEstPhotosPerMonth] = useState(10);
  const [estAvgPhotoKb, setEstAvgPhotoKb] = useState(250);
  const [estViewsPerPhoto, setEstViewsPerPhoto] = useState(20);
  const [estIdSizeKb, setEstIdSizeKb] = useState(500);

  const loadAdminData = useCallback(async () => {
    try {
      const res = await apiFetch<AdminBootstrapResponse>('/api/admin/bootstrap', {
        userId: user.id,
      });
      setData(res);
      if (!selectedApplicantId) {
        const firstStudent =
          res.users.find((u) => u.role === 'student' && u.verificationStatus === 'Pending') ||
          res.users.find((u) => u.role === 'student');
        if (firstStudent) setSelectedApplicantId(firstStudent.id);
      }
      if (!selectedAsaId && res.assistants.length > 0) {
        setSelectedAsaId(res.assistants[0].id);
      }
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  }, [user.id, selectedApplicantId, selectedAsaId]);

  useEffect(() => {
    if (mfaVerified) {
      loadAdminData();
    }
  }, [mfaVerified, loadAdminData]);

  const storageEstimate = useMemo(
    () =>
      calculateStorageEstimate({
        students: estStudents,
        monthlyPhotosPerStudent: estPhotosPerMonth,
        averagePhotoSizeKb: estAvgPhotoKb,
        viewsPerNewPhoto: estViewsPerPhoto,
        averageCompressedIdKb: estIdSizeKb,
      }),
    [estStudents, estPhotosPerMonth, estAvgPhotoKb, estViewsPerPhoto, estIdSizeKb]
  );

  function handleVerifyMfa(e: React.FormEvent) {
    e.preventDefault();
    if (mfaCode.trim() !== '123456') {
      setMfaError('Enter valid 6-digit MFA code (pilot code: 123456).');
      return;
    }
    setMfaError('');
    setMfaVerified(true);
  }

  async function handleVerificationDecision(targetId: string, nextStatus: VerificationStatus) {
    setError('');
    setNotice('');
    if (!decisionReason.trim()) {
      setError('Enter a clear reason before recording a verification decision.');
      return;
    }
    try {
      await apiFetch(`/api/admin/verification/${targetId}/decision`, {
        method: 'POST',
        userId: user.id,
        body: JSON.stringify({ nextStatus, reason: decisionReason }),
      });
      setDecisionReason('');
      setNotice(`Application updated to ${nextStatus} and logged in audit trail.`);
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Decision failed.');
    }
  }

  async function handleCreateAsa(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await apiFetch<{ assistant: AssistantSuperAdminConfig }>(
        '/api/admin/assistants',
        {
          method: 'POST',
          userId: user.id,
          body: JSON.stringify({
            fullName: newAsaName,
            responsibility: newAsaRole,
            authorityScope: 'cvs_only',
          }),
        }
      );
      setNewAsaName('');
      setNewAsaRole('');
      setSelectedAsaId(res.assistant.id);
      setNotice(`${res.assistant.label} appointed with 0/16 initial permissions.`);
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not appoint Assistant Super Admin.');
    }
  }

  async function handleUpdateAsa(
    asa: AssistantSuperAdminConfig,
    patch: Partial<AssistantSuperAdminConfig> & { revokeAll?: boolean }
  ) {
    setError('');
    setNotice('');
    try {
      await apiFetch(`/api/admin/assistants/${asa.id}`, {
        method: 'PATCH',
        userId: user.id,
        body: JSON.stringify(patch),
      });
      setNotice(
        patch.revokeAll
          ? `Revoked all access for ${asa.label}.`
          : `Updated permissions for ${asa.label}.`
      );
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update assistant permissions.');
    }
  }

  async function handleToggleCollegeStatus(college: College) {
    setError('');
    try {
      const nextStatus = college.status === 'Active' ? 'Inactive' : 'Active';
      await apiFetch(`/api/admin/colleges/${college.id}`, {
        method: 'PATCH',
        userId: user.id,
        body: JSON.stringify({
          status: nextStatus,
          registrationOpen: nextStatus === 'Active',
        }),
      });
      setNotice(`${college.shortName} set to ${nextStatus}.`);
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update college.');
    }
  }

  async function handleToggleCollegeFeature(
    college: College,
    featureKey: keyof CollegeFeatureConfig
  ) {
    setError('');
    try {
      await apiFetch(`/api/admin/colleges/${college.id}`, {
        method: 'PATCH',
        userId: user.id,
        body: JSON.stringify({
          features: {
            ...college.features,
            [featureKey]: !college.features[featureKey],
          },
        }),
      });
      setNotice(`Updated ${featureKey} for ${college.shortName}.`);
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update feature.');
    }
  }

  async function handleResolveReport(reportId: string, status: ReportRecord['status']) {
    setError('');
    try {
      await apiFetch(`/api/admin/reports/${reportId}/resolve`, {
        method: 'POST',
        userId: user.id,
        body: JSON.stringify({
          status,
          resolutionNote: modReason || `Marked ${status} by administrator.`,
        }),
      });
      setModReason('');
      setNotice(`Report resolved as ${status}.`);
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resolve report.');
    }
  }

  async function handleModeratePost(postId: string, hide: boolean) {
    setError('');
    if (!modReason.trim()) {
      setError('Enter a moderation reason first.');
      return;
    }
    try {
      await apiFetch(`/api/admin/posts/${postId}/moderate`, {
        method: 'POST',
        userId: user.id,
        body: JSON.stringify({ hide, reason: modReason }),
      });
      setModReason('');
      setNotice(hide ? 'Post hidden from campus feed.' : 'Post restored to campus feed.');
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Moderation failed.');
    }
  }

  async function handleResourceDecision(resourceId: string, action: 'approve' | 'remove') {
    await apiFetch(`/api/admin/resources/${resourceId}/decision`, {
      method: 'POST',
      userId: user.id,
      body: JSON.stringify({ action }),
    });
    setNotice(action === 'approve' ? 'Resource approved.' : 'Resource removed.');
    await loadAdminData();
  }

  async function handleBackupAction(endpoint: 'backup' | 'rollback' | 'reset-demo') {
    setError('');
    try {
      await apiFetch(`/api/admin/${endpoint}`, { method: 'POST', userId: user.id });
      setNotice(
        endpoint === 'backup'
          ? 'Point-in-time backup snapshot saved.'
          : endpoint === 'rollback'
            ? 'Platform rolled back to saved backup snapshot.'
            : 'Demo seed restored.'
      );
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'System action failed.');
    }
  }

  async function handleToggleChecklist(
    kind: 'trackerChecks' | 'acceptanceChecks',
    key: string
  ) {
    if (!data) return;
    const next = { ...data[kind], [key]: !data[kind][key] };
    setData({ ...data, [kind]: next });
    await apiFetch('/api/admin/checklists', {
      method: 'POST',
      userId: user.id,
      body: JSON.stringify({ [kind]: next }),
    });
  }

  // Mandatory Admin MFA Screen
  if (!mfaVerified) {
    return (
      <div className="min-h-screen bg-[#F1F5F2] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-[#17231D]/10 max-w-md w-full p-7 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <DuConnectLogo size={28} />
              <span className="font-display font-bold text-base">DU Connect Governance</span>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="text-xs font-medium text-[#17231D]/65 hover:text-[#17231D]"
            >
              Exit
            </button>
          </div>

          <div className="p-4 rounded-xl bg-[#17231D] text-white space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-300">
              <Lock className="w-3.5 h-3.5" />
              MANDATORY ADMIN MFA
            </div>
            <div className="font-display font-semibold text-base">{user.fullName}</div>
            <div className="text-xs text-white/70">
              Role: {user.role.replace(/_/g, ' ')} · Scope:{' '}
              {user.role === 'super_admin' ? 'Global Platform Owner' : user.collegeId.toUpperCase()}
            </div>
          </div>

          <form onSubmit={handleVerifyMfa} className="space-y-4">
            <div>
              <label htmlFor="admin-mfa-code" className="block text-sm font-medium mb-1.5">
                Authenticator 6-Digit Code
              </label>
              <input
                id="admin-mfa-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                placeholder="123456"
                className="w-full h-11 px-3.5 rounded-xl border border-[#17231D]/15 font-mono text-base tracking-widest focus:outline-none focus:border-[#0B7930]"
              />
              <p className="text-[11px] text-[#17231D]/55 mt-1.5">
                Pilot authenticator code: <span className="font-mono font-semibold">123456</span>
              </p>
            </div>
            {mfaError && <p className="text-xs text-red-700">{mfaError}</p>}
            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-[#0B7930] hover:bg-[#104832] text-white text-sm font-semibold"
            >
              Verify MFA & Enter Console
            </button>
          </form>
        </div>
      </div>
    );
  }

  const students = data?.users.filter((u) => u.role === 'student') || [];
  const filteredStudents = students.filter((s) =>
    verFilter === 'All' ? true : s.verificationStatus === verFilter
  );
  const selectedApplicant =
    students.find((s) => s.id === selectedApplicantId) || filteredStudents[0] || null;
  const selectedAsa =
    data?.assistants.find((a) => a.id === selectedAsaId) || data?.assistants[0] || null;

  const canManageAsas = user.role === 'super_admin';
  const canVerifyApps =
    data &&
    hasAdminCapability(
      user,
      'approve_reject_apps',
      selectedApplicant?.collegeId || user.collegeId,
      data.assistants
    );

  const totalTrackerItems = MASTER_TRACKER_SECTIONS.reduce((acc, s) => acc + s.items.length, 0);
  const completedTrackerItems = Object.values(data?.trackerChecks || {}).filter(Boolean).length;
  const completedAcceptanceItems = Object.values(data?.acceptanceChecks || {}).filter(Boolean).length;

  const navLinks: {
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'overview', label: 'Overview & Hierarchy', icon: Crown },
    { id: 'verification', label: 'Verification Centre', icon: FileCheck2 },
    { id: 'assistants', label: 'Assistant Super Admins', icon: ShieldCheck },
    { id: 'colleges', label: 'Colleges & Features', icon: Building2 },
    { id: 'moderation', label: 'Moderation & Resources', icon: ShieldAlert },
    { id: 'audit', label: 'Audit Logs & Storage', icon: History },
    { id: 'qa', label: `Tracker & QA (${completedAcceptanceItems}/24)`, icon: Activity },
  ];

  return (
    <div className="min-h-screen bg-[#F1F5F2] text-[#17231D] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 du-glass-surface border-b border-[#17231D]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <DuConnectLogo size={26} />
            <div className="min-w-0">
              <div className="font-display font-bold text-sm truncate">
                DU Connect · {user.role === 'super_admin' ? 'Super Admin Console' : 'Admin Console'}
              </div>
              <div className="text-[11px] text-[#17231D]/60 truncate">
                {user.fullName} · MFA Verified
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#17231D]/15 bg-white text-xs font-semibold min-h-[40px]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Exit Console
          </button>
        </div>
      </header>

      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3 bg-white rounded-2xl border border-[#17231D]/10 p-2.5 flex lg:flex-col gap-1 overflow-x-auto">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`px-3.5 py-2.5 rounded-xl flex items-center gap-2.5 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[42px] ${
                  active
                    ? 'bg-[#17231D] text-white'
                    : 'text-[#17231D]/75 hover:bg-[#F1F5F2]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Main Workspace */}
        <main className="lg:col-span-9 space-y-5 min-w-0">
          {notice && (
            <div className="p-3.5 rounded-xl bg-white border border-[#0B7930]/35 text-xs text-[#104832] font-medium">
              {notice}
            </div>
          )}
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
              {error}
            </div>
          )}

          {loading || !data ? (
            <div className="bg-white rounded-2xl border border-[#17231D]/10 p-8 text-sm text-[#17231D]/60">
              Loading governance workspace...
            </div>
          ) : (
            <>
              {/* 1. OVERVIEW & POWER HIERARCHY */}
              {section === 'overview' && (
                <div className="space-y-5">
                  <section className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                    {[
                      {
                        label: 'Pending Verification',
                        val: students.filter(
                          (s) => s.verificationStatus === 'Pending' || s.verificationStatus === 'Under Review'
                        ).length,
                      },
                      {
                        label: 'Approved Students',
                        val: students.filter((s) => s.verificationStatus === 'Approved').length,
                      },
                      {
                        label: 'Assistant SAs (Max 5)',
                        val: `${data.assistants.length}/5`,
                      },
                      {
                        label: 'Active Colleges',
                        val: `${data.colleges.filter((c) => c.status === 'Active').length}/${data.colleges.length}`,
                      },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="bg-white rounded-2xl border border-[#17231D]/10 p-4"
                      >
                        <div className="text-xs text-[#17231D]/60">{stat.label}</div>
                        <div className="font-display font-bold text-2xl text-[#17231D] mt-1 tabular-nums">
                          {stat.val}
                        </div>
                      </div>
                    ))}
                  </section>

                  <section className="bg-[#17231D] text-white rounded-2xl p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-mono text-emerald-300">
                          ADMINISTRATIVE POWER HIERARCHY
                        </div>
                        <h1 className="font-display font-bold text-xl mt-1">
                          One Founder · Up to 5 Assistant Super Admins · College-Scoped Admins
                        </h1>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
                      <div className="p-3.5 rounded-xl bg-white/8 border border-white/12">
                        <div className="font-semibold text-emerald-300">1. Super Admin</div>
                        <p className="text-white/75 mt-1">
                          Founder control over colleges, ASA delegation, reversals, and justified investigations.
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-white/8 border border-white/12">
                        <div className="font-semibold text-white">2. Assistant Super Admins</div>
                        <p className="text-white/75 mt-1">
                          Max 5 positions. Zero default powers; cannot self-promote or appoint other ASAs.
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-white/8 border border-white/12">
                        <div className="font-semibold text-white">3. College Admin & Future Roles</div>
                        <p className="text-white/75 mt-1">
                          Own-college verification & moderation. Principal, HOD, Teacher, and Staff reserved for Phase 1.2.
                        </p>
                      </div>
                    </div>
                  </section>

                  {user.role === 'super_admin' && (
                    <section className="bg-white rounded-2xl border border-[#17231D]/10 p-5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="font-display font-semibold text-base">
                          Backup, Rollback & Demo Controls
                        </h2>
                        <p className="text-xs text-[#17231D]/60 mt-0.5">
                          Create a point-in-time snapshot or restore the platform to a verified backup state.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleBackupAction('backup')}
                          className="h-10 px-3.5 rounded-xl bg-[#0B7930] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Save className="w-3.5 h-3.5" /> Save Backup
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBackupAction('rollback')}
                          className="h-10 px-3.5 rounded-xl border border-[#17231D]/15 text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Rollback Snapshot
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBackupAction('reset-demo')}
                          className="h-10 px-3.5 rounded-xl border border-red-200 text-red-700 text-xs font-semibold"
                        >
                          Reset Demo Seed
                        </button>
                      </div>
                    </section>
                  )}
                </div>
              )}

              {/* 2. VERIFICATION CENTRE (Blueprint Page 26) */}
              {section === 'verification' && (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                  <div className="md:col-span-5 bg-white rounded-2xl border border-[#17231D]/10 overflow-hidden">
                    <div className="p-4 border-b border-[#17231D]/8 space-y-2.5">
                      <h1 className="font-display font-bold text-base">Verification Queue</h1>
                      <select
                        aria-label="Filter applications by status"
                        value={verFilter}
                        onChange={(e) => setVerFilter(e.target.value as 'All' | VerificationStatus)}
                        className="w-full h-10 px-3 rounded-xl border border-[#17231D]/15 text-xs bg-white"
                      >
                        {[
                          'All',
                          'Pending',
                          'Under Review',
                          'Correction Required',
                          'Approved',
                          'Rejected',
                          'Suspended',
                          'Expired',
                        ].map((st) => (
                          <option key={st} value={st}>
                            Status: {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="divide-y divide-[#17231D]/8 max-h-[520px] overflow-y-auto">
                      {filteredStudents.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSelectedApplicantId(s.id)}
                          className={`w-full p-3.5 text-left transition-colors ${
                            selectedApplicant?.id === s.id ? 'bg-[#F1F5F2]' : 'hover:bg-[#F1F5F2]/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm truncate">{s.fullName}</span>
                            <span className="text-[11px] font-medium text-[#0B7930] shrink-0">
                              {s.verificationStatus}
                            </span>
                          </div>
                          <div className="text-xs text-[#17231D]/60 truncate mt-0.5">
                            @{s.username} · {s.collegeId.toUpperCase()} · Batch {s.admissionYear}
                          </div>
                        </button>
                      ))}
                      {filteredStudents.length === 0 && (
                        <p className="p-6 text-center text-xs text-[#17231D]/60">
                          No applications match this status.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="md:col-span-7 bg-white rounded-2xl border border-[#17231D]/10 p-5 sm:p-6 space-y-5">
                    {selectedApplicant ? (
                      <>
                        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#17231D]/8">
                          <div>
                            <div className="text-xs text-[#17231D]/60">
                              {selectedApplicant.collegeId.toUpperCase()} · Batch{' '}
                              {selectedApplicant.admissionYear} · Sem {selectedApplicant.semester}
                            </div>
                            <h2 className="font-display font-bold text-xl mt-0.5">
                              {selectedApplicant.fullName}
                            </h2>
                            <div className="text-xs text-[#17231D]/70 mt-1">
                              {getProgrammeById(selectedApplicant.programmeId)?.name}
                            </div>
                            {selectedApplicant.rollNumber && (
                              <div className="text-xs font-mono text-[#104832] mt-1">
                                Roll: {selectedApplicant.rollNumber} · Email: {selectedApplicant.email}
                              </div>
                            )}
                          </div>
                          <div className="text-right">
                            <div className="text-xs text-[#17231D]/55">Campus Access</div>
                            <div
                              className={`text-sm font-bold ${
                                selectedApplicant.verificationStatus === 'Approved'
                                  ? 'text-[#0B7930]'
                                  : 'text-red-700'
                              }`}
                            >
                              {selectedApplicant.verificationStatus === 'Approved'
                                ? 'Allowed'
                                : 'Not Allowed'}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <SimulatedIdCard
                            side="front"
                            fullName={selectedApplicant.fullName}
                            rollNumber={selectedApplicant.rollNumber || 'PRIVATE'}
                            programmeName={
                              getProgrammeById(selectedApplicant.programmeId)?.name || 'CVS'
                            }
                            admissionYear={selectedApplicant.admissionYear}
                            previewUrl={selectedApplicant.idFrontPreview}
                          />
                          <SimulatedIdCard
                            side="back"
                            fullName={selectedApplicant.fullName}
                            rollNumber={selectedApplicant.rollNumber || 'PRIVATE'}
                            programmeName={
                              getProgrammeById(selectedApplicant.programmeId)?.name || 'CVS'
                            }
                            admissionYear={selectedApplicant.admissionYear}
                            previewUrl={selectedApplicant.idBackPreview}
                          />
                        </div>

                        <div className="space-y-3 pt-2">
                          <label htmlFor="ver-reason" className="block text-xs font-semibold">
                            Decision Reason (Mandatory & Audited)
                          </label>
                          <input
                            id="ver-reason"
                            type="text"
                            value={decisionReason}
                            onChange={(e) => setDecisionReason(e.target.value)}
                            placeholder="Enter reason for this decision..."
                            className="w-full h-11 px-3.5 rounded-xl border border-[#17231D]/15 text-sm"
                          />

                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            <button
                              type="button"
                              disabled={!canVerifyApps}
                              onClick={() =>
                                handleVerificationDecision(selectedApplicant.id, 'Approved')
                              }
                              className="h-10 rounded-xl bg-[#0B7930] hover:bg-[#104832] text-white text-xs font-semibold disabled:opacity-40"
                            >
                              Approve / Allow
                            </button>
                            <button
                              type="button"
                              disabled={!canVerifyApps}
                              onClick={() =>
                                handleVerificationDecision(selectedApplicant.id, 'Rejected')
                              }
                              className="h-10 rounded-xl border border-red-300 text-red-700 hover:bg-red-50 text-xs font-semibold disabled:opacity-40"
                            >
                              Reject / Revoke
                            </button>
                            <button
                              type="button"
                              disabled={!canVerifyApps}
                              onClick={() =>
                                handleVerificationDecision(
                                  selectedApplicant.id,
                                  'Correction Required'
                                )
                              }
                              className="h-10 rounded-xl border border-[#17231D]/15 hover:bg-[#F1F5F2] text-xs font-semibold disabled:opacity-40"
                            >
                              Request Correction
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleVerificationDecision(selectedApplicant.id, 'Suspended')
                              }
                              className="h-10 rounded-xl border border-red-300 text-red-700 hover:bg-red-50 text-xs font-semibold"
                            >
                              Suspend Access
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleVerificationDecision(selectedApplicant.id, 'Under Review')
                              }
                              className="h-10 rounded-xl border border-[#17231D]/15 hover:bg-[#F1F5F2] text-xs font-semibold"
                            >
                              Re-review
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleVerificationDecision(selectedApplicant.id, 'Expired')
                              }
                              className="h-10 rounded-xl border border-[#17231D]/15 hover:bg-[#F1F5F2] text-xs font-semibold"
                            >
                              Expire Membership
                            </button>
                          </div>
                        </div>

                        <div className="pt-4 border-t border-[#17231D]/8 space-y-2">
                          <h3 className="text-xs font-semibold text-[#17231D]/70">
                            Decision History ({selectedApplicant.decisionHistory.length})
                          </h3>
                          {selectedApplicant.decisionHistory.map((d) => (
                            <div
                              key={d.id}
                              className="text-xs p-2.5 rounded-xl bg-[#F1F5F2] flex flex-wrap items-center justify-between gap-2"
                            >
                              <span>
                                <strong>{d.fromStatus}</strong> → <strong>{d.toStatus}</strong> ·{' '}
                                {d.reason} ({d.actorName})
                              </span>
                              <span className="text-[#17231D]/55">
                                {formatRelativeTime(d.timestamp)}
                              </span>
                            </div>
                          ))}
                          {selectedApplicant.decisionHistory.length === 0 && (
                            <p className="text-xs text-[#17231D]/55">No decisions recorded yet.</p>
                          )}
                        </div>
                      </>
                    ) : (
                      <p className="text-sm text-[#17231D]/60">Select an application to inspect.</p>
                    )}
                  </div>
                </div>
              )}

              {/* 3. ASSISTANT SUPER ADMINS (Blueprint Page 23 — 5 cap & 16 capabilities) */}
              {section === 'assistants' && (
                <div className="space-y-5">
                  <section className="bg-white rounded-2xl border border-[#17231D]/10 p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h1 className="font-display font-bold text-xl">
                          Assistant Super Admin Control Centre
                        </h1>
                        <p className="text-xs text-[#17231D]/65 mt-0.5">
                          Maximum 5 Assistant Super Admins. Only Super Admin can appoint or modify capabilities.
                        </p>
                      </div>
                      <div className="font-mono text-sm font-bold text-[#0B7930] tabular-nums">
                        {data.assistants.length} / 5 Slots Used
                      </div>
                    </div>

                    {canManageAsas && (
                      <form
                        onSubmit={handleCreateAsa}
                        className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2"
                      >
                        <input
                          type="text"
                          value={newAsaName}
                          onChange={(e) => setNewAsaName(e.target.value)}
                          placeholder="Appointee name (e.g. Riya)"
                          className="h-10 px-3 rounded-xl border border-[#17231D]/15 text-xs"
                        />
                        <input
                          type="text"
                          value={newAsaRole}
                          onChange={(e) => setNewAsaRole(e.target.value)}
                          placeholder="Assigned scope (e.g. Tech Ops)"
                          className="h-10 px-3 rounded-xl border border-[#17231D]/15 text-xs"
                        />
                        <button
                          type="submit"
                          className="h-10 px-4 rounded-xl bg-[#0B7930] hover:bg-[#104832] text-white text-xs font-semibold"
                        >
                          + Appoint Assistant SA ({data.assistants.length}/5)
                        </button>
                      </form>
                    )}
                  </section>

                  {selectedAsa && (
                    <section className="bg-white rounded-2xl border border-[#17231D]/10 p-5 sm:p-6 space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label htmlFor="asa-select" className="block text-xs font-semibold mb-1">
                            Select Administrator
                          </label>
                          <select
                            id="asa-select"
                            value={selectedAsa.id}
                            onChange={(e) => setSelectedAsaId(e.target.value)}
                            className="w-full h-11 px-3 rounded-xl border border-[#17231D]/15 text-sm bg-white"
                          >
                            {data.assistants.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.label} — {a.suggestedResponsibility}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label htmlFor="asa-scope" className="block text-xs font-semibold mb-1">
                            Authority Scope
                          </label>
                          <select
                            id="asa-scope"
                            disabled={!canManageAsas}
                            value={selectedAsa.authorityScope}
                            onChange={(e) =>
                              handleUpdateAsa(selectedAsa, {
                                authorityScope: e.target.value as 'cvs_only' | 'all_colleges',
                              })
                            }
                            className="w-full h-11 px-3 rounded-xl border border-[#17231D]/15 text-sm bg-white disabled:opacity-60"
                          >
                            <option value="cvs_only">CVS only</option>
                            <option value="all_colleges">All active DU colleges</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 py-2 border-y border-[#17231D]/8">
                        <label className="inline-flex items-center gap-2.5 text-sm font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={!canManageAsas}
                            checked={selectedAsa.enabled}
                            onChange={(e) =>
                              handleUpdateAsa(selectedAsa, { enabled: e.target.checked })
                            }
                            className="w-4 h-4 accent-[#0B7930]"
                          />
                          Administrator enabled
                        </label>
                        <div className="text-xs font-mono font-semibold text-[#104832] tabular-nums">
                          Configured capabilities:{' '}
                          {Object.values(selectedAsa.capabilities).filter(Boolean).length}/16
                        </div>
                      </div>

                      {(['Management', 'Verification', 'Content & Safety', 'System'] as const).map(
                        (group) => (
                          <div key={group} className="space-y-2">
                            <h3 className="font-display font-semibold text-sm text-[#17231D]">
                              {group}
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {ADMIN_CAPABILITY_META.filter((m) => m.group === group).map(
                                (cap) => {
                                  const checked = Boolean(
                                    selectedAsa.capabilities[cap.key as AdminCapabilityKey]
                                  );
                                  return (
                                    <label
                                      key={cap.key}
                                      className="flex items-center gap-2.5 p-2.5 rounded-xl border border-[#17231D]/10 text-xs cursor-pointer hover:bg-[#F1F5F2]/60"
                                    >
                                      <input
                                        type="checkbox"
                                        disabled={!canManageAsas}
                                        checked={checked}
                                        onChange={(e) =>
                                          handleUpdateAsa(selectedAsa, {
                                            capabilities: {
                                              ...selectedAsa.capabilities,
                                              [cap.key]: e.target.checked,
                                            },
                                          })
                                        }
                                        className="w-4 h-4 accent-[#0B7930]"
                                      />
                                      <span>{cap.label}</span>
                                    </label>
                                  );
                                }
                              )}
                            </div>
                          </div>
                        )
                      )}

                      {canManageAsas && (
                        <button
                          type="button"
                          onClick={() => handleUpdateAsa(selectedAsa, { revokeAll: true })}
                          className="w-full h-11 rounded-xl border border-red-300 text-red-700 hover:bg-red-50 text-xs font-semibold"
                        >
                          Revoke All Access
                        </button>
                      )}
                    </section>
                  )}
                </div>
              )}

              {/* 4. COLLEGES & FEATURE CONFIGURATION */}
              {section === 'colleges' && (
                <section className="bg-white rounded-2xl border border-[#17231D]/10 divide-y divide-[#17231D]/8">
                  <div className="p-5 sm:p-6">
                    <h1 className="font-display font-bold text-xl">
                      DU Colleges & Feature Flags
                    </h1>
                    <p className="text-xs text-[#17231D]/65 mt-1">
                      Activate or deactivate isolated DU college networks and configure per-campus features without rebuilding.
                    </p>
                  </div>
                  {data.colleges.map((col) => (
                    <div key={col.id} className="p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="font-display font-bold text-base">
                            {col.name} ({col.shortName})
                          </div>
                          <div className="text-xs text-[#17231D]/60">
                            {col.campusZone} · Est. {col.establishedYear} · Status:{' '}
                            <strong>{col.status}</strong>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleCollegeStatus(col)}
                          className={`h-9 px-3.5 rounded-xl text-xs font-semibold ${
                            col.status === 'Active'
                              ? 'border border-red-200 text-red-700 hover:bg-red-50'
                              : 'bg-[#0B7930] text-white'
                          }`}
                        >
                          {col.status === 'Active' ? 'Deactivate College' : 'Activate College'}
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            ['socialFeed', 'Social Feed'],
                            ['messaging', '1:1 Messaging'],
                            ['resources', 'Academic Resources'],
                            ['campusQA', 'Campus Q&A'],
                            ['privateComplaints', 'Private Complaints'],
                            ['teacherModule', 'Teachers (Phase 1.2)'],
                          ] as [keyof CollegeFeatureConfig, string][]
                        ).map(([k, label]) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => handleToggleCollegeFeature(col, k)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                              col.features[k]
                                ? 'border-[#0B7930] bg-[#0B7930]/10 text-[#104832]'
                                : 'border-[#17231D]/12 text-[#17231D]/55'
                            }`}
                          >
                            {label}: {col.features[k] ? 'On' : 'Off'}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </section>
              )}

              {/* 5. MODERATION & ACADEMIC RESOURCES */}
              {section === 'moderation' && (
                <div className="space-y-5">
                  <section className="bg-white rounded-2xl border border-[#17231D]/10 p-5 space-y-3">
                    <h2 className="font-display font-bold text-lg">
                      Confidential Reports Queue ({data.reports.length})
                    </h2>
                    <input
                      type="text"
                      value={modReason}
                      onChange={(e) => setModReason(e.target.value)}
                      placeholder="Enter moderation/resolution reason..."
                      className="w-full h-10 px-3 rounded-xl border border-[#17231D]/15 text-xs"
                    />
                    <div className="divide-y divide-[#17231D]/8">
                      {data.reports.map((rep) => (
                        <div
                          key={rep.id}
                          className="py-3 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div>
                            <div className="text-xs text-[#17231D]/60">
                              {rep.targetType} · Status: {rep.status} ·{' '}
                              {formatRelativeTime(rep.createdAt)}
                            </div>
                            <div className="text-sm font-semibold">{rep.reason}</div>
                            <div className="text-xs text-[#17231D]/70">{rep.details}</div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleResolveReport(rep.id, 'Dismissed')}
                              className="h-9 px-3 rounded-lg border border-[#17231D]/15 text-xs"
                            >
                              Dismiss
                            </button>
                            <button
                              type="button"
                              onClick={() => handleResolveReport(rep.id, 'Hidden')}
                              className="h-9 px-3 rounded-lg bg-[#17231D] text-white text-xs font-semibold"
                            >
                              Hide Target
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="bg-white rounded-2xl border border-[#17231D]/10 p-5 space-y-3">
                    <h2 className="font-display font-bold text-lg">
                      Post Moderation ({data.posts.length})
                    </h2>
                    <div className="divide-y divide-[#17231D]/8">
                      {data.posts.slice(0, 6).map((p) => (
                        <div
                          key={p.id}
                          className="py-3 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs text-[#17231D]/60">
                              {p.tag} · {p.audience} ·{' '}
                              {p.hiddenByModerator ? 'Hidden' : 'Visible'}
                            </div>
                            <div className="text-xs text-[#17231D] truncate mt-0.5">{p.text}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleModeratePost(p.id, !p.hiddenByModerator)}
                            className="h-9 px-3 rounded-lg border border-[#17231D]/15 text-xs font-medium shrink-0"
                          >
                            {p.hiddenByModerator ? 'Restore Post' : 'Hide Post'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="bg-white rounded-2xl border border-[#17231D]/10 p-5 space-y-3">
                    <h2 className="font-display font-bold text-lg">
                      Resource Approval Queue
                    </h2>
                    <div className="divide-y divide-[#17231D]/8">
                      {data.resources.map((r) => (
                        <div
                          key={r.id}
                          className="py-3 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div>
                            <div className="text-xs font-mono text-[#104832]">
                              {r.paperCode} · {r.status}
                            </div>
                            <div className="text-sm font-semibold">{r.title}</div>
                          </div>
                          <div className="flex items-center gap-2">
                            {r.status !== 'Approved' && (
                              <button
                                type="button"
                                onClick={() => handleResourceDecision(r.id, 'approve')}
                                className="h-9 px-3 rounded-lg bg-[#0B7930] text-white text-xs font-semibold"
                              >
                                Approve Link
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleResourceDecision(r.id, 'remove')}
                              className="h-9 px-3 rounded-lg border border-red-200 text-red-700 text-xs"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              )}

              {/* 6. AUDIT LOGS & INTERACTIVE STORAGE ESTIMATOR */}
              {section === 'audit' && (
                <div className="space-y-5">
                  <section className="bg-white rounded-2xl border border-[#17231D]/10 p-5 sm:p-6 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h1 className="font-display font-bold text-xl">
                          Free-Tier Infrastructure & Storage Estimator
                        </h1>
                        <p className="text-xs text-[#17231D]/65 mt-0.5">
                          Target ₹0/month · 500 MB DB · 1 GB Storage · 5 GB Monthly Uncached Egress
                        </p>
                      </div>
                      <Database className="w-5 h-5 text-[#0B7930]" />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <label className="space-y-1.5">
                        <div className="flex justify-between">
                          <span>Students</span>
                          <span className="font-mono font-semibold tabular-nums">{estStudents}</span>
                        </div>
                        <input
                          type="range"
                          min={20}
                          max={1000}
                          step={10}
                          value={estStudents}
                          onChange={(e) => setEstStudents(Number(e.target.value))}
                          className="w-full accent-[#0B7930]"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <div className="flex justify-between">
                          <span>Monthly photos / student</span>
                          <span className="font-mono font-semibold tabular-nums">
                            {estPhotosPerMonth}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={30}
                          value={estPhotosPerMonth}
                          onChange={(e) => setEstPhotosPerMonth(Number(e.target.value))}
                          className="w-full accent-[#0B7930]"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <div className="flex justify-between">
                          <span>Avg compressed photo (KB)</span>
                          <span className="font-mono font-semibold tabular-nums">
                            {estAvgPhotoKb} KB
                          </span>
                        </div>
                        <input
                          type="range"
                          min={100}
                          max={500}
                          step={25}
                          value={estAvgPhotoKb}
                          onChange={(e) => setEstAvgPhotoKb(Number(e.target.value))}
                          className="w-full accent-[#0B7930]"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <div className="flex justify-between">
                          <span>Views per new photo</span>
                          <span className="font-mono font-semibold tabular-nums">
                            {estViewsPerPhoto}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={5}
                          max={100}
                          step={5}
                          value={estViewsPerPhoto}
                          onChange={(e) => setEstViewsPerPhoto(Number(e.target.value))}
                          className="w-full accent-[#0B7930]"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3.5 rounded-xl bg-[#F1F5F2]">
                        <div className="text-[11px] text-[#17231D]/60">New photo / mo</div>
                        <div className="font-mono font-bold text-lg tabular-nums mt-0.5">
                          {storageEstimate.newPhotoStorageGb.toFixed(2)} GB
                        </div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#F1F5F2]">
                        <div className="text-[11px] text-[#17231D]/60">Temp ID storage</div>
                        <div className="font-mono font-bold text-lg tabular-nums mt-0.5">
                          {storageEstimate.temporaryIdStorageGb.toFixed(2)} GB
                        </div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#F1F5F2]">
                        <div className="text-[11px] text-[#17231D]/60">Combined storage</div>
                        <div className="font-mono font-bold text-lg text-[#0B7930] tabular-nums mt-0.5">
                          {storageEstimate.combinedNewStorageGb.toFixed(2)} GB
                        </div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#F1F5F2]">
                        <div className="text-[11px] text-[#17231D]/60">Est. photo egress</div>
                        <div className="font-mono font-bold text-lg tabular-nums mt-0.5">
                          {storageEstimate.estimatedPhotoTransferGb.toFixed(2)} GB
                        </div>
                      </div>
                    </div>

                    <div className="text-xs text-[#17231D]/70 tabular-nums">
                      Storage utilization: <strong>{storageEstimate.storageAllowancePercent}%</strong> of 1 GB allowance · Egress utilization:{' '}
                      <strong>{storageEstimate.egressAllowancePercent}%</strong> of 5 GB allowance
                    </div>
                  </section>

                  <section className="bg-white rounded-2xl border border-[#17231D]/10 overflow-hidden">
                    <div className="p-5 border-b border-[#17231D]/8">
                      <h2 className="font-display font-bold text-lg">
                        Administrative Audit Trail ({data.auditLogs.length})
                      </h2>
                    </div>
                    <div className="divide-y divide-[#17231D]/8 max-h-[420px] overflow-y-auto">
                      {data.auditLogs.map((log) => (
                        <div
                          key={log.id}
                          className="p-4 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <span className="font-mono font-semibold text-[#104832]">
                              {log.action}
                            </span>{' '}
                            · <strong>{log.actorName}</strong> ({log.collegeScope})
                            <div className="text-[#17231D]/70 mt-0.5">{log.reason}</div>
                          </div>
                          <span className="font-mono text-[#17231D]/55">
                            {formatRelativeTime(log.timestamp)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              )}

              {/* 7. MASTER TRACKER & ACCEPTANCE TESTS (Blueprint Pages 38-40) */}
              {section === 'qa' && (
                <div className="space-y-5">
                  <section className="bg-white rounded-2xl border border-[#17231D]/10 p-5 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h1 className="font-display font-bold text-xl">
                          Mandatory Acceptance Criteria
                        </h1>
                        <p className="text-xs text-[#17231D]/65 mt-0.5">
                          All 24 security and functional checks from Part X of the blueprint.
                        </p>
                      </div>
                      <span className="font-mono text-sm font-bold text-[#0B7930] tabular-nums">
                        {completedAcceptanceItems}/24
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {MANDATORY_ACCEPTANCE_CRITERIA.map((item, idx) => {
                        const key = `acc-${idx}`;
                        const checked = Boolean(data.acceptanceChecks[key]);
                        return (
                          <label
                            key={key}
                            className="flex items-start gap-2.5 p-2.5 rounded-xl border border-[#17231D]/10 text-xs cursor-pointer hover:bg-[#F1F5F2]/60"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleChecklist('acceptanceChecks', key)}
                              className="w-4 h-4 mt-0.5 accent-[#0B7930] shrink-0"
                            />
                            <span>{item}</span>
                          </label>
                        );
                      })}
                    </div>
                  </section>

                  <section className="bg-white rounded-2xl border border-[#17231D]/10 p-5 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display font-bold text-lg">
                        Master Development Tracker
                      </h2>
                      <span className="font-mono text-sm font-bold text-[#104832] tabular-nums">
                        {completedTrackerItems}/{totalTrackerItems}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {MASTER_TRACKER_SECTIONS.map((sec) => (
                        <div
                          key={sec.id}
                          className="p-4 rounded-xl border border-[#17231D]/10 space-y-2"
                        >
                          <h3 className="font-display font-semibold text-sm">{sec.title}</h3>
                          {sec.items.map((item) => {
                            const key = `${sec.id}-${item}`;
                            const checked = Boolean(data.trackerChecks[key]);
                            return (
                              <label
                                key={key}
                                className="flex items-center gap-2 text-xs cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => handleToggleChecklist('trackerChecks', key)}
                                  className="w-3.5 h-3.5 accent-[#0B7930]"
                                />
                                <span className={checked ? 'line-through text-[#17231D]/50' : ''}>
                                  {item}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
