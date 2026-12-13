import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Edit3,
  Flag,
  Heart,
  HelpCircle,
  Home,
  Image as ImageIcon,
  Lock,
  MessageCircle,
  MoreHorizontal,
  Plus,
  Search,
  Send,
  Share2,
  Shield,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { getExpectedAcademicYear, getProgrammeById } from '../shared/catalog';
import type {
  AcademicResource,
  CampusSociety,
  College,
  Conversation,
  FollowRelation,
  HelpSubmission,
  MessageRequest,
  NotificationItem,
  Post,
  PostAudience,
  PostTag,
  ReportRecord,
  UserAccount,
} from '../shared/types';
import { apiFetch, compressImageFile, formatRelativeTime } from '../utils/api';
import { CvsCrest, DuConnectLogo, PostMediaPreview } from './BrandArtwork';
import { ConnectTab } from './student/ConnectTab';
import { HelpTab } from './student/HelpTab';
import { ProfileTab } from './student/ProfileTab';
import { ResourcesTab } from './student/ResourcesTab';

type StudentTab = 'home' | 'connect' | 'resources' | 'help' | 'profile';

interface BlockedEntry {
  id: string;
  blockedId: string;
  blockedName: string;
  blockedUsername: string;
}

interface CampusBootstrapResponse {
  posts: Post[];
  students: UserAccount[];
  follows: FollowRelation[];
  blocks: BlockedEntry[];
  messageRequests: MessageRequest[];
  conversations: Conversation[];
  societies: CampusSociety[];
  resources: AcademicResource[];
  helpSubmissions: HelpSubmission[];
  reports: ReportRecord[];
}

interface StudentWorkspaceProps {
  user: UserAccount;
  college?: College;
  notifications: NotificationItem[];
  onUserUpdated: (user: UserAccount) => void;
  onAccountDeleted: () => void;
  onRevoked: () => void;
  onLogout: () => void;
}

export function StudentWorkspace({
  user,
  college,
  notifications: initialNotifications,
  onUserUpdated,
  onAccountDeleted,
  onRevoked,
  onLogout,
}: StudentWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<StudentTab>('home');
  const [feedMode, setFeedMode] = useState<'Campus' | 'Following'>('Campus');
  const [data, setData] = useState<CampusBootstrapResponse | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialNotifications);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Header Overlays
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNotifications, setShowNotifications] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Create / Edit Post State
  const [postText, setPostText] = useState('');
  const [postTag, setPostTag] = useState<PostTag>('Campus Life');
  const [postAudience, setPostAudience] = useState<PostAudience>('Approved Followers');
  const [postPhoto, setPostPhoto] = useState('');
  const [postError, setPostError] = useState('');
  const [publishing, setPublishing] = useState(false);

  // Post interactions
  const [openCommentsFor, setOpenCommentsFor] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [openMenuFor, setOpenMenuFor] = useState<string | null>(null);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [editText, setEditText] = useState('');
  const [toast, setToast] = useState('');

  const loadCampusData = useCallback(async () => {
    try {
      const [campusRes, meRes] = await Promise.all([
        apiFetch<CampusBootstrapResponse>('/api/campus/bootstrap', { userId: user.id }),
        apiFetch<{ user: UserAccount; notifications: NotificationItem[] }>('/api/me', {
          userId: user.id,
        }),
      ]);
      setData(campusRes);
      setNotifications(meRes.notifications || []);
      if (meRes.user.verificationStatus !== 'Approved') {
        onUserUpdated(meRes.user);
        onRevoked();
      }
      setError('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load campus feed.';
      if (msg.toLowerCase().includes('locked') || msg.toLowerCase().includes('session')) {
        onRevoked();
        return;
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [user.id, onRevoked, onUserUpdated]);

  useEffect(() => {
    loadCampusData();
  }, [loadCampusData]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const studentById = useCallback(
    (id: string) => {
      if (id === user.id) return user;
      return data?.students.find((s) => s.id === id);
    },
    [data, user]
  );

  const followingIds = useMemo(() => {
    if (!data) return new Set<string>();
    return new Set(
      data.follows
        .filter((f) => f.followerId === user.id && f.status === 'approved')
        .map((f) => f.targetId)
    );
  }, [data, user.id]);

  const feedPosts = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.posts.filter((p) => {
      if (feedMode === 'Following' && p.authorId !== user.id && !followingIds.has(p.authorId)) {
        return false;
      }
      if (q) {
        const author = studentById(p.authorId);
        const matchText = p.text.toLowerCase().includes(q);
        const matchAuthor =
          author?.fullName.toLowerCase().includes(q) ||
          author?.username.toLowerCase().includes(q);
        if (!matchText && !matchAuthor) return false;
      }
      return true;
    });
  }, [data, feedMode, followingIds, searchQuery, studentById, user.id]);

  async function handlePhotoUpload(file: File | undefined) {
    if (!file) return;
    setPostError('');
    try {
      const compressed = await compressImageFile(file, 960, 0.72);
      setPostPhoto(compressed);
    } catch (err) {
      setPostError(err instanceof Error ? err.message : 'Photo compression failed.');
    }
  }

  async function handlePublishPost(e: React.FormEvent) {
    e.preventDefault();
    setPostError('');
    if (!postText.trim() && !postPhoto) {
      setPostError('Write something or attach a photo before publishing.');
      return;
    }
    setPublishing(true);
    try {
      const clientRequestId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await apiFetch('/api/posts', {
        method: 'POST',
        userId: user.id,
        body: JSON.stringify({
          text: postText,
          tag: postTag,
          audience: postAudience,
          photoDataUrl: postPhoto || undefined,
          clientRequestId,
        }),
      });
      setPostText('');
      setPostPhoto('');
      setPostAudience('Approved Followers');
      setShowCreateModal(false);
      setToast('Post published.');
      await loadCampusData();
    } catch (err) {
      setPostError(err instanceof Error ? err.message : 'Could not publish post.');
    } finally {
      setPublishing(false);
    }
  }

  async function handleToggleLike(postId: string) {
    await apiFetch(`/api/posts/${postId}/like`, { method: 'POST', userId: user.id });
    loadCampusData();
  }

  async function handleToggleSave(postId: string) {
    await apiFetch(`/api/posts/${postId}/save`, { method: 'POST', userId: user.id });
    loadCampusData();
  }

  async function handleAddComment(postId: string) {
    const text = (commentDrafts[postId] || '').trim();
    if (!text) return;
    await apiFetch(`/api/posts/${postId}/comments`, {
      method: 'POST',
      userId: user.id,
      body: JSON.stringify({ text }),
    });
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    loadCampusData();
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPost) return;
    await apiFetch(`/api/posts/${editingPost.id}`, {
      method: 'PATCH',
      userId: user.id,
      body: JSON.stringify({ text: editText }),
    });
    setEditingPost(null);
    loadCampusData();
  }

  async function handleDeletePost(postId: string) {
    await apiFetch(`/api/posts/${postId}`, { method: 'DELETE', userId: user.id });
    setOpenMenuFor(null);
    setToast('Post deleted.');
    loadCampusData();
  }

  async function handleReportPost(post: Post) {
    await apiFetch('/api/reports', {
      method: 'POST',
      userId: user.id,
      body: JSON.stringify({
        targetType: 'post',
        targetId: post.id,
        targetOwnerId: post.authorId,
        reason: 'Community regulation review',
        details: 'Reported anonymously from campus feed.',
      }),
    });
    setOpenMenuFor(null);
    setToast('Report submitted confidentially.');
  }

  async function handleBlockAuthor(authorId: string) {
    await apiFetch('/api/blocks', {
      method: 'POST',
      userId: user.id,
      body: JSON.stringify({ targetId: authorId }),
    });
    setOpenMenuFor(null);
    setToast('User blocked in both directions.');
    loadCampusData();
  }

  async function handleMarkNotificationsRead() {
    await apiFetch('/api/notifications/read-all', { method: 'POST', userId: user.id });
    loadCampusData();
  }

  const myProgramme = getProgrammeById(user.programmeId);

  const navItems: { id: StudentTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'connect', label: 'Connect', icon: MessageCircle },
    { id: 'resources', label: 'Resources', icon: BookOpen },
    { id: 'help', label: 'Help', icon: HelpCircle },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F1F5F2] text-[#17231D]">
      {/* Compact Sticky Top Header (<= 54px on mobile for <15% sticky budget) */}
      <header className="sticky top-0 z-30 du-glass-surface border-b border-[#17231D]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[54px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <DuConnectLogo size={26} />
            <div className="min-w-0">
              <div className="font-display font-bold text-base leading-none text-[#17231D] truncate">
                DU Connect
              </div>
              <div className="text-[11px] text-[#17231D]/60 leading-none mt-0.5 truncate">
                {college?.shortName || 'CVS'} · Student Community
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowSearch((v) => !v);
                setShowNotifications(false);
              }}
              aria-label="Search campus"
              className="w-10 h-10 rounded-xl hover:bg-[#17231D]/6 flex items-center justify-center text-[#17231D]/80"
            >
              <Search className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowNotifications((v) => !v);
                setShowSearch(false);
              }}
              aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
              className="relative w-10 h-10 rounded-xl hover:bg-[#17231D]/6 flex items-center justify-center text-[#17231D]/80"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#0B7930] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              aria-label="Create new post"
              className="h-10 px-3 sm:px-3.5 rounded-xl bg-[#0B7930] hover:bg-[#104832] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Create</span>
            </button>
          </div>
        </div>

        {/* Inline Search Bar */}
        {showSearch && (
          <div className="border-t border-[#17231D]/8 bg-white px-4 py-2.5">
            <div className="max-w-3xl mx-auto flex items-center gap-2">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setActiveTab('home');
                }}
                placeholder="Search posts or CVS student names..."
                className="flex-1 h-10 px-3.5 rounded-xl border border-[#17231D]/15 text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setShowSearch(false);
                }}
                className="text-xs font-medium px-3 h-10 rounded-xl border border-[#17231D]/15"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Notifications Dropdown */}
      {showNotifications && (
        <div className="fixed right-4 top-16 z-40 w-[calc(100%-2rem)] max-w-sm bg-white rounded-2xl border border-[#17231D]/12 shadow-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-sm">Notifications</span>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkNotificationsRead}
                  className="text-xs font-medium text-[#0B7930] hover:underline"
                >
                  Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowNotifications(false)}
                aria-label="Close notifications"
                className="p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="divide-y divide-[#17231D]/8 max-h-72 overflow-y-auto">
            {notifications.map((n) => (
              <div key={n.id} className="py-2.5">
                <div className="text-xs font-semibold text-[#17231D]">
                  {n.title} {!n.read && <span className="text-[#0B7930]">· Unread</span>}
                </div>
                <p className="text-xs text-[#17231D]/70 mt-0.5">{n.body}</p>
              </div>
            ))}
            {notifications.length === 0 && (
              <p className="py-4 text-xs text-[#17231D]/60 text-center">No notifications yet.</p>
            )}
          </div>
        </div>
      )}

      {/* Main 3-Zone Responsive Layout (Desktop 1440px Left Rail + Center + Right Info Rail; Mobile 360px single column) */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 pb-24 lg:pb-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Desktop Left Rail */}
        <aside className="hidden lg:block lg:col-span-3 sticky top-20 space-y-4">
          <nav
            aria-label="Primary student navigation"
            className="bg-white rounded-2xl border border-[#17231D]/10 p-2.5 space-y-1"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[#0B7930] text-white'
                      : 'text-[#17231D]/75 hover:bg-[#F1F5F2] hover:text-[#17231D]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="bg-white rounded-2xl border border-[#17231D]/10 p-4 space-y-3">
            <div className="flex items-center gap-3">
              <CvsCrest size={38} />
              <div className="min-w-0">
                <div className="font-display font-semibold text-sm truncate">
                  {college?.name || 'College of Vocational Studies'}
                </div>
                <div className="text-xs text-[#17231D]/60">Isolated Pilot Network</div>
              </div>
            </div>
            <div className="pt-2 border-t border-[#17231D]/8 text-xs text-[#17231D]/70 space-y-1">
              <div className="font-medium text-[#17231D]">{myProgramme?.name}</div>
              <div className="tabular-nums">
                Batch {user.admissionYear} · Year {getExpectedAcademicYear(user.admissionYear)} · Sem {user.semester}
              </div>
            </div>
          </div>
        </aside>

        {/* Primary Center Content */}
        <main className="lg:col-span-6 space-y-4 min-w-0">
          {toast && (
            <div className="px-4 py-2.5 rounded-xl bg-[#17231D] text-white text-xs flex items-center justify-between">
              <span>{toast}</span>
              <button type="button" onClick={() => setToast('')} aria-label="Dismiss toast">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-center justify-between">
              <span>{error}</span>
              <button
                type="button"
                onClick={loadCampusData}
                className="text-xs font-semibold underline"
              >
                Retry
              </button>
            </div>
          )}

          {loading || !data ? (
            <div className="space-y-4">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="bg-white rounded-2xl border border-[#17231D]/10 p-5 h-44 animate-pulse"
                />
              ))}
            </div>
          ) : (
            <>
              {activeTab === 'home' && (
                <div className="space-y-4">
                  {/* Campus vs Following Chronological Feed Tabs */}
                  <div className="bg-white rounded-2xl border border-[#17231D]/10 p-1.5 grid grid-cols-2 gap-1.5">
                    {(['Campus', 'Following'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setFeedMode(tab)}
                        className={`h-10 rounded-xl text-sm font-semibold transition-colors ${
                          feedMode === tab
                            ? 'bg-[#0B7930] text-white'
                            : 'text-[#17231D]/70 hover:bg-[#F1F5F2]'
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>

                  {/* Quick Compose Trigger */}
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(true)}
                    className="w-full bg-white rounded-2xl border border-[#17231D]/10 p-4 flex items-center justify-between gap-3 hover:border-[#0B7930] transition-colors text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-[#104832] text-white flex items-center justify-center text-xs font-semibold shrink-0">
                        {user.avatarSeed}
                      </div>
                      <span className="text-sm text-[#17231D]/55 truncate">
                        What&apos;s happening on your campus, {user.fullName.split(' ')[0]}?
                      </span>
                    </div>
                    <span className="px-3 py-1.5 rounded-xl bg-[#F1F5F2] text-xs font-semibold text-[#104832] shrink-0">
                      New Post
                    </span>
                  </button>

                  {/* Chronological Feed Posts */}
                  {feedPosts.map((post) => {
                    const author = studentById(post.authorId);
                    const authorProg = getProgrammeById(author?.programmeId || '');
                    const liked = post.likedBy.includes(user.id);
                    const saved = post.savedBy.includes(user.id);
                    const isMine = post.authorId === user.id;

                    return (
                      <article
                        key={post.id}
                        className="bg-white rounded-2xl border border-[#17231D]/10 p-4 sm:p-5 space-y-3.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-full bg-[#F1F5F2] border border-[#17231D]/10 flex items-center justify-center text-xs font-semibold text-[#104832] shrink-0">
                              {author?.avatarSeed || 'DU'}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-display font-semibold text-sm text-[#17231D] truncate">
                                  {author?.username || 'cvs.student'}
                                </span>
                                <CheckCircle2
                                  className="w-3.5 h-3.5 text-[#0B7930] shrink-0"
                                  aria-label="Verified CVS student"
                                />
                              </div>
                              <div className="text-xs text-[#17231D]/60 truncate">
                                {authorProg?.shortName || 'CVS'} · Year{' '}
                                {getExpectedAcademicYear(author?.admissionYear || 2024)} ·{' '}
                                {formatRelativeTime(post.createdAt)} · {post.audience}
                              </div>
                            </div>
                          </div>

                          <div className="relative shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenMenuFor(openMenuFor === post.id ? null : post.id)
                              }
                              aria-label={`Post actions for ${author?.username}`}
                              className="w-9 h-9 rounded-lg hover:bg-[#F1F5F2] flex items-center justify-center text-[#17231D]/60"
                            >
                              <MoreHorizontal className="w-4 h-4" />
                            </button>

                            {openMenuFor === post.id && (
                              <div className="absolute right-0 mt-1 w-44 bg-white rounded-xl border border-[#17231D]/12 shadow-lg py-1 z-20 text-xs">
                                {isMine ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingPost(post);
                                        setEditText(post.text);
                                        setOpenMenuFor(null);
                                      }}
                                      className="w-full px-3.5 py-2 text-left hover:bg-[#F1F5F2] flex items-center gap-2"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" /> Edit Post
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeletePost(post.id)}
                                      className="w-full px-3.5 py-2 text-left text-red-700 hover:bg-red-50 flex items-center gap-2"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" /> Delete Post
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleReportPost(post)}
                                      className="w-full px-3.5 py-2 text-left hover:bg-[#F1F5F2] flex items-center gap-2"
                                    >
                                      <Flag className="w-3.5 h-3.5" /> Report Post
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleBlockAuthor(post.authorId)}
                                      className="w-full px-3.5 py-2 text-left text-red-700 hover:bg-red-50 flex items-center gap-2"
                                    >
                                      <Shield className="w-3.5 h-3.5" /> Block User
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {post.text && (
                          <p className="text-sm text-[#17231D] leading-relaxed whitespace-pre-line">
                            {post.text}
                          </p>
                        )}

                        {post.photoDataUrl && (
                          <PostMediaPreview
                            src={post.photoDataUrl}
                            alt={post.photoAlt || 'Campus photo'}
                            caption={post.photoCaption}
                          />
                        )}

                        <div className="pt-1 flex items-center justify-between border-t border-[#17231D]/8">
                          <div className="flex items-center gap-1 sm:gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleLike(post.id)}
                              aria-label={liked ? 'Unlike post' : 'Like post'}
                              className={`h-10 px-2.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                                liked
                                  ? 'text-red-700 bg-red-50'
                                  : 'text-[#17231D]/70 hover:bg-[#F1F5F2]'
                              }`}
                            >
                              <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
                              <span className="tabular-nums">{post.likedBy.length}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setOpenCommentsFor(openCommentsFor === post.id ? null : post.id)
                              }
                              aria-label="Toggle comments"
                              className="h-10 px-2.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium text-[#17231D]/70 hover:bg-[#F1F5F2]"
                            >
                              <MessageCircle className="w-4 h-4" />
                              <span className="tabular-nums">{post.comments.length}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setToast('Internal campus post reference copied.');
                              }}
                              aria-label="Share post internally"
                              className="h-10 px-2.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium text-[#17231D]/70 hover:bg-[#F1F5F2]"
                            >
                              <Share2 className="w-4 h-4" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleToggleSave(post.id)}
                            aria-label={saved ? 'Remove bookmark' : 'Save post'}
                            className={`h-10 px-2.5 rounded-xl inline-flex items-center gap-1 text-xs font-medium ${
                              saved
                                ? 'text-[#0B7930] bg-[#0B7930]/10'
                                : 'text-[#17231D]/70 hover:bg-[#F1F5F2]'
                            }`}
                          >
                            <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                          </button>
                        </div>

                        {openCommentsFor === post.id && (
                          <div className="pt-2 space-y-2.5 border-t border-[#17231D]/8">
                            {post.comments.map((c) => {
                              const cAuthor = studentById(c.authorId);
                              return (
                                <div key={c.id} className="text-xs bg-[#F1F5F2] rounded-xl p-2.5">
                                  <span className="font-semibold text-[#104832]">
                                    @{cAuthor?.username || 'student'}:{' '}
                                  </span>
                                  <span>{c.text}</span>
                                </div>
                              );
                            })}
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={commentDrafts[post.id] || ''}
                                onChange={(e) =>
                                  setCommentDrafts((prev) => ({
                                    ...prev,
                                    [post.id]: e.target.value,
                                  }))
                                }
                                placeholder="Add a comment..."
                                className="flex-1 h-10 px-3 rounded-xl border border-[#17231D]/15 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => handleAddComment(post.id)}
                                aria-label="Post comment"
                                className="h-10 px-3.5 rounded-xl bg-[#0B7930] text-white text-xs font-semibold inline-flex items-center gap-1"
                              >
                                <Send className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}

                  {feedPosts.length === 0 && (
                    <div className="bg-white rounded-2xl border border-[#17231D]/10 p-10 text-center space-y-3">
                      <p className="font-display font-semibold text-base">
                        {feedMode === 'Following'
                          ? 'Your Following feed is quiet.'
                          : 'No campus posts match your search.'}
                      </p>
                      <p className="text-xs text-[#17231D]/65 max-w-sm mx-auto">
                        Follow verified CVS classmates in Connect or publish a campus update.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('connect')}
                        className="px-4 py-2 rounded-xl bg-[#0B7930] text-white text-xs font-semibold min-h-[40px]"
                      >
                        Discover CVS Students
                      </button>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'connect' && (
                <ConnectTab
                  user={user}
                  students={data.students}
                  follows={data.follows}
                  messageRequests={data.messageRequests}
                  conversations={data.conversations}
                  societies={data.societies}
                  onRefresh={loadCampusData}
                />
              )}

              {activeTab === 'resources' && (
                <ResourcesTab
                  user={user}
                  resources={data.resources}
                  onResourcesChange={loadCampusData}
                />
              )}

              {activeTab === 'help' && (
                <HelpTab
                  user={user}
                  students={data.students}
                  helpSubmissions={data.helpSubmissions}
                  reports={data.reports}
                  onRefresh={loadCampusData}
                />
              )}

              {activeTab === 'profile' && (
                <ProfileTab
                  user={user}
                  posts={data.posts}
                  follows={data.follows}
                  blocks={data.blocks}
                  onRefresh={loadCampusData}
                  onUserUpdated={onUserUpdated}
                  onAccountDeleted={onAccountDeleted}
                  onLogout={onLogout}
                />
              )}
            </>
          )}
        </main>

        {/* Desktop Right Context Rail */}
        <aside className="hidden lg:block lg:col-span-3 sticky top-20 space-y-4">
          <div className="bg-white rounded-2xl border border-[#17231D]/10 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-sm">CVS Societies</h2>
              <button
                type="button"
                onClick={() => setActiveTab('connect')}
                className="text-xs font-medium text-[#0B7930] hover:underline"
              >
                View all
              </button>
            </div>
            <div className="divide-y divide-[#17231D]/8">
              {(data?.societies || []).slice(0, 4).map((s) => (
                <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{s.name}</div>
                    <div className="text-[11px] text-[#17231D]/55 truncate">{s.category}</div>
                  </div>
                  <Users className="w-3.5 h-3.5 text-[#17231D]/40 shrink-0" />
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#17231D]/10 p-5 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#104832]">
              <Lock className="w-3.5 h-3.5" />
              <span>Privacy & Isolation Active</span>
            </div>
            <p className="text-xs text-[#17231D]/65 leading-relaxed">
              Your feed, messages, and academic library are restricted to verified College of Vocational Studies students.
            </p>
          </div>
        </aside>
      </div>

      {/* Fixed 5-Tab Mobile Bottom Navigation (56px tall — keeps sticky sum under 15% of 844px mobile viewport) */}
      <nav
        aria-label="Mobile student navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 du-glass-surface border-t border-[#17231D]/10"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                  active ? 'text-[#0B7930] font-semibold' : 'text-[#17231D]/60'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Create Post Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Create New Post"
        >
          <form
            onSubmit={handlePublishPost}
            className="bg-white rounded-2xl border border-[#17231D]/10 max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg">New Post</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close post composer"
                className="p-2 rounded-lg hover:bg-[#F1F5F2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {postPhoto ? (
              <div className="relative">
                <img
                  src={postPhoto}
                  alt="Post upload preview"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-56 object-cover rounded-xl border border-[#17231D]/10"
                />
                <button
                  type="button"
                  onClick={() => setPostPhoto('')}
                  className="absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-black/70 text-white text-xs"
                >
                  Remove
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center gap-1.5 h-28 rounded-xl border border-dashed border-[#17231D]/20 bg-[#F1F5F2]/60 hover:bg-[#F1F5F2] cursor-pointer text-xs text-[#17231D]/70">
                <ImageIcon className="w-5 h-5 text-[#0B7930]" />
                <span>Add a photo (auto-compressed for mobile speed)</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
                />
              </label>
            )}

            <textarea
              rows={4}
              maxLength={1000}
              value={postText}
              onChange={(e) => setPostText(e.target.value)}
              placeholder="What's happening on your campus?"
              aria-label="Post text"
              className="w-full p-3.5 rounded-xl border border-[#17231D]/15 text-sm focus:outline-none focus:border-[#0B7930]"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="post-audience" className="block text-xs font-medium mb-1">
                  Audience
                </label>
                <select
                  id="post-audience"
                  value={postAudience}
                  onChange={(e) => setPostAudience(e.target.value as PostAudience)}
                  className="w-full h-10 px-3 rounded-xl border border-[#17231D]/15 text-xs bg-white"
                >
                  <option value="Approved Followers">Approved Followers (Default)</option>
                  <option value="Campus">Campus (All Verified CVS)</option>
                </select>
              </div>
              <div>
                <label htmlFor="post-tag" className="block text-xs font-medium mb-1">
                  Topic
                </label>
                <select
                  id="post-tag"
                  value={postTag}
                  onChange={(e) => setPostTag(e.target.value as PostTag)}
                  className="w-full h-10 px-3 rounded-xl border border-[#17231D]/15 text-xs bg-white"
                >
                  {['Campus Life', 'Academic', 'Opportunity', 'Question'].map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {postError && <p className="text-xs text-red-700">{postError}</p>}

            <button
              type="submit"
              disabled={publishing}
              className="w-full h-11 rounded-xl bg-[#0B7930] hover:bg-[#104832] text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {publishing ? 'Publishing...' : 'Publish Post'}
            </button>
          </form>
        </div>
      )}

      {/* Edit Post Modal */}
      {editingPost && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Post"
        >
          <form
            onSubmit={handleSaveEdit}
            className="bg-white rounded-2xl border border-[#17231D]/10 max-w-md w-full p-6 space-y-4"
          >
            <h2 className="font-display font-bold text-lg">Edit Post</h2>
            <textarea
              rows={4}
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              className="w-full p-3 rounded-xl border border-[#17231D]/15 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="px-4 py-2 rounded-xl border border-[#17231D]/15 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0B7930] text-white text-sm font-semibold"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
