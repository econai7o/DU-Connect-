import React, { useMemo, useState } from 'react';
import {
  Ban,
  Check,
  Flag,
  MessageCircle,
  Search,
  Send,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { getProgrammeById } from '../../shared/catalog';
import type {
  CampusSociety,
  Conversation,
  FollowRelation,
  MessageRequest,
  UserAccount,
} from '../../shared/types';
import { apiFetch, formatRelativeTime } from '../../utils/api';

type ConnectSection = 'messages' | 'people' | 'requests' | 'societies';

interface ConnectTabProps {
  user: UserAccount;
  students: UserAccount[];
  follows: FollowRelation[];
  messageRequests: MessageRequest[];
  conversations: Conversation[];
  societies: CampusSociety[];
  onRefresh: () => void;
}

export function ConnectTab({
  user,
  students,
  follows,
  messageRequests,
  conversations,
  societies,
  onRefresh,
}: ConnectTabProps) {
  const [subTab, setSubTab] = useState<ConnectSection>('messages');
  const [peopleQuery, setPeopleQuery] = useState('');
  const [activeConvId, setActiveConvId] = useState<string | null>(
    conversations[0]?.id || null
  );
  const [msgText, setMsgText] = useState('');
  const [introModalTarget, setIntroModalTarget] = useState<UserAccount | null>(null);
  const [introText, setIntroText] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<UserAccount | null>(null);
  const [feedback, setFeedback] = useState('');
  const [sending, setSending] = useState(false);

  const otherStudents = useMemo(
    () =>
      students.filter((s) => s.id !== user.id && s.role === 'student').filter((s) => {
        const q = peopleQuery.trim().toLowerCase();
        if (!q) return true;
        const progName = getProgrammeById(s.programmeId)?.name.toLowerCase() || '';
        return (
          s.fullName.toLowerCase().includes(q) ||
          s.username.toLowerCase().includes(q) ||
          progName.includes(q)
        );
      }),
    [students, user.id, peopleQuery]
  );

  const incomingFollows = follows.filter(
    (f) => f.targetId === user.id && f.status === 'pending'
  );
  const incomingMessageReqs = messageRequests.filter(
    (m) => m.recipientId === user.id && m.status === 'pending'
  );
  const totalRequests = incomingFollows.length + incomingMessageReqs.length;

  const activeConversation = conversations.find((c) => c.id === activeConvId) || null;

  const getStudent = (id: string) => students.find((s) => s.id === id);

  function getFollowState(targetId: string) {
    return follows.find((f) => f.followerId === user.id && f.targetId === targetId);
  }

  async function handleSendFollow(targetId: string) {
    await apiFetch('/api/follows/request', {
      method: 'POST',
      userId: user.id,
      body: JSON.stringify({ targetId }),
    });
    setFeedback('Follow request sent.');
    onRefresh();
  }

  async function handleRespondFollow(followId: string, action: 'approve' | 'decline') {
    await apiFetch(`/api/follows/${followId}/respond`, {
      method: 'POST',
      userId: user.id,
      body: JSON.stringify({ action }),
    });
    onRefresh();
  }

  async function handleSendMessageRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!introModalTarget) return;
    await apiFetch('/api/messages/request', {
      method: 'POST',
      userId: user.id,
      body: JSON.stringify({
        recipientId: introModalTarget.id,
        introText: introText || 'Hi! Would love to connect on DU Connect.',
      }),
    });
    setIntroModalTarget(null);
    setIntroText('');
    setFeedback('Message request sent. Conversation opens once accepted.');
    onRefresh();
  }

  async function handleRespondMessageRequest(reqId: string, action: 'accept' | 'decline') {
    const res = await apiFetch<{ conversation?: Conversation }>(
      `/api/messages/request/${reqId}/respond`,
      {
        method: 'POST',
        userId: user.id,
        body: JSON.stringify({ action }),
      }
    );
    if (res.conversation) {
      setActiveConvId(res.conversation.id);
      setSubTab('messages');
    }
    onRefresh();
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!activeConversation || !msgText.trim() || sending) return;
    setSending(true);
    try {
      const clientRequestId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await apiFetch(`/api/conversations/${activeConversation.id}/messages`, {
        method: 'POST',
        userId: user.id,
        body: JSON.stringify({ text: msgText, clientRequestId }),
      });
      setMsgText('');
      onRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Message failed to send.');
    } finally {
      setSending(false);
    }
  }

  async function handleCloseConversation(convId: string) {
    await apiFetch(`/api/conversations/${convId}/close`, {
      method: 'POST',
      userId: user.id,
    });
    onRefresh();
  }

  async function handleBlockUser(targetId: string) {
    await apiFetch('/api/blocks', {
      method: 'POST',
      userId: user.id,
      body: JSON.stringify({ targetId }),
    });
    setSelectedStudent(null);
    setActiveConvId(null);
    setFeedback('User blocked in both directions.');
    onRefresh();
  }

  async function handleReportUser(targetId: string) {
    await apiFetch('/api/reports', {
      method: 'POST',
      userId: user.id,
      body: JSON.stringify({
        targetType: 'user',
        targetId,
        targetOwnerId: targetId,
        reason: 'User safety / harassment report',
        details: 'Reported from Connect workspace.',
      }),
    });
    setFeedback('Confidential report submitted.');
    onRefresh();
  }

  return (
    <div className="space-y-4">
      {/* Sub-navigation Segmented Control */}
      <div className="bg-white rounded-2xl border border-[#17231D]/10 p-2 grid grid-cols-4 gap-1">
        {[
          { id: 'messages' as const, label: 'Messages' },
          { id: 'people' as const, label: 'People' },
          {
            id: 'requests' as const,
            label: totalRequests > 0 ? `Requests (${totalRequests})` : 'Requests',
          },
          { id: 'societies' as const, label: 'Societies' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`h-10 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap truncate px-2 ${
              subTab === t.id
                ? 'bg-[#0B7930] text-white'
                : 'text-[#17231D]/70 hover:bg-[#F1F5F2]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="px-4 py-2.5 rounded-xl bg-white border border-[#0B7930]/30 text-xs text-[#104832] flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback('')} aria-label="Dismiss message">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Messages View */}
      {subTab === 'messages' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-5 bg-white rounded-2xl border border-[#17231D]/10 overflow-hidden">
            <div className="px-4 py-3 border-b border-[#17231D]/8 flex items-center justify-between">
              <span className="font-display font-semibold text-sm">CVS Conversations</span>
              <button
                type="button"
                onClick={() => setSubTab('people')}
                className="text-xs font-medium text-[#0B7930] hover:underline"
              >
                + Discover
              </button>
            </div>
            <div className="divide-y divide-[#17231D]/8">
              {conversations.map((conv) => {
                const otherId = conv.participantIds.find((id) => id !== user.id) || '';
                const peer = getStudent(otherId);
                const last = conv.messages[conv.messages.length - 1];
                const selected = conv.id === activeConvId;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setActiveConvId(conv.id)}
                    className={`w-full p-3.5 text-left flex items-center gap-3 transition-colors min-h-[64px] ${
                      selected ? 'bg-[#F1F5F2]' : 'hover:bg-[#F1F5F2]/50'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-full bg-[#104832] text-white flex items-center justify-center text-xs font-semibold shrink-0">
                      {peer?.avatarSeed || 'DU'}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm truncate">
                          {peer?.fullName || 'CVS Student'}
                        </span>
                        <span className="text-[11px] text-[#17231D]/50 shrink-0">
                          {last ? formatRelativeTime(last.createdAt) : ''}
                        </span>
                      </div>
                      <p className="text-xs text-[#17231D]/65 truncate mt-0.5">
                        {conv.status === 'closed'
                          ? 'Conversation closed'
                          : last?.text || 'No messages yet'}
                      </p>
                    </div>
                  </button>
                );
              })}
              {conversations.length === 0 && (
                <div className="p-6 text-center text-xs text-[#17231D]/60">
                  No open conversations yet. Discover CVS students to send a message request.
                </div>
              )}
            </div>
          </div>

          <div className="md:col-span-7 bg-white rounded-2xl border border-[#17231D]/10 flex flex-col min-h-[380px]">
            {activeConversation ? (
              (() => {
                const peerId =
                  activeConversation.participantIds.find((id) => id !== user.id) || '';
                const peer = getStudent(peerId);
                return (
                  <>
                    <div className="px-4 py-3 border-b border-[#17231D]/8 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-display font-semibold text-sm truncate">
                          {peer?.fullName || 'CVS Student'}
                        </div>
                        <div className="text-[11px] text-[#17231D]/60 truncate">
                          @{peer?.username} · {getProgrammeById(peer?.programmeId || '')?.shortName}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {activeConversation.status === 'open' && (
                          <button
                            type="button"
                            onClick={() => handleCloseConversation(activeConversation.id)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#17231D]/15 text-xs font-medium hover:bg-[#F1F5F2] min-h-[36px]"
                          >
                            Close Chat
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleReportUser(peerId)}
                          aria-label={`Report ${peer?.fullName}`}
                          className="p-2 rounded-lg border border-[#17231D]/12 text-[#17231D]/70 hover:bg-[#F1F5F2]"
                        >
                          <Flag className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBlockUser(peerId)}
                          aria-label={`Block ${peer?.fullName}`}
                          className="p-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50"
                        >
                          <Ban className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 p-4 space-y-2.5 overflow-y-auto max-h-[320px]">
                      {activeConversation.messages.map((m) => {
                        const mine = m.senderId === user.id;
                        return (
                          <div
                            key={m.id}
                            className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`max-w-[80%] px-3.5 py-2.5 rounded-2xl text-sm ${
                                mine
                                  ? 'bg-[#0B7930] text-white'
                                  : 'bg-[#F1F5F2] text-[#17231D]'
                              }`}
                            >
                              <p>{m.text}</p>
                              <span
                                className={`block text-[10px] mt-1 ${
                                  mine ? 'text-white/75' : 'text-[#17231D]/50'
                                }`}
                              >
                                {formatRelativeTime(m.createdAt)} · {m.status}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {activeConversation.status === 'open' ? (
                      <form
                        onSubmit={handleSendMessage}
                        className="p-3 border-t border-[#17231D]/8 flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={msgText}
                          onChange={(e) => setMsgText(e.target.value)}
                          placeholder="Write a message..."
                          aria-label="Write a direct message"
                          className="flex-1 h-11 px-3.5 rounded-xl border border-[#17231D]/15 text-sm"
                        />
                        <button
                          type="submit"
                          disabled={sending || !msgText.trim()}
                          aria-label="Send message"
                          className="h-11 px-4 rounded-xl bg-[#0B7930] hover:bg-[#104832] text-white text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </form>
                    ) : (
                      <div className="p-3.5 border-t border-[#17231D]/8 text-center text-xs text-[#17231D]/60">
                        Conversation closed. Send a new message request from People to start again.
                      </div>
                    )}
                  </>
                );
              })()
            ) : (
              <div className="flex-1 flex items-center justify-center p-6 text-sm text-[#17231D]/55">
                Select a conversation to view messages.
              </div>
            )}
          </div>
        </div>
      )}

      {/* People Discovery (Strict same-college isolation; email & roll number hidden) */}
      {subTab === 'people' && (
        <section className="bg-white rounded-2xl border border-[#17231D]/10 p-5 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-[#17231D]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={peopleQuery}
              onChange={(e) => setPeopleQuery(e.target.value)}
              placeholder="Discover verified CVS students by name, username, or course..."
              aria-label="Discover CVS students"
              className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#17231D]/15 text-sm"
            />
          </div>

          <div className="divide-y divide-[#17231D]/8">
            {otherStudents.map((s) => {
              const followRel = getFollowState(s.id);
              const prog = getProgrammeById(s.programmeId);
              return (
                <div
                  key={s.id}
                  className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedStudent(s)}
                    className="flex items-center gap-3 text-left min-w-0 flex-1"
                  >
                    <div className="w-11 h-11 rounded-full bg-[#104832] text-white flex items-center justify-center text-xs font-semibold shrink-0">
                      {s.avatarSeed}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-semibold text-sm text-[#17231D] truncate">
                        {s.fullName}
                      </div>
                      <div className="text-xs text-[#17231D]/60 truncate">
                        @{s.username} · {prog?.shortName || prog?.name} · Batch {s.admissionYear}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    {followRel ? (
                      <span className="px-3 py-2 rounded-xl bg-[#F1F5F2] text-xs font-medium text-[#104832]">
                        {followRel.status === 'approved' ? 'Following' : 'Pending'}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSendFollow(s.id)}
                        className="px-3.5 py-2 rounded-xl bg-[#0B7930] hover:bg-[#104832] text-white text-xs font-semibold inline-flex items-center gap-1.5 min-h-[40px]"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Follow
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIntroModalTarget(s)}
                      className="px-3.5 py-2 rounded-xl border border-[#17231D]/15 hover:bg-[#F1F5F2] text-xs font-medium inline-flex items-center gap-1.5 min-h-[40px]"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Message
                    </button>
                  </div>
                </div>
              );
            })}
            {otherStudents.length === 0 && (
              <p className="py-8 text-center text-sm text-[#17231D]/60">
                No verified CVS students match that search.
              </p>
            )}
          </div>
        </section>
      )}

      {/* Requests (Separate Follow Approvals & Message Approvals) */}
      {subTab === 'requests' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="bg-white rounded-2xl border border-[#17231D]/10 p-5 space-y-3">
            <h2 className="font-display font-semibold text-base">
              Follow Requests ({incomingFollows.length})
            </h2>
            {incomingFollows.map((f) => {
              const peer = getStudent(f.followerId);
              return (
                <div
                  key={f.id}
                  className="p-3.5 rounded-xl border border-[#17231D]/10 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">
                      {peer?.fullName || 'CVS Student'}
                    </div>
                    <div className="text-xs text-[#17231D]/60 truncate">
                      @{peer?.username} · Allows viewing Followers-only posts
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleRespondFollow(f.id, 'approve')}
                      aria-label={`Approve follow from ${peer?.fullName}`}
                      className="h-9 px-3 rounded-lg bg-[#0B7930] text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRespondFollow(f.id, 'decline')}
                      aria-label={`Decline follow from ${peer?.fullName}`}
                      className="h-9 px-2.5 rounded-lg border border-[#17231D]/15 text-xs"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              );
            })}
            {incomingFollows.length === 0 && (
              <p className="text-xs text-[#17231D]/60 py-4">No pending follow requests.</p>
            )}
          </section>

          <section className="bg-white rounded-2xl border border-[#17231D]/10 p-5 space-y-3">
            <h2 className="font-display font-semibold text-base">
              Message Requests ({incomingMessageReqs.length})
            </h2>
            {incomingMessageReqs.map((m) => {
              const peer = getStudent(m.senderId);
              return (
                <div
                  key={m.id}
                  className="p-3.5 rounded-xl border border-[#17231D]/10 space-y-2.5"
                >
                  <div>
                    <div className="font-semibold text-sm">
                      {peer?.fullName || 'CVS Student'} (@{peer?.username})
                    </div>
                    <p className="text-xs text-[#17231D]/75 mt-1">"{m.introText}"</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRespondMessageRequest(m.id, 'accept')}
                      className="h-9 px-3 rounded-lg bg-[#0B7930] text-white text-xs font-semibold"
                    >
                      Accept & Open Chat
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRespondMessageRequest(m.id, 'decline')}
                      className="h-9 px-3 rounded-lg border border-[#17231D]/15 text-xs"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              );
            })}
            {incomingMessageReqs.length === 0 && (
              <p className="text-xs text-[#17231D]/60 py-4">No pending message requests.</p>
            )}
          </section>
        </div>
      )}

      {/* Societies Directory */}
      {subTab === 'societies' && (
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {societies.map((soc) => (
            <div
              key={soc.id}
              className="bg-white rounded-2xl border border-[#17231D]/10 p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#0B7930]">{soc.category}</span>
                  <span className="text-xs text-[#17231D]/55 tabular-nums">
                    {soc.memberCount} members
                  </span>
                </div>
                <h2 className="font-display font-bold text-base text-[#17231D] mt-1">
                  {soc.name}
                </h2>
                <p className="text-xs text-[#17231D]/70 mt-2 leading-relaxed">
                  {soc.description}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#17231D]/8 flex items-center justify-between text-xs text-[#17231D]/60">
                <span>{soc.convenorInfo}</span>
                <Users className="w-4 h-4 text-[#104832]" />
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Message Request Modal */}
      {introModalTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Send Message Request"
        >
          <form
            onSubmit={handleSendMessageRequest}
            className="bg-white rounded-2xl border border-[#17231D]/10 max-w-md w-full p-6 space-y-4"
          >
            <h3 className="font-display font-bold text-lg">
              Message Request to {introModalTarget.fullName}
            </h3>
            <p className="text-xs text-[#17231D]/65">
              A 1-to-1 conversation opens only after {introModalTarget.fullName} accepts your request.
            </p>
            <textarea
              rows={3}
              value={introText}
              onChange={(e) => setIntroText(e.target.value)}
              placeholder="Write a short introduction..."
              className="w-full p-3 rounded-xl border border-[#17231D]/15 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIntroModalTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#17231D]/15 text-sm min-h-[42px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0B7930] text-white text-sm font-semibold min-h-[42px]"
              >
                Send Request
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Safe Public Profile Sheet (Email and Roll Number strictly omitted!) */}
      {selectedStudent && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Student Profile"
        >
          <div className="bg-white rounded-2xl border border-[#17231D]/10 max-w-md w-full p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-[#104832] text-white flex items-center justify-center font-semibold">
                  {selectedStudent.avatarSeed}
                </div>
                <div>
                  <h3 className="font-display font-bold text-lg">
                    {selectedStudent.fullName}
                  </h3>
                  <p className="text-xs text-[#17231D]/60">
                    @{selectedStudent.username} · CVS Verified Student
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                aria-label="Close profile"
                className="p-2 rounded-lg hover:bg-[#F1F5F2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-[#17231D]/75 space-y-1">
              <div>
                Programme: <strong>{getProgrammeById(selectedStudent.programmeId)?.name}</strong>
              </div>
              <div>
                Batch {selectedStudent.admissionYear}
                {selectedStudent.semester > 0 ? ` · Semester ${selectedStudent.semester}` : ''}
              </div>
              {selectedStudent.bio && <p className="pt-2 text-sm">{selectedStudent.bio}</p>}
            </div>

            <div className="pt-3 border-t border-[#17231D]/10 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleReportUser(selectedStudent.id)}
                className="px-3 py-2 rounded-xl border border-[#17231D]/15 text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Flag className="w-3.5 h-3.5" /> Report
              </button>
              <button
                type="button"
                onClick={() => handleBlockUser(selectedStudent.id)}
                className="px-3 py-2 rounded-xl border border-red-200 text-red-700 text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Ban className="w-3.5 h-3.5" /> Block User
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
