import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Lock,
  Search,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  ADMISSION_BATCHES,
  getExpectedAcademicYear,
  getProgrammeById,
  getProgrammesForBatch,
  getSemestersForBatch,
} from '../shared/catalog';
import type { College, UserAccount } from '../shared/types';
import { apiFetch, compressImageFile } from '../utils/api';
import { CvsCrest, DuConnectLogo, SimulatedIdCard } from './BrandArtwork';

interface DemoAccountSummary {
  id: string;
  fullName: string;
  username: string;
  role: UserAccount['role'];
  collegeId: string;
  verificationStatus: UserAccount['verificationStatus'];
  programmeId: string;
  admissionYear: number;
  semester: number;
}

interface LandingPortalProps {
  colleges: College[];
  demoAccounts: DemoAccountSummary[];
  onAuthenticated: (user: UserAccount) => void;
}

type PortalMode = 'home' | 'signin' | 'register';
type OnboardingStep = 1 | 2 | 3 | 4 | 5;

export function LandingPortal({
  colleges,
  demoAccounts,
  onAuthenticated,
}: LandingPortalProps) {
  const [mode, setMode] = useState<PortalMode>('home');
  const [collegeQuery, setCollegeQuery] = useState('');
  const [selectedCollegeId, setSelectedCollegeId] = useState('cvs');
  const [step, setStep] = useState<OnboardingStep>(1);

  // Sign In state
  const [identifier, setIdentifier] = useState('');
  const [authError, setAuthError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Registration Wizard state
  const [admissionYear, setAdmissionYear] = useState<number>(2024);
  const [programmeId, setProgrammeId] = useState<string>('ba-hons-economics');
  const [semester, setSemester] = useState<number>(5);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [idFrontPreview, setIdFrontPreview] = useState('');
  const [idBackPreview, setIdBackPreview] = useState('');
  const [regError, setRegError] = useState('');

  const filteredColleges = useMemo(() => {
    const q = collegeQuery.trim().toLowerCase();
    return [...colleges]
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'Active' ? -1 : 1;
        return a.name.localeCompare(b.name);
      })
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.shortName.toLowerCase().includes(q) ||
          c.campusZone.toLowerCase().includes(q)
      );
  }, [colleges, collegeQuery]);

  const batchProgrammes = useMemo(
    () => getProgrammesForBatch(admissionYear),
    [admissionYear]
  );

  const availableSemesters = useMemo(
    () => getSemestersForBatch(admissionYear),
    [admissionYear]
  );

  const selectedCollege = colleges.find((c) => c.id === selectedCollegeId) || colleges[0];
  const selectedProgramme = getProgrammeById(programmeId) || batchProgrammes[0];

  function handleBatchChange(year: number) {
    setAdmissionYear(year);
    const progs = getProgrammesForBatch(year);
    if (!progs.some((p) => p.id === programmeId)) {
      setProgrammeId(progs[0]?.id || 'ba-hons-economics');
    }
    const sems = getSemestersForBatch(year);
    setSemester(sems[0]);
  }

  async function handleDemoLogin(userId: string) {
    setAuthError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ user: UserAccount }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: userId }),
      });
      onAuthenticated(res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to switch account.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignInSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    if (!identifier.trim()) {
      setAuthError('Enter your username or verified email address.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ user: UserAccount }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier }),
      });
      onAuthenticated(res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleIdUpload(side: 'front' | 'back', file: File | undefined) {
    if (!file) return;
    setRegError('');
    try {
      const compressed = await compressImageFile(file, 960, 0.8);
      if (side === 'front') setIdFrontPreview(compressed);
      else setIdBackPreview(compressed);
    } catch (err) {
      setRegError(err instanceof Error ? err.message : 'Could not process ID image.');
    }
  }

  function handleGenerateSimulatedIds() {
    setRegError('');
    setIdFrontPreview(`simulated://cvs-id-front/${username || 'student'}`);
    setIdBackPreview(`simulated://cvs-id-back/${username || 'student'}`);
  }

  async function handleCompleteRegistration(e: React.FormEvent) {
    e.preventDefault();
    setRegError('');
    if (!fullName.trim() || !username.trim() || !email.trim() || !rollNumber.trim()) {
      setRegError('Complete all account details before submitting.');
      return;
    }
    if (!idFrontPreview || !idBackPreview) {
      setRegError('Upload or attach both Front and Back College ID previews.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ user: UserAccount }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          collegeId: selectedCollegeId,
          fullName,
          username,
          email,
          rollNumber,
          admissionYear,
          programmeId,
          semester,
          idFrontPreview,
          idBackPreview,
        }),
      });
      onAuthenticated(res.user);
    } catch (err) {
      setRegError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F1F5F2] text-[#17231D]">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 du-glass-surface border-b border-[#17231D]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              setMode('home');
              setStep(1);
            }}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 min-h-[44px]"
          >
            <DuConnectLogo size={28} />
            <span className="font-display font-bold text-lg tracking-tight text-[#17231D]">
              DU Connect
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#17231D]/70">
            <a
              href="#college-directory"
              onClick={() => setMode('home')}
              className="hover:text-[#0B7930] transition-colors whitespace-nowrap shrink-0"
            >
              Colleges
            </a>
            <a
              href="#pilot-architecture"
              onClick={() => setMode('home')}
              className="hover:text-[#0B7930] transition-colors whitespace-nowrap shrink-0"
            >
              Architecture
            </a>
            <a
              href="#demo-accounts"
              onClick={() => setMode('home')}
              className="hover:text-[#0B7930] transition-colors whitespace-nowrap shrink-0"
            >
              Demo Access
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMode(mode === 'signin' ? 'register' : 'signin')}
              className="px-4 py-2 rounded-xl bg-[#0B7930] hover:bg-[#104832] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              {mode === 'signin' ? 'Register Student' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {mode === 'signin' && (
          <section className="max-w-lg mx-auto bg-white rounded-2xl border border-[#17231D]/10 p-6 sm:p-8">
            <button
              type="button"
              onClick={() => setMode('home')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#17231D]/70 hover:text-[#17231D] mb-6 min-h-[44px]"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Directory
            </button>

            <h1 className="font-display font-bold text-2xl text-[#17231D]">
              Sign in to DU Connect
            </h1>
            <p className="text-sm text-[#17231D]/65 mt-1">
              Enter your student username or institutional email. Campus access is checked against your live membership status.
            </p>

            <form onSubmit={handleSignInSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="signin-identifier"
                  className="block text-sm font-medium text-[#17231D] mb-1.5"
                >
                  Username or Email
                </label>
                <input
                  id="signin-identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="e.g. aarav.eco or priya.bcom"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#17231D]/15 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0B7930]/25 focus:border-[#0B7930]"
                />
              </div>

              {authError && (
                <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-xl bg-[#0B7930] hover:bg-[#104832] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {submitting ? 'Verifying Membership...' : 'Continue'}
              </button>
            </form>

            <div className="mt-8 pt-6 border-t border-[#17231D]/10">
              <p className="text-xs font-medium text-[#17231D]/60 mb-3">
                Quick Pilot Accounts
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {demoAccounts.slice(0, 8).map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => handleDemoLogin(acc.id)}
                    className="text-left p-3 rounded-xl border border-[#17231D]/10 hover:border-[#0B7930] hover:bg-[#F1F5F2]/60 transition-colors min-h-[44px]"
                  >
                    <div className="text-sm font-semibold text-[#17231D] truncate">
                      {acc.fullName}
                    </div>
                    <div className="text-xs text-[#17231D]/60 truncate mt-0.5">
                      @{acc.username} · {acc.role === 'student' ? acc.verificationStatus : acc.role.replace(/_/g, ' ')}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {mode === 'register' && (
          <section className="max-w-3xl mx-auto bg-white rounded-2xl border border-[#17231D]/10 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#17231D]/10">
              <div className="flex items-center gap-3">
                <CvsCrest size={42} />
                <div>
                  <h1 className="font-display font-bold text-xl text-[#17231D]">
                    {selectedCollege.name}
                  </h1>
                  <p className="text-xs text-[#17231D]/60">
                    Student Registration · Step {step} of 5
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMode('home')}
                className="text-sm font-medium text-[#17231D]/65 hover:text-[#17231D] min-h-[44px] px-2"
              >
                Cancel
              </button>
            </div>

            {/* Step Progress Rail */}
            <div className="grid grid-cols-5 gap-2 my-6" aria-label="Registration steps">
              {[
                { n: 1, label: 'Role' },
                { n: 2, label: 'Batch' },
                { n: 3, label: 'Course' },
                { n: 4, label: 'Account' },
                { n: 5, label: 'ID Card' },
              ].map((s) => (
                <div key={s.n} className="space-y-1.5">
                  <div
                    className={`h-1.5 rounded-full transition-colors ${
                      step >= s.n ? 'bg-[#0B7930]' : 'bg-[#17231D]/10'
                    }`}
                  />
                  <span
                    className={`block text-[11px] font-medium truncate ${
                      step >= s.n ? 'text-[#104832]' : 'text-[#17231D]/45'
                    }`}
                  >
                    {s.n}. {s.label}
                  </span>
                </div>
              ))}
            </div>

            {/* Step 1: Role Selection */}
            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display font-semibold text-lg text-[#17231D]">
                    Select your institutional role
                  </h2>
                  <p className="text-sm text-[#17231D]/65 mt-1">
                    Student onboarding is open for the CVS pilot. Teacher, Staff, and Principal portals activate in a later phase.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-4 rounded-xl border-2 border-[#0B7930] bg-[#F1F5F2]/60">
                    <div className="flex items-center justify-between">
                      <span className="font-display font-semibold text-base text-[#17231D]">
                        Student
                      </span>
                      <CheckCircle2 className="w-5 h-5 text-[#0B7930]" />
                    </div>
                    <p className="text-xs text-[#17231D]/70 mt-1.5">
                      Verified undergraduate access to Campus feed, Connect, Academic Resources, and Help.
                    </p>
                  </div>

                  {['Teachers', 'Administrative Staff', 'Principal / HOD'].map((roleLabel) => (
                    <div
                      key={roleLabel}
                      className="p-4 rounded-xl border border-[#17231D]/10 bg-[#F1F5F2]/30 opacity-65"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display font-semibold text-base text-[#17231D]">
                          {roleLabel}
                        </span>
                        <Lock className="w-4 h-4 text-[#17231D]/50" />
                      </div>
                      <p className="text-xs text-[#17231D]/60 mt-1.5">
                        Inactive in V1 pilot — architecture reserved for Phase 1.2.
                      </p>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end pt-4">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B7930] hover:bg-[#104832] text-white text-sm font-semibold min-h-[44px]"
                  >
                    Continue as Student
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 2: Intelligent Batch Selection */}
            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display font-semibold text-lg text-[#17231D]">
                    Admission year & expected progression
                  </h2>
                  <p className="text-sm text-[#17231D]/65 mt-1">
                    Selecting your admission batch automatically maps eligible CVS programmes—including legacy vocational streams for 2023–2025 batches and new B.A. combinations for 2026.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {ADMISSION_BATCHES.map((yr) => {
                    const active = admissionYear === yr;
                    return (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => handleBatchChange(yr)}
                        className={`p-4 rounded-xl border text-left transition-colors min-h-[44px] ${
                          active
                            ? 'border-[#0B7930] bg-[#0B7930]/5 text-[#104832]'
                            : 'border-[#17231D]/12 hover:border-[#17231D]/30'
                        }`}
                      >
                        <div className="font-mono font-semibold text-lg tabular-nums">{yr}</div>
                        <div className="text-xs text-[#17231D]/65 mt-0.5">
                          Year {getExpectedAcademicYear(yr)}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-[#F1F5F2] border border-[#17231D]/10">
                  <div>
                    <div className="text-xs text-[#17231D]/60">Expected Academic Year</div>
                    <div className="font-display font-bold text-xl text-[#17231D] mt-0.5 tabular-nums">
                      Year {getExpectedAcademicYear(admissionYear)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#17231D]/60">Available CVS Course Options</div>
                    <div className="font-display font-bold text-xl text-[#0B7930] mt-0.5 tabular-nums">
                      {batchProgrammes.length} programmes
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#17231D]/15 text-sm font-medium min-h-[44px]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B7930] hover:bg-[#104832] text-white text-sm font-semibold min-h-[44px]"
                  >
                    Select Programme
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Programme & Semester */}
            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display font-semibold text-lg text-[#17231D]">
                    Programme & semester
                  </h2>
                  <p className="text-sm text-[#17231D]/65 mt-1">
                    Showing {batchProgrammes.length} verified programmes for Batch {admissionYear}.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="reg-programme"
                    className="block text-sm font-medium text-[#17231D] mb-1.5"
                  >
                    Programme ({admissionYear} Prospectus Catalogue)
                  </label>
                  <select
                    id="reg-programme"
                    value={programmeId}
                    onChange={(e) => setProgrammeId(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-[#17231D]/15 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0B7930]/25 focus:border-[#0B7930]"
                  >
                    {batchProgrammes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.category})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-sm font-medium text-[#17231D] mb-1.5">
                    Current Semester
                  </span>
                  <div className="grid grid-cols-2 gap-3">
                    {availableSemesters.map((sem) => (
                      <button
                        key={sem}
                        type="button"
                        onClick={() => setSemester(sem)}
                        className={`h-11 rounded-xl border text-sm font-medium transition-colors ${
                          semester === sem
                            ? 'border-[#0B7930] bg-[#0B7930] text-white'
                            : 'border-[#17231D]/15 bg-white text-[#17231D] hover:bg-[#F1F5F2]'
                        }`}
                      >
                        Semester {sem}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#F1F5F2] border border-[#17231D]/10">
                  <div className="text-xs text-[#17231D]/60">Academic Profile Preview</div>
                  <div className="font-display font-semibold text-base text-[#17231D] mt-1">
                    {selectedProgramme?.name}
                  </div>
                  <div className="text-xs text-[#17231D]/70 mt-0.5 tabular-nums">
                    Batch {admissionYear} · Year {getExpectedAcademicYear(admissionYear)} · Semester {semester} · {selectedProgramme?.curriculum}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#17231D]/15 text-sm font-medium min-h-[44px]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B7930] hover:bg-[#104832] text-white text-sm font-semibold min-h-[44px]"
                  >
                    Account Details
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 4: Account Details */}
            {step === 4 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-display font-semibold text-lg text-[#17231D]">
                    Student identity details
                  </h2>
                  <p className="text-sm text-[#17231D]/65 mt-1">
                    Your email and college roll number are strictly used for verification and never shown to other students. Phone numbers and home addresses are not collected.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-fullname" className="block text-sm font-medium mb-1.5">
                      Full Name
                    </label>
                    <input
                      id="reg-fullname"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Diya Sharma"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#17231D]/15 text-sm focus:outline-none focus:border-[#0B7930]"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-username" className="block text-sm font-medium mb-1.5">
                      Username
                    </label>
                    <input
                      id="reg-username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. diya.eco"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#17231D]/15 text-sm focus:outline-none focus:border-[#0B7930]"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-email" className="block text-sm font-medium mb-1.5">
                      Verified Email (Private)
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="diya@cvs.du.ac.in"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#17231D]/15 text-sm focus:outline-none focus:border-[#0B7930]"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-roll" className="block text-sm font-medium mb-1.5">
                      College Roll Number (Private)
                    </label>
                    <input
                      id="reg-roll"
                      type="text"
                      value={rollNumber}
                      onChange={(e) => setRollNumber(e.target.value)}
                      placeholder="24/ECO/091"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#17231D]/15 text-sm font-mono uppercase focus:outline-none focus:border-[#0B7930]"
                    />
                  </div>
                </div>

                {regError && (
                  <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                    {regError}
                  </p>
                )}

                <div className="flex items-center justify-between pt-4">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#17231D]/15 text-sm font-medium min-h-[44px]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!fullName.trim() || !username.trim() || !email.trim() || !rollNumber.trim()) {
                        setRegError('Please fill in your name, username, email, and roll number.');
                        return;
                      }
                      setRegError('');
                      setStep(5);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B7930] hover:bg-[#104832] text-white text-sm font-semibold min-h-[44px]"
                  >
                    College ID Verification
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 5: College ID Verification Portal */}
            {step === 5 && (
              <form onSubmit={handleCompleteRegistration} className="space-y-5">
                <div>
                  <h2 className="font-display font-semibold text-lg text-[#17231D]">
                    Verify your college identity
                  </h2>
                  <p className="text-sm text-[#17231D]/65 mt-1">
                    Attach front and back photos of your CVS ID card (JPG, PNG, or WebP, max 5 MB), or generate simulated test cards for pilot verification.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2.5">
                    <SimulatedIdCard
                      side="front"
                      fullName={fullName || 'Student Name'}
                      rollNumber={rollNumber || '24/CVS/000'}
                      programmeName={selectedProgramme?.name || 'CVS Programme'}
                      admissionYear={admissionYear}
                      previewUrl={idFrontPreview}
                    />
                    <label className="flex items-center justify-center gap-2 w-full h-11 rounded-xl border border-[#17231D]/15 hover:bg-[#F1F5F2] cursor-pointer text-sm font-medium">
                      <Upload className="w-4 h-4" />
                      {idFrontPreview ? 'Replace Front Photo' : 'Upload Front Photo'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(e) => handleIdUpload('front', e.target.files?.[0])}
                      />
                    </label>
                  </div>

                  <div className="space-y-2.5">
                    <SimulatedIdCard
                      side="back"
                      fullName={fullName || 'Student Name'}
                      rollNumber={rollNumber || '24/CVS/000'}
                      programmeName={selectedProgramme?.name || 'CVS Programme'}
                      admissionYear={admissionYear}
                      previewUrl={idBackPreview}
                    />
                    <label className="flex items-center justify-center gap-2 w-full h-11 rounded-xl border border-[#17231D]/15 hover:bg-[#F1F5F2] cursor-pointer text-sm font-medium">
                      <Upload className="w-4 h-4" />
                      {idBackPreview ? 'Replace Back Photo' : 'Upload Back Photo'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(e) => handleIdUpload('back', e.target.files?.[0])}
                      />
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F1F5F2] border border-[#17231D]/10">
                  <div className="flex items-center gap-2.5 text-xs text-[#17231D]/75">
                    <ShieldCheck className="w-4 h-4 text-[#0B7930] shrink-0" />
                    <span>
                      Documents stay private to authorised reviewers and are deleted after verification retention.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerateSimulatedIds}
                    className="text-xs font-semibold text-[#0B7930] hover:underline whitespace-nowrap min-h-[40px] px-2"
                  >
                    Use Simulated Pilot IDs
                  </button>
                </div>

                {regError && (
                  <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                    {regError}
                  </p>
                )}

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#17231D]/15 text-sm font-medium min-h-[44px]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B7930] hover:bg-[#104832] text-white text-sm font-semibold min-h-[44px] disabled:opacity-60"
                  >
                    {submitting ? 'Submitting...' : 'Submit for Verification'}
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

        {mode === 'home' && (
          <div className="space-y-12">
            {/* Hero + College Selection Portal Split */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left Editorial Brand Anchor */}
              <div className="lg:col-span-6 bg-[#17231D] text-white rounded-2xl p-7 sm:p-10 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-3">
                    <DuConnectLogo size={38} variant="light" />
                    <span className="text-xs font-mono text-emerald-300 tracking-wide">
                      THINK UNIVERSITY · BUILD COLLEGE · START WITH STUDENTS
                    </span>
                  </div>
                  <h1 className="font-display font-bold text-3xl sm:text-4xl lg:text-[42px] leading-[1.15] mt-6 max-w-xl [text-wrap:balance]">
                    Your Campus. Your Verified Community.
                  </h1>
                  <p className="text-sm sm:text-base text-white/75 mt-4 max-w-lg leading-relaxed">
                    A private, college-isolated social network and academic ecosystem for Delhi University—launching first with College of Vocational Studies.
                  </p>
                </div>

                <div className="mt-8 pt-6 border-t border-white/12 grid grid-cols-3 gap-4">
                  <div>
                    <div className="font-display font-bold text-xl text-emerald-300 tabular-nums">
                      CVS
                    </div>
                    <div className="text-xs text-white/65 mt-0.5">Active Pilot Campus</div>
                  </div>
                  <div>
                    <div className="font-display font-bold text-xl text-white tabular-nums">
                      20
                    </div>
                    <div className="text-xs text-white/65 mt-0.5">CVS Courses Mapped</div>
                  </div>
                  <div>
                    <div className="font-display font-bold text-xl text-white tabular-nums">
                      100%
                    </div>
                    <div className="text-xs text-white/65 mt-0.5">College Isolation</div>
                  </div>
                </div>
              </div>

              {/* Right Interactive College Selection Directory */}
              <div
                id="college-directory"
                className="lg:col-span-6 bg-white rounded-2xl border border-[#17231D]/10 p-6 sm:p-8 flex flex-col"
              >
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display font-bold text-xl text-[#17231D]">
                      Select your college
                    </h2>
                    <p className="text-xs text-[#17231D]/60 mt-0.5">
                      University of Delhi A–Z Directory · Super Admin activated
                    </p>
                  </div>
                </div>

                <div className="relative mt-4">
                  <Search className="w-4 h-4 text-[#17231D]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={collegeQuery}
                    onChange={(e) => setCollegeQuery(e.target.value)}
                    placeholder="Search colleges..."
                    aria-label="Search DU colleges"
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#17231D]/15 bg-[#F1F5F2]/60 text-sm focus:outline-none focus:bg-white focus:border-[#0B7930]"
                  />
                </div>

                <div className="mt-4 divide-y divide-[#17231D]/8 max-h-[340px] overflow-y-auto pr-1">
                  {filteredColleges.map((college) => {
                    const isActive = college.status === 'Active';
                    return (
                      <button
                        key={college.id}
                        type="button"
                        disabled={!isActive}
                        onClick={() => {
                          setSelectedCollegeId(college.id);
                          setMode('register');
                          setStep(1);
                        }}
                        className={`w-full py-3.5 px-3 flex items-center justify-between gap-3 text-left rounded-xl transition-colors min-h-[56px] ${
                          isActive
                            ? 'hover:bg-[#F1F5F2] cursor-pointer'
                            : 'opacity-55 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {college.id === 'cvs' ? (
                            <CvsCrest size={38} />
                          ) : (
                            <div className="w-[38px] h-[38px] rounded-xl bg-[#F1F5F2] border border-[#17231D]/10 flex items-center justify-center text-xs font-semibold text-[#17231D]/70 shrink-0">
                              {college.shortName.slice(0, 3)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#17231D] truncate">
                              {college.name}
                            </div>
                            <div className="text-xs text-[#17231D]/60 truncate">
                              {college.campusZone} · Est. {college.establishedYear} ·{' '}
                              {isActive ? 'Registration Open' : 'Coming Soon'}
                            </div>
                          </div>
                        </div>
                        {isActive ? (
                          <ChevronRight className="w-5 h-5 text-[#0B7930] shrink-0" />
                        ) : (
                          <Lock className="w-4 h-4 text-[#17231D]/45 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                  {filteredColleges.length === 0 && (
                    <p className="py-8 text-center text-sm text-[#17231D]/60">
                      No DU colleges match "{collegeQuery}".
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Quick Role & Account Testing Access */}
            <section
              id="demo-accounts"
              className="bg-white rounded-2xl border border-[#17231D]/10 p-6 sm:p-8"
            >
              <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#17231D]/8">
                <div>
                  <h2 className="font-display font-bold text-xl text-[#17231D]">
                    Interactive Pilot Environments
                  </h2>
                  <p className="text-sm text-[#17231D]/65 mt-1">
                    Step directly into any verified student, pending verification, outsider isolation, or administrative role—or register a new CVS student above.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCollegeId('cvs');
                    setMode('register');
                    setStep(1);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[#0B7930] hover:bg-[#104832] text-white text-sm font-semibold transition-colors whitespace-nowrap min-h-[44px]"
                >
                  New CVS Registration
                </button>
              </div>

              {authError && (
                <p className="mt-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                  {authError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mt-5">
                {demoAccounts.map((acc) => {
                  const roleLabel =
                    acc.role === 'super_admin'
                      ? 'Super Admin'
                      : acc.role === 'assistant_super_admin'
                        ? 'Assistant SA'
                        : acc.role === 'college_admin'
                          ? `${acc.collegeId.toUpperCase()} Admin`
                          : `${acc.collegeId.toUpperCase()} · ${acc.verificationStatus}`;

                  return (
                    <button
                      key={acc.id}
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDemoLogin(acc.id)}
                      className="p-4 rounded-xl border border-[#17231D]/10 hover:border-[#0B7930] hover:bg-[#F1F5F2]/50 text-left transition-colors min-h-[72px] flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="font-display font-semibold text-sm text-[#17231D] truncate">
                          {acc.fullName}
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#0B7930] shrink-0" />
                      </div>
                      <div className="text-xs text-[#17231D]/60 mt-1.5 truncate">
                        @{acc.username} · {roleLabel}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Architecture Foundation Summary */}
            <section
              id="pilot-architecture"
              className="grid grid-cols-1 md:grid-cols-3 gap-5"
            >
              <div className="bg-white rounded-2xl border border-[#17231D]/10 p-6">
                <h3 className="font-display font-semibold text-base text-[#17231D]">
                  01. Verified Campus Membership
                </h3>
                <p className="text-sm text-[#17231D]/65 mt-2 leading-relaxed">
                  Pending, rejected, suspended, and out-of-college accounts are blocked at the API layer from reading feeds, profiles, or messages.
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#17231D]/10 p-6">
                <h3 className="font-display font-semibold text-base text-[#17231D]">
                  02. Complete 20-Course CVS Mapping
                </h3>
                <p className="text-sm text-[#17231D]/65 mt-2 leading-relaxed">
                  Combines 2025–26 and 2026–27 prospectuses while retaining legacy vocational streams (OMSP, MMRB, HRM, MMI, MM, SME) for older batches.
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#17231D]/10 p-6">
                <h3 className="font-display font-semibold text-base text-[#17231D]">
                  03. Audited Governance Hierarchy
                </h3>
                <p className="text-sm text-[#17231D]/65 mt-2 leading-relaxed">
                  One Founder Super Admin, up to five Assistant Super Admins with 16 scoped permissions, and college-isolated administrators.
                </p>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
