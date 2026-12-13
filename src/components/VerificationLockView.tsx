import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  Lock,
  LogOut,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { CVS_PROGRAMMES, getProgrammeById } from '../shared/catalog';
import type { College, UserAccount } from '../shared/types';
import { apiFetch, formatRelativeTime } from '../utils/api';
import { DuConnectLogo } from './BrandArtwork';

interface VerificationLockViewProps {
  user: UserAccount;
  college?: College;
  onUserUpdated: (user: UserAccount) => void;
  onAccountDeleted: () => void;
  onLogout: () => void;
}

const ACCESS_TABLE = [
  { feature: 'Login & View Application Status', pending: true, approved: true },
  { feature: 'Verification Support & Corrections', pending: true, approved: true },
  { feature: 'View Campus or Following Posts', pending: false, approved: true },
  { feature: 'Student Search & Follow Requests', pending: false, approved: true },
  { feature: 'Create Posts, Likes & Comments', pending: false, approved: true },
  { feature: 'One-to-One Messaging & Resources', pending: false, approved: true },
  { feature: 'Account Deletion', pending: true, approved: true },
];

export function VerificationLockView({
  user,
  college,
  onUserUpdated,
  onAccountDeleted,
  onLogout,
}: VerificationLockViewProps) {
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showCorrectionForm, setShowCorrectionForm] = useState(
    user.verificationStatus === 'Correction Required'
  );
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const [fullName, setFullName] = useState(user.fullName);
  const [rollNumber, setRollNumber] = useState(user.rollNumber);
  const [programmeId, setProgrammeId] = useState(user.programmeId);
  const [supportMessage, setSupportMessage] = useState('');
  const [supportSent, setSupportSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const programme = getProgrammeById(user.programmeId);

  const isSuspendedOrRejected =
    user.verificationStatus === 'Suspended' ||
    user.verificationStatus === 'Rejected' ||
    user.verificationStatus === 'Expired';

  async function handleResubmitCorrection(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiFetch<{ user: UserAccount }>('/api/me/verification-resubmit', {
        method: 'PATCH',
        userId: user.id,
        body: JSON.stringify({ fullName, rollNumber, programmeId }),
      });
      onUserUpdated(res.user);
      setShowCorrectionForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit correction.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSendVerificationSupport(e: React.FormEvent) {
    e.preventDefault();
    if (!supportMessage.trim()) return;
    setBusy(true);
    try {
      await apiFetch('/api/help', {
        method: 'POST',
        userId: user.id,
        body: JSON.stringify({
          kind: 'Official Support',
          category: 'Verification Support',
          title: `Verification inquiry for @${user.username}`,
          body: supportMessage,
        }),
      });
      setSupportSent(true);
      setSupportMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send inquiry.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteAccount() {
    setBusy(true);
    try {
      await apiFetch('/api/me', { method: 'DELETE', userId: user.id });
      onAccountDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete account.');
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F1F5F2] text-[#17231D]">
      <header className="sticky top-0 z-30 du-glass-surface border-b border-[#17231D]/10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <DuConnectLogo size={26} />
            <div>
              <div className="font-display font-bold text-sm leading-tight">DU Connect</div>
              <div className="text-[11px] text-[#17231D]/60 leading-tight">
                {college?.shortName || 'CVS'} Community
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#17231D]/70 hover:text-[#17231D] min-h-[44px] px-2"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-8 space-y-6 pb-24">
        {/* Status Hero Card */}
        <section className="bg-white rounded-2xl border border-[#17231D]/10 p-6 sm:p-8 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#F1F5F2] border border-[#17231D]/10 flex items-center justify-center mx-auto">
            {isSuspendedOrRejected ? (
              <ShieldAlert className="w-7 h-7 text-red-700" />
            ) : (
              <Clock className="w-7 h-7 text-[#0B7930]" />
            )}
          </div>

          <h1 className="font-display font-bold text-2xl text-[#17231D] mt-4">
            Verification {user.verificationStatus}
          </h1>

          <p className="text-sm text-[#17231D]/70 mt-2 max-w-md mx-auto">
            {user.statusReason ||
              'Your application is under review. Campus features will unlock after administrator approval.'}
          </p>

          <div className="mt-4 text-xs font-medium text-[#104832]">
            Status: {user.verificationStatus} · {college?.name || 'CVS'} · {programme?.name} (Batch {user.admissionYear})
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowStatusModal((v) => !v)}
              className="px-4 py-2.5 rounded-xl border border-[#17231D]/15 bg-white hover:bg-[#F1F5F2] text-sm font-semibold min-h-[44px]"
            >
              {showStatusModal ? 'Hide Application Details' : 'View Application Status'}
            </button>
            {user.verificationStatus === 'Correction Required' && (
              <button
                type="button"
                onClick={() => setShowCorrectionForm((v) => !v)}
                className="px-4 py-2.5 rounded-xl bg-[#0B7930] hover:bg-[#104832] text-white text-sm font-semibold min-h-[44px]"
              >
                Update & Resubmit Details
              </button>
            )}
          </div>
        </section>

        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Correction Form */}
        {showCorrectionForm && (
          <section className="bg-white rounded-2xl border border-[#17231D]/10 p-6">
            <h2 className="font-display font-semibold text-lg text-[#17231D]">
              Submit Requested Correction
            </h2>
            <p className="text-xs text-[#17231D]/65 mt-1">
              Updating your record sends it back to the administrator verification queue.
            </p>
            <form onSubmit={handleResubmitCorrection} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="corr-name" className="block text-xs font-medium mb-1">
                    Full Name
                  </label>
                  <input
                    id="corr-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-[#17231D]/15 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="corr-roll" className="block text-xs font-medium mb-1">
                    College Roll Number
                  </label>
                  <input
                    id="corr-roll"
                    type="text"
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-[#17231D]/15 text-sm font-mono uppercase"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="corr-prog" className="block text-xs font-medium mb-1">
                  Programme
                </label>
                <select
                  id="corr-prog"
                  value={programmeId}
                  onChange={(e) => setProgrammeId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-[#17231D]/15 text-sm bg-white"
                >
                  {CVS_PROGRAMMES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2.5 rounded-xl bg-[#0B7930] hover:bg-[#104832] text-white text-sm font-semibold min-h-[44px]"
              >
                {busy ? 'Submitting...' : 'Resubmit for Verification'}
              </button>
            </form>
          </section>
        )}

        {/* Application Status Details & Decision History */}
        {showStatusModal && (
          <section className="bg-white rounded-2xl border border-[#17231D]/10 p-6 space-y-4">
            <h2 className="font-display font-semibold text-lg text-[#17231D]">
              Application Record
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
              <div>
                <div className="text-xs text-[#17231D]/55">Applicant</div>
                <div className="font-medium mt-0.5">{user.fullName}</div>
              </div>
              <div>
                <div className="text-xs text-[#17231D]/55">Username</div>
                <div className="font-medium mt-0.5">@{user.username}</div>
              </div>
              <div>
                <div className="text-xs text-[#17231D]/55">Roll Number</div>
                <div className="font-mono text-xs mt-1">{user.rollNumber}</div>
              </div>
              <div>
                <div className="text-xs text-[#17231D]/55">Batch · Sem</div>
                <div className="font-medium mt-0.5 tabular-nums">
                  {user.admissionYear} · Sem {user.semester}
                </div>
              </div>
            </div>

            {user.decisionHistory.length > 0 && (
              <div className="pt-4 border-t border-[#17231D]/10">
                <h3 className="text-xs font-semibold text-[#17231D]/70 mb-2">
                  Verification Audit Trail
                </h3>
                <div className="space-y-2">
                  {user.decisionHistory.map((d) => (
                    <div
                      key={d.id}
                      className="text-xs p-3 rounded-xl bg-[#F1F5F2] flex flex-wrap items-center justify-between gap-2"
                    >
                      <span>
                        <strong>{d.fromStatus}</strong> → <strong>{d.toStatus}</strong> · {d.reason}
                      </span>
                      <span className="text-[#17231D]/55">
                        {formatRelativeTime(d.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Feature Lock Matrix */}
        <section className="bg-white rounded-2xl border border-[#17231D]/10 overflow-hidden">
          <div className="px-6 py-4 border-b border-[#17231D]/10">
            <h2 className="font-display font-semibold text-base text-[#17231D]">
              Campus Feature Access Policy
            </h2>
          </div>
          <div className="divide-y divide-[#17231D]/8">
            {ACCESS_TABLE.map((row) => (
              <div
                key={row.feature}
                className="px-6 py-3 flex items-center justify-between text-sm"
              >
                <span className="text-[#17231D]/85">{row.feature}</span>
                <div className="flex items-center gap-6 shrink-0">
                  <span className="inline-flex items-center gap-1 text-xs text-[#17231D]/65 w-20 justify-end">
                    {row.pending ? (
                      <>
                        <Check className="w-4 h-4 text-[#0B7930]" /> Allowed
                      </>
                    ) : (
                      <>
                        <X className="w-4 h-4 text-[#17231D]/40" /> Locked
                      </>
                    )}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Verification Support & Account Deletion */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border border-[#17231D]/10 p-6">
            <h2 className="font-display font-semibold text-base text-[#17231D]">
              Verification Support
            </h2>
            <p className="text-xs text-[#17231D]/65 mt-1">
              Need help with your ID card review? Send a note to the CVS Verification Desk.
            </p>
            <form onSubmit={handleSendVerificationSupport} className="mt-3 space-y-3">
              <textarea
                rows={3}
                value={supportMessage}
                onChange={(e) => setSupportMessage(e.target.value)}
                placeholder="Describe your verification issue..."
                className="w-full p-3 rounded-xl border border-[#17231D]/15 text-sm focus:outline-none focus:border-[#0B7930]"
              />
              {supportSent && (
                <p className="text-xs text-[#0B7930] font-medium">
                  Inquiry submitted to Verification Support.
                </p>
              )}
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-[#17231D] text-white text-xs font-semibold min-h-[40px]"
              >
                Send Verification Inquiry
              </button>
            </form>
          </div>

          <div className="bg-white rounded-2xl border border-[#17231D]/10 p-6 flex flex-col justify-between">
            <div>
              <h2 className="font-display font-semibold text-base text-[#17231D]">
                Account Erasure
              </h2>
              <p className="text-xs text-[#17231D]/65 mt-1">
                You may permanently withdraw your application and delete your account at any time before or after approval.
              </p>
            </div>
            {!showDeleteConfirm ? (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="mt-4 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-red-300 text-red-700 hover:bg-red-50 text-sm font-medium min-h-[44px]"
              >
                <Trash2 className="w-4 h-4" />
                Delete My Account
              </button>
            ) : (
              <div className="mt-4 p-3.5 rounded-xl bg-red-50 border border-red-200 space-y-3">
                <p className="text-xs text-red-800 font-medium">
                  Confirm permanent deletion? Access will be immediately revoked.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDeleteAccount}
                    disabled={busy}
                    className="px-3.5 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold min-h-[40px]"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(false)}
                    className="px-3.5 py-2 rounded-lg border border-[#17231D]/15 bg-white text-xs font-medium min-h-[40px]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Locked Bottom Navigation Preview (matches Blueprint Page 11) */}
      <nav
        aria-label="Locked student tabs"
        className="fixed bottom-0 left-0 right-0 z-30 du-glass-surface border-t border-[#17231D]/10"
      >
        <div className="max-w-3xl mx-auto grid grid-cols-5 h-14 items-center text-center text-[11px] text-[#17231D]/45">
          {['Home', 'Connect', 'Resources', 'Help'].map((tab) => (
            <div key={tab} className="flex flex-col items-center justify-center gap-0.5">
              <Lock className="w-3.5 h-3.5" />
              <span>{tab}</span>
            </div>
          ))}
          <div className="flex flex-col items-center justify-center gap-0.5 text-[#0B7930] font-semibold">
            <span>Status</span>
          </div>
        </div>
      </nav>
    </div>
  );
}
