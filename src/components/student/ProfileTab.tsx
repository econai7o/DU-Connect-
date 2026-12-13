import React, { useState } from 'react';
import {
  Bookmark,
  Grid,
  LogOut,
  Shield,
  Trash2,
  UserX,
} from 'lucide-react';
import { getProgrammeById } from '../../shared/catalog';
import type { FollowRelation, Post, UserAccount } from '../../shared/types';
import { apiFetch } from '../../utils/api';
import { PostMediaPreview } from '../BrandArtwork';

interface BlockedEntry {
  id: string;
  blockedId: string;
  blockedName: string;
  blockedUsername: string;
}

interface ProfileTabProps {
  user: UserAccount;
  posts: Post[];
  follows: FollowRelation[];
  blocks: BlockedEntry[];
  onRefresh: () => void;
  onUserUpdated: (user: UserAccount) => void;
  onAccountDeleted: () => void;
  onLogout: () => void;
}

export function ProfileTab({
  user,
  posts,
  follows,
  blocks,
  onRefresh,
  onUserUpdated,
  onAccountDeleted,
  onLogout,
}: ProfileTabProps) {
  const [view, setView] = useState<'posts' | 'saved' | 'settings'>('posts');
  const [editOpen, setEditOpen] = useState(false);
  const [fullName, setFullName] = useState(user.fullName);
  const [bio, setBio] = useState(user.bio);
  const [showSem, setShowSem] = useState(user.showSemesterPublicly);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const myPosts = posts.filter((p) => p.authorId === user.id);
  const savedPosts = posts.filter((p) => p.savedBy.includes(user.id));
  const followersCount = follows.filter(
    (f) => f.targetId === user.id && f.status === 'approved'
  ).length;
  const followingCount = follows.filter(
    (f) => f.followerId === user.id && f.status === 'approved'
  ).length;

  const programme = getProgrammeById(user.programmeId);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiFetch<{ user: UserAccount }>('/api/me/profile', {
      method: 'PATCH',
      userId: user.id,
      body: JSON.stringify({
        fullName,
        bio,
        showSemesterPublicly: showSem,
      }),
    });
    onUserUpdated(res.user);
    setEditOpen(false);
  }

  async function handleUnblock(targetId: string) {
    await apiFetch(`/api/blocks/${targetId}`, {
      method: 'DELETE',
      userId: user.id,
    });
    onRefresh();
  }

  async function handleDeleteAccount() {
    await apiFetch('/api/me', {
      method: 'DELETE',
      userId: user.id,
    });
    onAccountDeleted();
  }

  const activeList = view === 'saved' ? savedPosts : myPosts;

  return (
    <div className="space-y-5">
      {/* Personal Identity Header */}
      <section className="bg-white rounded-2xl border border-[#17231D]/10 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-[#104832] text-white flex items-center justify-center font-display font-bold text-xl shrink-0">
              {user.avatarSeed}
            </div>
            <div>
              <h1 className="font-display font-bold text-xl text-[#17231D]">
                {user.fullName}
              </h1>
              <div className="text-xs text-[#17231D]/65 mt-0.5">
                @{user.username} · CVS · {programme?.shortName || programme?.name} · {user.admissionYear} Batch
              </div>
              {user.bio && (
                <p className="text-sm text-[#17231D]/80 mt-2 max-w-lg">{user.bio}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-6 text-center">
            <div>
              <div className="font-display font-bold text-lg tabular-nums">{myPosts.length}</div>
              <div className="text-[11px] text-[#17231D]/60">Posts</div>
            </div>
            <div>
              <div className="font-display font-bold text-lg tabular-nums">{followersCount}</div>
              <div className="text-[11px] text-[#17231D]/60">Followers</div>
            </div>
            <div>
              <div className="font-display font-bold text-lg tabular-nums">{followingCount}</div>
              <div className="text-[11px] text-[#17231D]/60">Following</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mt-5">
          <button
            type="button"
            onClick={() => setEditOpen((v) => !v)}
            className="h-10 rounded-xl border border-[#17231D]/15 hover:bg-[#F1F5F2] text-xs font-semibold"
          >
            {editOpen ? 'Close Edit' : 'Edit Profile'}
          </button>
          <button
            type="button"
            onClick={() => setView(view === 'settings' ? 'posts' : 'settings')}
            className="h-10 rounded-xl border border-[#17231D]/15 hover:bg-[#F1F5F2] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <Shield className="w-3.5 h-3.5" />
            Privacy & Safety
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="col-span-2 sm:col-span-1 h-10 rounded-xl border border-[#17231D]/15 hover:bg-[#F1F5F2] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            Switch / Logout
          </button>
        </div>

        {editOpen && (
          <form
            onSubmit={handleSaveProfile}
            className="mt-5 pt-5 border-t border-[#17231D]/10 space-y-3.5"
          >
            <div>
              <label htmlFor="prof-name" className="block text-xs font-medium mb-1">
                Display Name
              </label>
              <input
                id="prof-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[#17231D]/15 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prof-bio" className="block text-xs font-medium mb-1">
                Bio
              </label>
              <textarea
                id="prof-bio"
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full p-3 rounded-xl border border-[#17231D]/15 text-sm"
              />
            </div>
            <label className="flex items-center gap-2.5 text-xs cursor-pointer min-h-[36px]">
              <input
                type="checkbox"
                checked={showSem}
                onChange={(e) => setShowSem(e.target.checked)}
                className="w-4 h-4 accent-[#0B7930]"
              />
              Show current semester on my public campus profile
            </label>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#0B7930] text-white text-xs font-semibold min-h-[40px]"
            >
              Save Profile Changes
            </button>
          </form>
        )}
      </section>

      {/* Posts / Saved / Privacy Switcher */}
      <div className="bg-white rounded-2xl border border-[#17231D]/10 p-2 grid grid-cols-3 gap-1">
        <button
          type="button"
          onClick={() => setView('posts')}
          className={`h-10 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
            view === 'posts' ? 'bg-[#0B7930] text-white' : 'text-[#17231D]/70 hover:bg-[#F1F5F2]'
          }`}
        >
          <Grid className="w-3.5 h-3.5" />
          My Posts ({myPosts.length})
        </button>
        <button
          type="button"
          onClick={() => setView('saved')}
          className={`h-10 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
            view === 'saved' ? 'bg-[#0B7930] text-white' : 'text-[#17231D]/70 hover:bg-[#F1F5F2]'
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" />
          Saved ({savedPosts.length})
        </button>
        <button
          type="button"
          onClick={() => setView('settings')}
          className={`h-10 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
            view === 'settings' ? 'bg-[#0B7930] text-white' : 'text-[#17231D]/70 hover:bg-[#F1F5F2]'
          }`}
        >
          <Shield className="w-3.5 h-3.5" />
          Settings
        </button>
      </div>

      {view === 'settings' ? (
        <div className="space-y-4">
          <section className="bg-white rounded-2xl border border-[#17231D]/10 p-5 space-y-3">
            <h2 className="font-display font-semibold text-base">
              Private Verification Record (Visible Only to You & Reviewers)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#F1F5F2]">
                <span className="text-[#17231D]/60">Verified Email: </span>
                <span className="font-mono">{user.email}</span>
              </div>
              <div className="p-3 rounded-xl bg-[#F1F5F2]">
                <span className="text-[#17231D]/60">College Roll Number: </span>
                <span className="font-mono">{user.rollNumber}</span>
              </div>
            </div>
          </section>

          <section className="bg-white rounded-2xl border border-[#17231D]/10 p-5 space-y-3">
            <h2 className="font-display font-semibold text-base">
              Blocked Users ({blocks.length})
            </h2>
            {blocks.length === 0 ? (
              <p className="text-xs text-[#17231D]/60">
                No blocked accounts. Unblocking does not automatically restore prior follow connections.
              </p>
            ) : (
              <div className="divide-y divide-[#17231D]/8">
                {blocks.map((b) => (
                  <div key={b.id} className="py-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5 text-sm">
                      <UserX className="w-4 h-4 text-[#17231D]/55" />
                      <span>
                        {b.blockedName} (@{b.blockedUsername})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUnblock(b.blockedId)}
                      className="px-3 py-1.5 rounded-lg border border-[#17231D]/15 text-xs font-medium"
                    >
                      Unblock
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white rounded-2xl border border-[#17231D]/10 p-5">
            <h2 className="font-display font-semibold text-base text-red-800">
              Delete Account
            </h2>
            <p className="text-xs text-[#17231D]/65 mt-1">
              Permanently revoke campus access and erase your personal account.
            </p>
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-red-300 text-red-700 text-xs font-semibold min-h-[40px]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete My Account
              </button>
            ) : (
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  className="px-4 py-2 rounded-xl bg-red-700 text-white text-xs font-semibold min-h-[40px]"
                >
                  Confirm Permanent Deletion
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-4 py-2 rounded-xl border border-[#17231D]/15 text-xs min-h-[40px]"
                >
                  Cancel
                </button>
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="space-y-4">
          {activeList.map((post) => (
            <article
              key={post.id}
              className="bg-white rounded-2xl border border-[#17231D]/10 p-5 space-y-3"
            >
              <div className="text-xs text-[#17231D]/60">
                {post.tag} · Audience: {post.audience}
              </div>
              <p className="text-sm text-[#17231D] leading-relaxed">{post.text}</p>
              {post.photoDataUrl && (
                <PostMediaPreview
                  src={post.photoDataUrl}
                  alt={post.photoAlt || 'Post photo'}
                  caption={post.photoCaption}
                />
              )}
            </article>
          ))}
          {activeList.length === 0 && (
            <div className="bg-white rounded-2xl border border-[#17231D]/10 p-8 text-center text-sm text-[#17231D]/60">
              {view === 'saved' ? 'No saved posts yet.' : 'You have not published any posts yet.'}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
