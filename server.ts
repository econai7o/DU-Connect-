import fs from 'fs';
import path from 'path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  canManageAssistantAdmin,
  canSendMessageInConversation,
  canTransitionMembership,
  canViewHelpSubmission,
  canViewIdDocument,
  canViewPost,
  canViewStudentProfile,
  hasAdminCapability,
  isApprovedActiveMember,
  isBlockedBetween,
  sanitizeReportForViewer,
  sanitizeUserForViewer,
} from './src/shared/accessControl';
import { emptyAdminCapabilities, getProgrammesForBatch } from './src/shared/catalog';
import type {
  AcademicResource,
  AdminCapabilities,
  AuditLogEntry,
  Conversation,
  HelpSubmission,
  Post,
  PostAudience,
  PostTag,
  ReportRecord,
  UserAccount,
  VerificationStatus,
} from './src/shared/types';
import { createSeedState, type DatabaseState } from './server/seedData';

const DATA_DIR = path.resolve(process.cwd(), '.duconnect-data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const BACKUP_PATH = path.join(DATA_DIR, 'backup.json');

function ensureStore(): DatabaseState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const seed = createSeedState();
    fs.writeFileSync(STORE_PATH, JSON.stringify(seed, null, 2));
    fs.writeFileSync(BACKUP_PATH, JSON.stringify(seed, null, 2));
    return seed;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    return JSON.parse(raw) as DatabaseState;
  } catch {
    const seed = createSeedState();
    fs.writeFileSync(STORE_PATH, JSON.stringify(seed, null, 2));
    return seed;
  }
}

let db: DatabaseState = ensureStore();

function saveDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(db, null, 2));
}

function addAuditLog(
  actor: UserAccount,
  collegeScope: string,
  action: string,
  targetType: string,
  targetId: string,
  reason: string
) {
  const entry: AuditLogEntry = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    collegeScope,
    action,
    targetType,
    targetId,
    reason,
  };
  db.auditLogs.unshift(entry);
}

function getRequestUser(req: express.Request): UserAccount | null {
  const userId = req.header('x-du-user-id');
  if (!userId) return null;
  const user = db.users.find((u) => u.id === userId && !u.deleted);
  return user || null;
}

function isAdminRole(user: UserAccount | null): boolean {
  return Boolean(
    user &&
      (user.role === 'super_admin' ||
        user.role === 'assistant_super_admin' ||
        user.role === 'college_admin')
  );
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  // Public directory & auth bootstrap (never leaks private student records!)
  app.get('/api/directory', (_req, res) => {
    res.json({
      colleges: db.colleges,
      demoAccounts: db.users
        .filter((u) => !u.deleted)
        .map((u) => ({
          id: u.id,
          fullName: u.fullName,
          username: u.username,
          role: u.role,
          collegeId: u.collegeId,
          verificationStatus: u.verificationStatus,
          programmeId: u.programmeId,
          admissionYear: u.admissionYear,
          semester: u.semester,
        })),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { identifier } = req.body as { identifier?: string };
    const clean = (identifier || '').trim().toLowerCase();
    if (!clean) {
      return res.status(400).json({ error: 'Enter your username or verified email.' });
    }
    const user = db.users.find(
      (u) =>
        !u.deleted &&
        (u.username.toLowerCase() === clean || u.email.toLowerCase() === clean || u.id === identifier)
    );
    if (!user) {
      return res.status(404).json({ error: 'No DU Connect account matches that username or email.' });
    }
    return res.json({ user });
  });

  app.post('/api/auth/register', (req, res) => {
    const {
      collegeId,
      fullName,
      username,
      email,
      rollNumber,
      admissionYear,
      programmeId,
      semester,
      idFrontPreview,
      idBackPreview,
    } = req.body as {
      collegeId?: string;
      fullName?: string;
      username?: string;
      email?: string;
      rollNumber?: string;
      admissionYear?: number;
      programmeId?: string;
      semester?: number;
      idFrontPreview?: string;
      idBackPreview?: string;
    };

    const college = db.colleges.find((c) => c.id === collegeId);
    if (!college || college.status !== 'Active' || !college.registrationOpen) {
      return res.status(403).json({
        error: 'Selected college is not currently active for student registration.',
      });
    }

    if (!fullName?.trim() || !username?.trim() || !email?.trim() || !rollNumber?.trim()) {
      return res.status(400).json({
        error: 'Full name, username, verified email, and college roll number are required.',
      });
    }
    if (!idFrontPreview || !idBackPreview) {
      return res.status(400).json({
        error: 'Both front and back college ID images are required for verification.',
      });
    }
    const batch = Number(admissionYear);
    const validProgs = getProgrammesForBatch(batch);
    if (!validProgs.some((p) => p.id === programmeId)) {
      return res.status(400).json({
        error: 'Selected programme is not valid for this admission batch.',
      });
    }

    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim().toLowerCase();
    if (
      db.users.some(
        (u) => !u.deleted && (u.username.toLowerCase() === cleanUsername || u.email.toLowerCase() === cleanEmail)
      )
    ) {
      return res.status(409).json({ error: 'Username or email is already registered.' });
    }

    const initials = fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() || '')
      .join('');

    const newUser: UserAccount = {
      id: `u-stud-${Date.now()}`,
      collegeId: college.id,
      role: 'student',
      fullName: fullName.trim(),
      username: cleanUsername,
      email: cleanEmail,
      emailVerified: true,
      rollNumber: rollNumber.trim().toUpperCase(),
      admissionYear: batch,
      programmeId: programmeId!,
      semester: Number(semester) || 1,
      bio: '',
      interests: [],
      avatarSeed: initials || 'DU',
      verificationStatus: 'Pending',
      idFrontPreview,
      idBackPreview,
      idSubmittedAt: new Date().toISOString(),
      statusReason: 'Application submitted and awaiting administrator verification.',
      decisionHistory: [],
      mfaEnabled: false,
      showSemesterPublicly: true,
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);
    saveDb();
    return res.status(201).json({ user: newUser });
  });

  // Current user profile & verification state
  app.get('/api/me', (req, res) => {
    const user = getRequestUser(req);
    if (!user) return res.status(401).json({ error: 'Session expired or invalid.' });
    const college = db.colleges.find((c) => c.id === user.collegeId);
    const myAsa = db.assistants.find((a) => a.userId === user.id) || null;
    const notifications = db.notifications.filter((n) => n.userId === user.id);
    return res.json({ user, college, myAsa, notifications });
  });

  // Correction submission by Pending/Correction Required student (never allows self-approval!)
  app.patch('/api/me/verification-resubmit', (req, res) => {
    const user = getRequestUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    const { fullName, rollNumber, programmeId, semester, idFrontPreview, idBackPreview } = req.body as Partial<UserAccount>;
    if (fullName?.trim()) user.fullName = fullName.trim();
    if (rollNumber?.trim()) user.rollNumber = rollNumber.trim().toUpperCase();
    if (programmeId) user.programmeId = programmeId;
    if (semester) user.semester = Number(semester);
    if (idFrontPreview) user.idFrontPreview = idFrontPreview;
    if (idBackPreview) user.idBackPreview = idBackPreview;

    // Resubmission always resets to Pending for human reviewer approval
    const prev = user.verificationStatus;
    if (prev === 'Correction Required' || prev === 'Draft' || prev === 'Rejected') {
      user.verificationStatus = 'Pending';
      user.statusReason = 'Updated details resubmitted for administrator review.';
      user.decisionHistory.unshift({
        id: `dec-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        fromStatus: prev,
        toStatus: 'Pending',
        reason: 'Student submitted requested correction.',
      });
    }
    saveDb();
    return res.json({ user });
  });

  // Profile updates (bio, interests, semester privacy)
  app.patch('/api/me/profile', (req, res) => {
    const user = getRequestUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    const { fullName, bio, interests, showSemesterPublicly } = req.body as Partial<UserAccount>;
    if (typeof fullName === 'string' && fullName.trim()) user.fullName = fullName.trim();
    if (typeof bio === 'string') user.bio = bio.slice(0, 240);
    if (Array.isArray(interests)) user.interests = interests.slice(0, 8);
    if (typeof showSemesterPublicly === 'boolean') user.showSemesterPublicly = showSemesterPublicly;
    saveDb();
    return res.json({ user });
  });

  // Account deletion (allowed even for pending users; immediately revokes access)
  app.delete('/api/me', (req, res) => {
    const user = getRequestUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    if (user.role === 'super_admin') {
      return res.status(400).json({ error: 'Founder Super Admin account cannot be self-deleted.' });
    }
    user.deleted = true;
    user.verificationStatus = 'Expired';
    user.statusReason = 'Account deleted by user.';
    addAuditLog(user, user.collegeId, 'DELETE_OWN_ACCOUNT', 'UserAccount', user.id, 'User initiated account erasure.');
    saveDb();
    return res.json({ ok: true });
  });

  // Notifications mark read
  app.post('/api/notifications/read-all', (req, res) => {
    const user = getRequestUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    db.notifications.forEach((n) => {
      if (n.userId === user.id) n.read = true;
    });
    saveDb();
    return res.json({ ok: true });
  });

  // Protected Student Campus Snapshot (Feed, People, Societies, Follow Requests, Blocks)
  app.get('/api/campus/bootstrap', (req, res) => {
    const viewer = getRequestUser(req);
    if (!viewer) return res.status(401).json({ error: 'Authentication required.' });
    if (!isApprovedActiveMember(viewer, db.colleges)) {
      return res.status(403).json({
        error: 'Campus access locked until your college membership is approved.',
        verificationStatus: viewer.verificationStatus,
      });
    }

    const visiblePosts = db.posts
      .filter((p) => canViewPost(viewer, p, db.colleges, db.blocks, db.follows, db.assistants))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const collegeUsers = db.users
      .filter(
        (u) =>
          !u.deleted &&
          u.collegeId === viewer.collegeId &&
          u.role === 'student' &&
          u.verificationStatus === 'Approved' &&
          !isBlockedBetween(viewer.id, u.id, db.blocks)
      )
      .map((u) => sanitizeUserForViewer(viewer, u, db.assistants));

    // Include blocked users list only for viewer's own settings
    const myBlocks = db.blocks
      .filter((b) => b.blockerId === viewer.id)
      .map((b) => {
        const target = db.users.find((u) => u.id === b.blockedId);
        return {
          ...b,
          blockedName: target?.fullName || 'Former User',
          blockedUsername: target?.username || 'user',
        };
      });

    const myFollows = db.follows.filter(
      (f) => f.collegeId === viewer.collegeId && (f.followerId === viewer.id || f.targetId === viewer.id)
    );

    const myMessageRequests = db.messageRequests.filter(
      (m) => m.collegeId === viewer.collegeId && (m.senderId === viewer.id || m.recipientId === viewer.id)
    );

    const myConversations = db.conversations.filter(
      (c) =>
        c.collegeId === viewer.collegeId &&
        c.participantIds.includes(viewer.id) &&
        !c.participantIds.some((pid) => pid !== viewer.id && isBlockedBetween(viewer.id, pid, db.blocks))
    );

    const societies = db.societies.filter((s) => s.collegeId === viewer.collegeId);
    const resources = db.resources.filter(
      (r) =>
        r.collegeId === viewer.collegeId &&
        (r.status === 'Approved' || r.suggestedByUserId === viewer.id || r.status === 'Broken Reported')
    );

    const helpSubmissions = db.helpSubmissions.filter((h) =>
      canViewHelpSubmission(viewer, h, db.colleges, db.assistants)
    );

    const myReports = db.reports
      .map((r) => sanitizeReportForViewer(viewer, r, db.assistants))
      .filter(Boolean);

    return res.json({
      posts: visiblePosts,
      students: collegeUsers,
      follows: myFollows,
      blocks: myBlocks,
      messageRequests: myMessageRequests,
      conversations: myConversations,
      societies,
      resources,
      helpSubmissions,
      reports: myReports,
    });
  });

  // Direct post URL enforcement test endpoint
  app.get('/api/posts/:id', (req, res) => {
    const viewer = getRequestUser(req);
    if (!viewer) return res.status(401).json({ error: 'Authentication required.' });
    const post = db.posts.find((p) => p.id === req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    if (!canViewPost(viewer, post, db.colleges, db.blocks, db.follows, db.assistants)) {
      return res.status(403).json({ error: 'Content unavailable due to college isolation, audience, or block policy.' });
    }
    return res.json({ post });
  });

  // Direct student profile endpoint
  app.get('/api/students/:id', (req, res) => {
    const viewer = getRequestUser(req);
    if (!viewer) return res.status(401).json({ error: 'Authentication required.' });
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target || !canViewStudentProfile(viewer, target, db.colleges, db.blocks, db.assistants)) {
      return res.status(403).json({ error: 'Profile unavailable.' });
    }
    return res.json({ student: sanitizeUserForViewer(viewer, target, db.assistants) });
  });

  // Protected ID Document fetch (never accessible to other students)
  app.get('/api/verification/documents/:userId', (req, res) => {
    const viewer = getRequestUser(req);
    if (!viewer) return res.status(401).json({ error: 'Authentication required.' });
    const target = db.users.find((u) => u.id === req.params.userId);
    if (!target) return res.status(404).json({ error: 'Record not found.' });
    if (!canViewIdDocument(viewer, target, db.assistants)) {
      return res.status(403).json({ error: 'ID photographs are private and restricted to authorised reviewers.' });
    }
    return res.json({
      idFrontPreview: target.idFrontPreview,
      idBackPreview: target.idBackPreview,
      rollNumber: target.rollNumber,
      email: target.email,
    });
  });

  // Create Post (with text/photo validation and duplicate prevention)
  app.post('/api/posts', (req, res) => {
    const user = getRequestUser(req);
    if (!user || !isApprovedActiveMember(user, db.colleges)) {
      return res.status(403).json({ error: 'Approved campus membership required to post.' });
    }
    const { text, tag, audience, photoDataUrl, photoAlt, photoCaption, clientRequestId } = req.body as {
      text?: string;
      tag?: PostTag;
      audience?: PostAudience;
      photoDataUrl?: string;
      photoAlt?: string;
      photoCaption?: string;
      clientRequestId?: string;
    };

    if (!text?.trim() && !photoDataUrl) {
      return res.status(400).json({ error: 'Add post text or a photo before publishing.' });
    }
    if (text && text.length > 1000) {
      return res.status(400).json({ error: 'Post text cannot exceed 1,000 characters.' });
    }

    if (clientRequestId && db.posts.some((p) => p.id === `post-${clientRequestId}`)) {
      const existing = db.posts.find((p) => p.id === `post-${clientRequestId}`);
      return res.json({ post: existing });
    }

    const post: Post = {
      id: clientRequestId ? `post-${clientRequestId}` : `post-${Date.now()}`,
      collegeId: user.collegeId,
      authorId: user.id,
      text: (text || '').trim(),
      tag: tag || 'Campus Life',
      audience: audience || 'Approved Followers',
      photoDataUrl: photoDataUrl || undefined,
      photoAlt: photoAlt || 'Campus post attachment',
      photoCaption: photoCaption || undefined,
      likedBy: [],
      savedBy: [],
      comments: [],
      createdAt: new Date().toISOString(),
    };

    db.posts.unshift(post);
    saveDb();
    return res.status(201).json({ post });
  });

  app.patch('/api/posts/:id', (req, res) => {
    const user = getRequestUser(req);
    const post = db.posts.find((p) => p.id === req.params.id);
    if (!user || !post) return res.status(404).json({ error: 'Post not found.' });
    if (post.authorId !== user.id) {
      return res.status(403).json({ error: 'Only the author can edit this post.' });
    }
    const { text, audience } = req.body as { text?: string; audience?: PostAudience };
    if (typeof text === 'string') post.text = text.trim().slice(0, 1000);
    if (audience) post.audience = audience;
    post.updatedAt = new Date().toISOString();
    saveDb();
    return res.json({ post });
  });

  app.delete('/api/posts/:id', (req, res) => {
    const user = getRequestUser(req);
    const idx = db.posts.findIndex((p) => p.id === req.params.id);
    if (!user || idx === -1) return res.status(404).json({ error: 'Post not found.' });
    if (db.posts[idx].authorId !== user.id) {
      return res.status(403).json({ error: 'Only the author can delete their post.' });
    }
    db.posts.splice(idx, 1);
    saveDb();
    return res.json({ ok: true });
  });

  app.post('/api/posts/:id/like', (req, res) => {
    const user = getRequestUser(req);
    const post = db.posts.find((p) => p.id === req.params.id);
    if (!user || !post) return res.status(404).json({ error: 'Post not found.' });
    if (!canViewPost(user, post, db.colleges, db.blocks, db.follows, db.assistants)) {
      return res.status(403).json({ error: 'Cannot interact with unavailable post.' });
    }
    if (post.likedBy.includes(user.id)) {
      post.likedBy = post.likedBy.filter((id) => id !== user.id);
    } else {
      post.likedBy.push(user.id);
    }
    saveDb();
    return res.json({ post });
  });

  app.post('/api/posts/:id/save', (req, res) => {
    const user = getRequestUser(req);
    const post = db.posts.find((p) => p.id === req.params.id);
    if (!user || !post) return res.status(404).json({ error: 'Post not found.' });
    if (!canViewPost(user, post, db.colleges, db.blocks, db.follows, db.assistants)) {
      return res.status(403).json({ error: 'Cannot bookmark unavailable post.' });
    }
    if (post.savedBy.includes(user.id)) {
      post.savedBy = post.savedBy.filter((id) => id !== user.id);
    } else {
      post.savedBy.push(user.id);
    }
    saveDb();
    return res.json({ post });
  });

  app.post('/api/posts/:id/comments', (req, res) => {
    const user = getRequestUser(req);
    const post = db.posts.find((p) => p.id === req.params.id);
    if (!user || !post) return res.status(404).json({ error: 'Post not found.' });
    if (!canViewPost(user, post, db.colleges, db.blocks, db.follows, db.assistants)) {
      return res.status(403).json({ error: 'Cannot comment on unavailable post.' });
    }
    const { text } = req.body as { text?: string };
    if (!text?.trim()) return res.status(400).json({ error: 'Comment cannot be empty.' });
    post.comments.push({
      id: `cmt-${Date.now()}`,
      postId: post.id,
      authorId: user.id,
      text: text.trim().slice(0, 400),
      createdAt: new Date().toISOString(),
    });
    if (post.authorId !== user.id) {
      db.notifications.unshift({
        id: `notif-${Date.now()}`,
        userId: post.authorId,
        collegeId: user.collegeId,
        type: 'comment',
        title: 'New Comment',
        body: `${user.fullName} commented on your post.`,
        read: false,
        createdAt: new Date().toISOString(),
      });
    }
    saveDb();
    return res.json({ post });
  });

  // Follow system
  app.post('/api/follows/request', (req, res) => {
    const user = getRequestUser(req);
    const { targetId } = req.body as { targetId?: string };
    const target = db.users.find((u) => u.id === targetId);
    if (!user || !target || !isApprovedActiveMember(user, db.colleges)) {
      return res.status(403).json({ error: 'Approved campus membership required.' });
    }
    if (user.collegeId !== target.collegeId || isBlockedBetween(user.id, target.id, db.blocks)) {
      return res.status(403).json({ error: 'Cannot follow this user.' });
    }
    const existing = db.follows.find((f) => f.followerId === user.id && f.targetId === target.id);
    if (existing) {
      return res.json({ follow: existing });
    }
    const follow = {
      id: `fol-${Date.now()}`,
      collegeId: user.collegeId,
      followerId: user.id,
      targetId: target.id,
      status: 'pending' as const,
      createdAt: new Date().toISOString(),
    };
    db.follows.push(follow);
    db.notifications.unshift({
      id: `notif-${Date.now()}`,
      userId: target.id,
      collegeId: user.collegeId,
      type: 'follow',
      title: 'Follow Request',
      body: `${user.fullName} (@${user.username}) requested to follow you.`,
      read: false,
      createdAt: new Date().toISOString(),
    });
    saveDb();
    return res.status(201).json({ follow });
  });

  app.post('/api/follows/:id/respond', (req, res) => {
    const user = getRequestUser(req);
    const follow = db.follows.find((f) => f.id === req.params.id);
    if (!user || !follow) return res.status(404).json({ error: 'Follow request not found.' });
    if (follow.targetId !== user.id) {
      return res.status(403).json({ error: 'Only recipient can respond to follow request.' });
    }
    const { action } = req.body as { action?: 'approve' | 'decline' };
    if (action === 'approve') {
      follow.status = 'approved';
    } else {
      db.follows = db.follows.filter((f) => f.id !== follow.id);
    }
    saveDb();
    return res.json({ ok: true });
  });

  // Two-way Block system (removes previous follow relationships; unblocking does not restore them)
  app.post('/api/blocks', (req, res) => {
    const user = getRequestUser(req);
    const { targetId } = req.body as { targetId?: string };
    if (!user || !targetId || targetId === user.id) {
      return res.status(400).json({ error: 'Invalid block target.' });
    }
    if (!db.blocks.some((b) => b.blockerId === user.id && b.blockedId === targetId)) {
      db.blocks.push({
        id: `blk-${Date.now()}`,
        collegeId: user.collegeId,
        blockerId: user.id,
        blockedId: targetId,
        createdAt: new Date().toISOString(),
      });
    }
    // Remove follow relationships in both directions
    db.follows = db.follows.filter(
      (f) =>
        !(
          (f.followerId === user.id && f.targetId === targetId) ||
          (f.followerId === targetId && f.targetId === user.id)
        )
    );
    saveDb();
    return res.json({ ok: true });
  });

  app.delete('/api/blocks/:targetId', (req, res) => {
    const user = getRequestUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    db.blocks = db.blocks.filter(
      (b) => !(b.blockerId === user.id && b.blockedId === req.params.targetId)
    );
    saveDb();
    return res.json({ ok: true });
  });

  // Messaging (Message Requests -> Open Conversation -> Close / Deduplicated Send)
  app.post('/api/messages/request', (req, res) => {
    const user = getRequestUser(req);
    const { recipientId, introText } = req.body as { recipientId?: string; introText?: string };
    const recipient = db.users.find((u) => u.id === recipientId);
    if (!user || !recipient || !isApprovedActiveMember(user, db.colleges)) {
      return res.status(403).json({ error: 'Approved membership required.' });
    }
    if (user.collegeId !== recipient.collegeId) {
      return res.status(403).json({ error: 'Cross-college messaging is disabled.' });
    }
    if (isBlockedBetween(user.id, recipient.id, db.blocks)) {
      return res.status(403).json({ error: 'Cannot message blocked user.' });
    }
    const existingConv = db.conversations.find(
      (c) =>
        c.status === 'open' &&
        c.participantIds.includes(user.id) &&
        c.participantIds.includes(recipient.id)
    );
    if (existingConv) {
      return res.json({ conversation: existingConv });
    }
    const mreq = {
      id: `mreq-${Date.now()}`,
      collegeId: user.collegeId,
      senderId: user.id,
      recipientId: recipient.id,
      introText: (introText || 'Hi, I would like to connect.').trim().slice(0, 240),
      status: 'pending' as const,
      createdAt: new Date().toISOString(),
    };
    db.messageRequests.unshift(mreq);
    db.notifications.unshift({
      id: `notif-${Date.now()}`,
      userId: recipient.id,
      collegeId: user.collegeId,
      type: 'message',
      title: 'Message Request',
      body: `${user.fullName} sent you a message request.`,
      read: false,
      createdAt: new Date().toISOString(),
    });
    saveDb();
    return res.status(201).json({ messageRequest: mreq });
  });

  app.post('/api/messages/request/:id/respond', (req, res) => {
    const user = getRequestUser(req);
    const mreq = db.messageRequests.find((m) => m.id === req.params.id);
    if (!user || !mreq) return res.status(404).json({ error: 'Message request not found.' });
    if (mreq.recipientId !== user.id) {
      return res.status(403).json({ error: 'Only recipient can accept or decline.' });
    }
    const { action } = req.body as { action?: 'accept' | 'decline' };
    if (action === 'accept') {
      mreq.status = 'accepted';
      const conv: Conversation = {
        id: `conv-${Date.now()}`,
        collegeId: user.collegeId,
        participantIds: [mreq.senderId, mreq.recipientId],
        status: 'open',
        updatedAt: new Date().toISOString(),
        messages: [
          {
            id: `msg-${Date.now()}`,
            conversationId: `conv-${Date.now()}`,
            senderId: mreq.senderId,
            text: mreq.introText,
            clientRequestId: `mreq-${mreq.id}`,
            status: 'sent',
            createdAt: new Date().toISOString(),
          },
        ],
      };
      conv.messages[0].conversationId = conv.id;
      db.conversations.unshift(conv);
      saveDb();
      return res.json({ conversation: conv });
    }
    mreq.status = 'declined';
    saveDb();
    return res.json({ ok: true });
  });

  app.post('/api/conversations/:id/messages', (req, res) => {
    const user = getRequestUser(req);
    const conv = db.conversations.find((c) => c.id === req.params.id);
    if (!user || !conv) return res.status(404).json({ error: 'Conversation not found.' });
    const otherId = conv.participantIds.find((id) => id !== user.id);
    const recipient = db.users.find((u) => u.id === otherId);

    const check = canSendMessageInConversation(user, recipient, conv, db.colleges, db.blocks);
    if (!check.allowed) {
      return res.status(403).json({ error: check.reason });
    }

    const { text, clientRequestId } = req.body as { text?: string; clientRequestId?: string };
    if (!text?.trim()) return res.status(400).json({ error: 'Message text required.' });

    // Deduplication on retries
    if (clientRequestId) {
      const dup = conv.messages.find((m) => m.clientRequestId === clientRequestId);
      if (dup) return res.json({ conversation: conv, message: dup });
    }

    const msg = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      conversationId: conv.id,
      senderId: user.id,
      text: text.trim().slice(0, 600),
      clientRequestId: clientRequestId || `cr-${Date.now()}`,
      status: 'sent' as const,
      createdAt: new Date().toISOString(),
    };
    conv.messages.push(msg);
    conv.updatedAt = msg.createdAt;
    saveDb();
    return res.status(201).json({ conversation: conv, message: msg });
  });

  app.post('/api/conversations/:id/close', (req, res) => {
    const user = getRequestUser(req);
    const conv = db.conversations.find((c) => c.id === req.params.id);
    if (!user || !conv || !conv.participantIds.includes(user.id)) {
      return res.status(403).json({ error: 'Not authorised to close this conversation.' });
    }
    conv.status = 'closed';
    conv.closedBy = user.id;
    saveDb();
    return res.json({ conversation: conv });
  });

  // Academic Resources (Suggest, Bookmark, Report Broken Link)
  app.post('/api/resources/suggest', (req, res) => {
    const user = getRequestUser(req);
    if (!user || !isApprovedActiveMember(user, db.colleges)) {
      return res.status(403).json({ error: 'Approved campus membership required.' });
    }
    const { programmeId, semester, subjectName, paperCode, paperCategory, materialType, title, driveUrl } =
      req.body as Partial<AcademicResource>;

    if (!subjectName?.trim() || !title?.trim() || !driveUrl?.trim()) {
      return res.status(400).json({ error: 'Subject, title, and Google Drive URL are required.' });
    }

    const resource: AcademicResource = {
      id: `res-${Date.now()}`,
      collegeId: user.collegeId,
      programmeId: programmeId || user.programmeId,
      curriculum: 'UGCF 2022',
      semester: Number(semester) || user.semester,
      subjectName: subjectName.trim(),
      paperCode: (paperCode || 'PENDING-CODE').trim().toUpperCase(),
      paperCategory: paperCategory || 'DSC',
      materialType: materialType || 'Notes',
      title: title.trim(),
      driveUrl: driveUrl.trim(),
      suggestedByUserId: user.id,
      status: 'Pending Approval',
      brokenReportCount: 0,
      savedBy: [],
      createdAt: new Date().toISOString(),
    };

    db.resources.unshift(resource);
    saveDb();
    return res.status(201).json({ resource });
  });

  app.post('/api/resources/:id/save', (req, res) => {
    const user = getRequestUser(req);
    const resItem = db.resources.find((r) => r.id === req.params.id);
    if (!user || !resItem) return res.status(404).json({ error: 'Resource not found.' });
    if (resItem.savedBy.includes(user.id)) {
      resItem.savedBy = resItem.savedBy.filter((id) => id !== user.id);
    } else {
      resItem.savedBy.push(user.id);
    }
    saveDb();
    return res.json({ resource: resItem });
  });

  app.post('/api/resources/:id/report-broken', (req, res) => {
    const user = getRequestUser(req);
    const resItem = db.resources.find((r) => r.id === req.params.id);
    if (!user || !resItem) return res.status(404).json({ error: 'Resource not found.' });
    resItem.brokenReportCount += 1;
    resItem.status = 'Broken Reported';
    db.reports.unshift({
      id: `rep-${Date.now()}`,
      collegeId: user.collegeId,
      reporterId: user.id,
      targetType: 'resource',
      targetId: resItem.id,
      reason: 'Broken Google Drive Link',
      details: `Reported broken link for ${resItem.title}`,
      status: 'Open',
      createdAt: new Date().toISOString(),
    });
    saveDb();
    return res.json({ resource: resItem });
  });

  // Reports (anonymous to accused)
  app.post('/api/reports', (req, res) => {
    const user = getRequestUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    const { targetType, targetId, targetOwnerId, reason, details } = req.body as Partial<ReportRecord>;
    if (!targetType || !targetId || !reason?.trim()) {
      return res.status(400).json({ error: 'Reason and target are required.' });
    }
    const report: ReportRecord = {
      id: `rep-${Date.now()}`,
      collegeId: user.collegeId,
      reporterId: user.id,
      targetType,
      targetId,
      targetOwnerId,
      reason: reason.trim(),
      details: (details || '').trim(),
      status: 'Open',
      createdAt: new Date().toISOString(),
    };
    db.reports.unshift(report);
    saveDb();
    return res.status(201).json({ report });
  });

  // Help & Support (Ask Campus, Suggestions, Official Support, Restricted Complaint Demo)
  app.post('/api/help', (req, res) => {
    const user = getRequestUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    const { kind, category, title, body, againstUserId } = req.body as Partial<HelpSubmission>;
    if (!kind || !title?.trim() || !body?.trim()) {
      return res.status(400).json({ error: 'Title and details are required.' });
    }
    if (kind === 'Ask Campus' && !isApprovedActiveMember(user, db.colleges)) {
      return res.status(403).json({ error: 'Approved campus membership required for Ask Campus.' });
    }
    const submission: HelpSubmission = {
      id: `help-${Date.now()}`,
      collegeId: user.collegeId,
      authorId: user.id,
      kind,
      category: category || 'General',
      title: title.trim(),
      body: body.trim(),
      status: kind === 'Private Complaint' ? 'Restricted Preview' : 'Open',
      againstUserId,
      replies: [],
      createdAt: new Date().toISOString(),
    };
    db.helpSubmissions.unshift(submission);
    saveDb();
    return res.status(201).json({ submission });
  });

  app.post('/api/help/:id/reply', (req, res) => {
    const user = getRequestUser(req);
    const sub = db.helpSubmissions.find((h) => h.id === req.params.id);
    if (!user || !sub) return res.status(404).json({ error: 'Item not found.' });
    if (!canViewHelpSubmission(user, sub, db.colleges, db.assistants)) {
      return res.status(403).json({ error: 'Unauthorised access to help item.' });
    }
    const { text } = req.body as { text?: string };
    if (!text?.trim()) return res.status(400).json({ error: 'Reply cannot be empty.' });
    sub.replies.push({
      id: `hrep-${Date.now()}`,
      authorId: user.id,
      text: text.trim(),
      createdAt: new Date().toISOString(),
    });
    saveDb();
    return res.json({ submission: sub });
  });

  // ---------------- ADMIN & GOVERNANCE API ----------------
  app.get('/api/admin/bootstrap', (req, res) => {
    const actor = getRequestUser(req);
    if (!isAdminRole(actor)) {
      return res.status(403).json({ error: 'Administrator access required.' });
    }

    const canSeeAllColleges =
      actor!.role === 'super_admin' ||
      (actor!.role === 'assistant_super_admin' &&
        db.assistants.find((a) => a.userId === actor!.id)?.authorityScope === 'all_colleges');

    const scopedUsers = db.users
      .filter((u) => !u.deleted && (canSeeAllColleges || u.collegeId === actor!.collegeId))
      .map((u) => {
        if (hasAdminCapability(actor, 'review_id_docs', u.collegeId, db.assistants)) {
          return u;
        }
        return sanitizeUserForViewer(actor, u, db.assistants);
      });

    const scopedReports = db.reports
      .filter((r) => canSeeAllColleges || r.collegeId === actor!.collegeId)
      .filter((r) => hasAdminCapability(actor, 'review_reports', r.collegeId, db.assistants));

    const scopedResources = db.resources.filter(
      (r) => canSeeAllColleges || r.collegeId === actor!.collegeId
    );

    const scopedPosts = db.posts.filter(
      (p) =>
        (canSeeAllColleges || p.collegeId === actor!.collegeId) &&
        hasAdminCapability(actor, 'moderate_content', p.collegeId, db.assistants)
    );

    const scopedAuditLogs = db.auditLogs.filter(
      (a) =>
        actor!.role === 'super_admin' ||
        (hasAdminCapability(actor, 'view_audit_history', a.collegeScope, db.assistants) &&
          (canSeeAllColleges || a.collegeScope === actor!.collegeId))
    );

    const scopedComplaints = db.helpSubmissions.filter((h) =>
      canViewHelpSubmission(actor, h, db.colleges, db.assistants)
    );

    return res.json({
      colleges: db.colleges,
      users: scopedUsers,
      assistants: db.assistants,
      reports: scopedReports,
      resources: scopedResources,
      posts: scopedPosts,
      auditLogs: scopedAuditLogs,
      complaints: scopedComplaints,
      trackerChecks: db.trackerChecks,
      acceptanceChecks: db.acceptanceChecks,
    });
  });

  // Verification decision (Approve / Reject / Request Correction / Suspend / Re-review / Expire)
  app.post('/api/admin/verification/:userId/decision', (req, res) => {
    const actor = getRequestUser(req);
    const target = db.users.find((u) => u.id === req.params.userId && !u.deleted);
    if (!target) return res.status(404).json({ error: 'Application not found.' });

    const { nextStatus, reason } = req.body as {
      nextStatus: VerificationStatus;
      reason: string;
    };

    const check = canTransitionMembership(actor, target, nextStatus, reason, db.assistants);
    if (!check.allowed) {
      return res.status(403).json({ error: check.error });
    }

    const fromStatus = target.verificationStatus;
    target.verificationStatus = nextStatus;
    target.statusReason = reason.trim();
    target.decisionHistory.unshift({
      id: `dec-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: actor!.id,
      actorName: actor!.fullName,
      actorRole: actor!.role,
      fromStatus,
      toStatus: nextStatus,
      reason: reason.trim(),
    });

    db.notifications.unshift({
      id: `notif-${Date.now()}`,
      userId: target.id,
      collegeId: target.collegeId,
      type: 'verification',
      title: `Verification Status: ${nextStatus}`,
      body: reason.trim(),
      read: false,
      createdAt: new Date().toISOString(),
    });

    addAuditLog(
      actor!,
      target.collegeId,
      `MEMBERSHIP_${nextStatus.toUpperCase().replace(/\s+/g, '_')}`,
      'UserAccount',
      target.id,
      reason.trim()
    );
    saveDb();
    return res.json({ user: target });
  });

  // Assistant Super Admin Management (Founder Super Admin only, max 5 enforced!)
  app.post('/api/admin/assistants', (req, res) => {
    const actor = getRequestUser(req);
    const check = canManageAssistantAdmin(actor, db.assistants, 'create');
    if (!check.allowed) {
      return res.status(403).json({ error: check.error });
    }

    const { fullName, responsibility, authorityScope } = req.body as {
      fullName?: string;
      responsibility?: string;
      authorityScope?: 'cvs_only' | 'all_colleges';
    };

    const usedSlots = new Set(db.assistants.map((a) => a.slotNumber));
    const nextSlot = ([1, 2, 3, 4, 5] as const).find((s) => !usedSlots.has(s));
    if (!nextSlot) {
      return res.status(400).json({ error: 'Maximum 5 Assistant Super Admins enforced.' });
    }

    const cleanName = fullName?.trim() || `Delegate Officer ${nextSlot}`;
    const userId = `u-asa-${Date.now()}`;
    const newAsaUser: UserAccount = {
      id: userId,
      collegeId: 'cvs',
      role: 'assistant_super_admin',
      fullName: `${cleanName} (ASA ${nextSlot})`,
      username: `asa${nextSlot}.${Date.now().toString().slice(-4)}`,
      email: `asa${nextSlot}.${Date.now().toString().slice(-4)}@duconnect.in`,
      emailVerified: true,
      rollNumber: `ASA-00${nextSlot}`,
      admissionYear: 2024,
      programmeId: 'bms',
      semester: 5,
      bio: `Assistant Super Admin — ${responsibility || 'Delegated Operations'}`,
      interests: [],
      avatarSeed: `A${nextSlot}`,
      verificationStatus: 'Approved',
      decisionHistory: [],
      mfaEnabled: true,
      showSemesterPublicly: false,
      createdAt: new Date().toISOString(),
    };
    db.users.push(newAsaUser);

    const newConfig = {
      id: `asa-slot-${nextSlot}-${Date.now()}`,
      slotNumber: nextSlot,
      userId,
      label: `Assistant Super Admin ${nextSlot}`,
      suggestedResponsibility: responsibility?.trim() || 'Delegated Administration',
      enabled: true,
      authorityScope: authorityScope || 'cvs_only',
      capabilities: emptyAdminCapabilities(),
    };
    db.assistants.push(newConfig);

    addAuditLog(
      actor!,
      'global',
      'APPOINT_ASSISTANT_SUPER_ADMIN',
      'AssistantSuperAdmin',
      newConfig.id,
      `Appointed ${newAsaUser.fullName} with 0/16 initial capabilities.`
    );
    saveDb();
    return res.status(201).json({ assistant: newConfig, user: newAsaUser });
  });

  app.patch('/api/admin/assistants/:id', (req, res) => {
    const actor = getRequestUser(req);
    const check = canManageAssistantAdmin(actor, db.assistants, 'update');
    if (!check.allowed) {
      return res.status(403).json({ error: check.error });
    }

    const asa = db.assistants.find((a) => a.id === req.params.id);
    if (!asa) return res.status(404).json({ error: 'Assistant Super Admin not found.' });

    const { enabled, authorityScope, capabilities, revokeAll } = req.body as {
      enabled?: boolean;
      authorityScope?: 'cvs_only' | 'all_colleges';
      capabilities?: AdminCapabilities;
      revokeAll?: boolean;
    };

    if (revokeAll) {
      asa.enabled = false;
      asa.capabilities = emptyAdminCapabilities();
      addAuditLog(
        actor!,
        'global',
        'REVOKE_ASA_ALL_ACCESS',
        'AssistantSuperAdmin',
        asa.id,
        `Revoked all 16 capabilities and disabled ${asa.label}.`
      );
    } else {
      if (typeof enabled === 'boolean') asa.enabled = enabled;
      if (authorityScope) asa.authorityScope = authorityScope;
      if (capabilities) asa.capabilities = { ...asa.capabilities, ...capabilities };
      addAuditLog(
        actor!,
        'global',
        'UPDATE_ASA_PERMISSIONS',
        'AssistantSuperAdmin',
        asa.id,
        `Updated permissions for ${asa.label} (scope: ${asa.authorityScope}, enabled: ${asa.enabled}).`
      );
    }

    saveDb();
    return res.json({ assistant: asa });
  });

  app.delete('/api/admin/assistants/:id', (req, res) => {
    const actor = getRequestUser(req);
    const check = canManageAssistantAdmin(actor, db.assistants, 'remove');
    if (!check.allowed) return res.status(403).json({ error: check.error });
    const idx = db.assistants.findIndex((a) => a.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Assistant not found.' });
    const [removed] = db.assistants.splice(idx, 1);
    const user = db.users.find((u) => u.id === removed.userId);
    if (user) user.deleted = true;
    addAuditLog(actor!, 'global', 'REMOVE_ASSISTANT_SUPER_ADMIN', 'AssistantSuperAdmin', removed.id, `Removed ${removed.label}.`);
    saveDb();
    return res.json({ ok: true });
  });

  // College Configuration (Activate / Deactivate / Toggle Features)
  app.patch('/api/admin/colleges/:id', (req, res) => {
    const actor = getRequestUser(req);
    const college = db.colleges.find((c) => c.id === req.params.id);
    if (!actor || !college) return res.status(404).json({ error: 'College not found.' });

    const { status, registrationOpen, features } = req.body as Partial<typeof college>;
    if (typeof status === 'string' && !hasAdminCapability(actor, 'manage_colleges', college.id, db.assistants)) {
      return res.status(403).json({ error: 'Unauthorised to activate or deactivate colleges.' });
    }
    if (features && !hasAdminCapability(actor, 'configure_features', college.id, db.assistants)) {
      return res.status(403).json({ error: 'Unauthorised to configure college features.' });
    }

    if (status === 'Active' || status === 'Inactive') college.status = status;
    if (typeof registrationOpen === 'boolean') college.registrationOpen = registrationOpen;
    if (features) college.features = { ...college.features, ...features };

    addAuditLog(
      actor,
      college.id,
      'UPDATE_COLLEGE_CONFIG',
      'College',
      college.id,
      `Updated ${college.shortName} status (${college.status}) and feature configuration.`
    );
    saveDb();
    return res.json({ college });
  });

  // Content Moderation (Hide / Restore post with reason)
  app.post('/api/admin/posts/:id/moderate', (req, res) => {
    const actor = getRequestUser(req);
    const post = db.posts.find((p) => p.id === req.params.id);
    if (!actor || !post) return res.status(404).json({ error: 'Post not found.' });
    if (!hasAdminCapability(actor, 'moderate_content', post.collegeId, db.assistants)) {
      return res.status(403).json({ error: 'Unauthorised to moderate content.' });
    }
    const { hide, reason } = req.body as { hide?: boolean; reason?: string };
    if (!reason?.trim()) return res.status(400).json({ error: 'Moderation reason is required.' });
    post.hiddenByModerator = Boolean(hide);
    post.moderationReason = reason.trim();
    addAuditLog(
      actor,
      post.collegeId,
      hide ? 'HIDE_POST' : 'RESTORE_POST',
      'Post',
      post.id,
      reason.trim()
    );
    saveDb();
    return res.json({ post });
  });

  // Report Resolution
  app.post('/api/admin/reports/:id/resolve', (req, res) => {
    const actor = getRequestUser(req);
    const report = db.reports.find((r) => r.id === req.params.id);
    if (!actor || !report) return res.status(404).json({ error: 'Report not found.' });
    if (!hasAdminCapability(actor, 'review_reports', report.collegeId, db.assistants)) {
      return res.status(403).json({ error: 'Unauthorised to resolve reports.' });
    }
    const { status, resolutionNote } = req.body as {
      status?: ReportRecord['status'];
      resolutionNote?: string;
    };
    report.status = status || 'Dismissed';
    report.resolutionNote = resolutionNote?.trim() || 'Reviewed by moderation team.';
    report.reviewedBy = actor.fullName;

    if (status === 'Hidden' && report.targetType === 'post') {
      const p = db.posts.find((post) => post.id === report.targetId);
      if (p) {
        p.hiddenByModerator = true;
        p.moderationReason = report.resolutionNote;
      }
    }

    addAuditLog(
      actor,
      report.collegeId,
      `RESOLVE_REPORT_${report.status.toUpperCase()}`,
      'ReportRecord',
      report.id,
      report.resolutionNote
    );
    saveDb();
    return res.json({ report });
  });

  // Resource Approval / Removal
  app.post('/api/admin/resources/:id/decision', (req, res) => {
    const actor = getRequestUser(req);
    const resItem = db.resources.find((r) => r.id === req.params.id);
    if (!actor || !resItem) return res.status(404).json({ error: 'Resource not found.' });
    if (!hasAdminCapability(actor, 'manage_resources', resItem.collegeId, db.assistants)) {
      return res.status(403).json({ error: 'Unauthorised to manage resources.' });
    }
    const { action } = req.body as { action?: 'approve' | 'remove' };
    if (action === 'approve') {
      resItem.status = 'Approved';
      resItem.brokenReportCount = 0;
      addAuditLog(actor, resItem.collegeId, 'APPROVE_RESOURCE', 'AcademicResource', resItem.id, `Approved ${resItem.title}`);
    } else {
      db.resources = db.resources.filter((r) => r.id !== resItem.id);
      addAuditLog(actor, resItem.collegeId, 'REMOVE_RESOURCE', 'AcademicResource', resItem.id, `Removed ${resItem.title}`);
    }
    saveDb();
    return res.json({ ok: true });
  });

  // Backup Snapshot & Rollback (Acceptance Test #24)
  app.post('/api/admin/backup', (req, res) => {
    const actor = getRequestUser(req);
    if (!actor || actor.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only Super Admin can create system backups.' });
    }
    fs.writeFileSync(BACKUP_PATH, JSON.stringify(db, null, 2));
    addAuditLog(actor, 'global', 'CREATE_BACKUP', 'System', 'backup.json', 'Saved point-in-time backup snapshot.');
    saveDb();
    return res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.post('/api/admin/rollback', (req, res) => {
    const actor = getRequestUser(req);
    if (!actor || actor.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only Super Admin can execute system rollback.' });
    }
    if (!fs.existsSync(BACKUP_PATH)) {
      return res.status(404).json({ error: 'No backup snapshot found.' });
    }
    const raw = fs.readFileSync(BACKUP_PATH, 'utf-8');
    db = JSON.parse(raw) as DatabaseState;
    addAuditLog(actor, 'global', 'ROLLBACK_BACKUP', 'System', 'backup.json', 'Restored platform state from backup snapshot.');
    saveDb();
    return res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.post('/api/admin/reset-demo', (req, res) => {
    const actor = getRequestUser(req);
    if (!actor || actor.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only Super Admin can reset demo seed state.' });
    }
    db = createSeedState();
    saveDb();
    return res.json({ ok: true });
  });

  app.post('/api/admin/checklists', (req, res) => {
    const actor = getRequestUser(req);
    if (!isAdminRole(actor)) return res.status(403).json({ error: 'Admin required.' });
    const { trackerChecks, acceptanceChecks } = req.body as {
      trackerChecks?: Record<string, boolean>;
      acceptanceChecks?: Record<string, boolean>;
    };
    if (trackerChecks) db.trackerChecks = trackerChecks;
    if (acceptanceChecks) db.acceptanceChecks = acceptanceChecks;
    saveDb();
    return res.json({ ok: true });
  });

  // Vite dev middleware or static dist serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`DU Connect server listening on http://localhost:${port}`);
  });
}

startServer();
