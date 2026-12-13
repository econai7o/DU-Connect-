import React, { useState } from 'react';
import {
  ChevronRight,
  Clock,
  Flag,
  Lock,
  MessageSquare,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { OFFICIAL_SUPPORT_CHANNELS } from '../../shared/catalog';
import type { HelpSubmission, ReportRecord, UserAccount } from '../../shared/types';
import { apiFetch, formatRelativeTime } from '../../utils/api';

type HelpSection =
  | 'menu'
  | 'ask'
  | 'suggest'
  | 'report'
  | 'official'
  | 'complaints'
  | 'requests';

interface HelpTabProps {
  user: UserAccount;
  students: UserAccount[];
  helpSubmissions: HelpSubmission[];
  reports: ReportRecord[];
  onRefresh: () => void;
}

export function HelpTab({
  user,
  students,
  helpSubmissions,
  reports,
  onRefresh,
}: HelpTabProps) {
  const [section, setSection] = useState<HelpSection>('menu');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState('Academics & Electives');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const campusQuestions = helpSubmissions.filter((h) => h.kind === 'Ask Campus');
  const myRequests = helpSubmissions.filter((h) => h.authorId === user.id);

  async function handleSubmitHelp(
    e: React.FormEvent,
    kind: HelpSubmission['kind']
  ) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!title.trim() || !body.trim()) {
      setError('Please enter both a subject and details.');
      return;
    }
    try {
      await apiFetch('/api/help', {
        method: 'POST',
        userId: user.id,
        body: JSON.stringify({ kind, category, title, body }),
      });
      setTitle('');
      setBody('');
      setNotice(`${kind} entry recorded.`);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit.');
    }
  }

  async function handleSubmitPlatformReport(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!title.trim() || !body.trim()) {
      setError('Provide a reason and incident details.');
      return;
    }
    try {
      await apiFetch('/api/reports', {
        method: 'POST',
        userId: user.id,
        body: JSON.stringify({
          targetType: 'post',
          targetId: 'platform-general',
          reason: title,
          details: body,
        }),
      });
      setTitle('');
      setBody('');
      setNotice('Confidential report submitted to authorised moderation queue.');
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit report.');
    }
  }

  async function handleAddReply(subId: string) {
    const text = (replyDrafts[subId] || '').trim();
    if (!text) return;
    await apiFetch(`/api/help/${subId}/reply`, {
      method: 'POST',
      userId: user.id,
      body: JSON.stringify({ text }),
    });
    setReplyDrafts((prev) => ({ ...prev, [subId]: '' }));
    onRefresh();
  }

  const studentName = (id: string) =>
    students.find((s) => s.id === id)?.fullName || (id === user.id ? user.fullName : 'Verified Member');

  return (
    <div className="space-y-5">
      {section !== 'menu' && (
        <button
          type="button"
          onClick={() => {
            setSection('menu');
            setError('');
            setNotice('');
          }}
          className="text-sm font-medium text-[#0B7930] hover:underline min-h-[40px]"
        >
          ← Back to Help Directory
        </button>
      )}

      {section === 'menu' && (
        <section className="bg-white rounded-2xl border border-[#17231D]/10 overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-[#17231D]/8">
            <h1 className="font-display font-bold text-xl text-[#17231D]">Help</h1>
            <p className="text-xs text-[#17231D]/65 mt-0.5">
              Find the right support channel for CVS.
            </p>
          </div>
          <div className="divide-y divide-[#17231D]/8">
            {[
              {
                id: 'ask' as const,
                icon: MessageSquare,
                title: 'Ask Campus',
                desc: `Ask a question to verified CVS students (${campusQuestions.length} active threads).`,
              },
              {
                id: 'suggest' as const,
                icon: Zap,
                title: 'Suggestions',
                desc: 'Suggest improvements to DU Connect.',
              },
              {
                id: 'report' as const,
                icon: Flag,
                title: 'Report a Problem',
                desc: 'Confidentially report an account, post, or message.',
              },
              {
                id: 'official' as const,
                icon: ShieldCheck,
                title: 'Official Support',
                desc: 'College grievance, nodal desk, and safety channels.',
              },
              {
                id: 'complaints' as const,
                icon: Lock,
                title: 'Private Complaints',
                desc: 'Disabled for live institutional routing until authorised handlers are ready.',
              },
              {
                id: 'requests' as const,
                icon: Clock,
                title: 'My Requests',
                desc: `Track your submitted requests (${myRequests.length}) and reports (${reports.length}).`,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className="w-full p-4 sm:px-6 flex items-center justify-between gap-4 hover:bg-[#F1F5F2]/70 text-left transition-colors min-h-[68px]"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#F1F5F2] border border-[#17231D]/10 flex items-center justify-center shrink-0 text-[#104832]">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-semibold text-sm text-[#17231D]">
                        {item.title}
                      </div>
                      <div className="text-xs text-[#17231D]/60 truncate">{item.desc}</div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#17231D]/45 shrink-0" />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {section === 'ask' && (
        <div className="space-y-5">
          <section className="bg-white rounded-2xl border border-[#17231D]/10 p-5 sm:p-6">
            <h2 className="font-display font-bold text-lg">Ask Campus Q&A</h2>
            <p className="text-xs text-[#17231D]/65 mt-0.5">
              Visible only to approved CVS students. Private complaints are never published here.
            </p>
            <form onSubmit={(e) => handleSubmitHelp(e, 'Ask Campus')} className="mt-4 space-y-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Question headline..."
                className="w-full h-11 px-3.5 rounded-xl border border-[#17231D]/15 text-sm"
              />
              <textarea
                rows={3}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Provide course, semester, or campus context..."
                className="w-full p-3.5 rounded-xl border border-[#17231D]/15 text-sm"
              />
              {error && <p className="text-xs text-red-700">{error}</p>}
              {notice && <p className="text-xs text-[#0B7930] font-medium">{notice}</p>}
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0B7930] text-white text-xs font-semibold min-h-[42px]"
              >
                Post to Ask Campus
              </button>
            </form>
          </section>

          <section className="space-y-3">
            {campusQuestions.map((q) => (
              <div
                key={q.id}
                className="bg-white rounded-2xl border border-[#17231D]/10 p-5 space-y-3"
              >
                <div className="text-xs text-[#17231D]/60">
                  {studentName(q.authorId)} · {q.category} · {formatRelativeTime(q.createdAt)}
                </div>
                <h3 className="font-display font-semibold text-base text-[#17231D]">
                  {q.title}
                </h3>
                <p className="text-sm text-[#17231D]/80">{q.body}</p>

                {q.replies.length > 0 && (
                  <div className="pt-3 border-t border-[#17231D]/8 space-y-2">
                    {q.replies.map((rep) => (
                      <div key={rep.id} className="p-3 rounded-xl bg-[#F1F5F2] text-xs">
                        <span className="font-semibold text-[#104832]">
                          {studentName(rep.authorId)}:{' '}
                        </span>
                        <span className="text-[#17231D]/85">{rep.text}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={replyDrafts[q.id] || ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder="Write a helpful campus reply..."
                    className="flex-1 h-10 px-3 rounded-xl border border-[#17231D]/15 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddReply(q.id)}
                    className="h-10 px-3.5 rounded-xl bg-[#17231D] text-white text-xs font-medium"
                  >
                    Reply
                  </button>
                </div>
              </div>
            ))}
          </section>
        </div>
      )}

      {section === 'suggest' && (
        <section className="bg-white rounded-2xl border border-[#17231D]/10 p-6">
          <h2 className="font-display font-bold text-lg">Suggest an Improvement</h2>
          <p className="text-xs text-[#17231D]/65 mt-1">
            Share product feedback or missing syllabus mappings with the DU Connect team.
          </p>
          <form onSubmit={(e) => handleSubmitHelp(e, 'Suggestion')} className="mt-4 space-y-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Suggestion title..."
              className="w-full h-11 px-3.5 rounded-xl border border-[#17231D]/15 text-sm"
            />
            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Describe how this helps CVS students..."
              className="w-full p-3.5 rounded-xl border border-[#17231D]/15 text-sm"
            />
            {error && <p className="text-xs text-red-700">{error}</p>}
            {notice && <p className="text-xs text-[#0B7930] font-medium">{notice}</p>}
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#0B7930] text-white text-sm font-semibold min-h-[44px]"
            >
              Submit Suggestion
            </button>
          </form>
        </section>
      )}

      {section === 'report' && (
        <section className="bg-white rounded-2xl border border-[#17231D]/10 p-6">
          <h2 className="font-display font-bold text-lg">Report a Safety or Policy Issue</h2>
          <p className="text-xs text-[#17231D]/65 mt-1">
            Reporter identity is strictly hidden from the reported user and reviewed only by authorised moderators.
          </p>
          <form onSubmit={handleSubmitPlatformReport} className="mt-4 space-y-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Issue category (e.g. Harassment, Impersonation, Spam)..."
              className="w-full h-11 px-3.5 rounded-xl border border-[#17231D]/15 text-sm"
            />
            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Provide details or username..."
              className="w-full p-3.5 rounded-xl border border-[#17231D]/15 text-sm"
            />
            {error && <p className="text-xs text-red-700">{error}</p>}
            {notice && <p className="text-xs text-[#0B7930] font-medium">{notice}</p>}
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#17231D] text-white text-sm font-semibold min-h-[44px]"
            >
              Submit Confidential Report
            </button>
          </form>
        </section>
      )}

      {section === 'official' && (
        <section className="bg-white rounded-2xl border border-[#17231D]/10 p-6 space-y-4">
          <div>
            <h2 className="font-display font-bold text-lg">Official Institutional Support</h2>
            <p className="text-xs text-[#17231D]/65 mt-1">
              Until Teacher, Staff, and Principal modules activate in Phase 1.2, institutional matters route through official college channels.
            </p>
          </div>
          <div className="divide-y divide-[#17231D]/8">
            {OFFICIAL_SUPPORT_CHANNELS.map((ch) => (
              <div key={ch.id} className="py-3.5">
                <div className="font-display font-semibold text-sm text-[#17231D]">
                  {ch.title}
                </div>
                <div className="text-xs font-mono text-[#0B7930] mt-0.5">{ch.channel}</div>
                <div className="text-xs text-[#17231D]/70 mt-1">{ch.scope}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {section === 'complaints' && (
        <section className="bg-white rounded-2xl border border-[#17231D]/10 p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Lock className="w-5 h-5 text-[#104832]" />
            <h2 className="font-display font-bold text-lg">
              Private Complaints (Restricted Architecture Preview)
            </h2>
          </div>
          <p className="text-sm text-[#17231D]/75 leading-relaxed">
            Real institutional complaint routing remains disabled until authorised CVS handlers and formal retention procedures are verified. When enabled, only the submitter and assigned conflict-free handler can read case details.
          </p>
          <div className="rounded-xl bg-[#F1F5F2] border border-[#17231D]/10 p-4 text-xs space-y-2">
            <div className="font-semibold text-[#17231D]">Escalation Safeguards</div>
            <div>Academic Query → Teacher → HOD (if unresolved)</div>
            <div>Fees / Certificates → Assigned Administrative Staff → Principal</div>
            <div>Harassment / Safety → Official Designated ICC / Proctorial Committee</div>
            <div>Conflict Rule: Any person named in a complaint is blocked from handler access.</div>
          </div>
        </section>
      )}

      {section === 'requests' && (
        <section className="bg-white rounded-2xl border border-[#17231D]/10 p-6 space-y-4">
          <h2 className="font-display font-bold text-lg">My Submitted Requests & Reports</h2>
          {myRequests.length === 0 && reports.length === 0 ? (
            <p className="text-sm text-[#17231D]/60">You have not submitted any requests yet.</p>
          ) : (
            <div className="space-y-2.5">
              {myRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-3.5 rounded-xl border border-[#17231D]/10 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs text-[#17231D]/60">
                      {req.kind} · {formatRelativeTime(req.createdAt)}
                    </div>
                    <div className="text-sm font-semibold truncate">{req.title}</div>
                  </div>
                  <span className="text-xs font-medium text-[#0B7930] shrink-0">
                    {req.status}
                  </span>
                </div>
              ))}
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-3.5 rounded-xl border border-[#17231D]/10 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs text-[#17231D]/60">
                      Confidential Report · {formatRelativeTime(rep.createdAt)}
                    </div>
                    <div className="text-sm font-semibold truncate">{rep.reason}</div>
                  </div>
                  <span className="text-xs font-medium text-[#104832] shrink-0">
                    {rep.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
