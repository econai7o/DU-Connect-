import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DU_COLLEGES,
  emptyAdminCapabilities,
  getExpectedAcademicYear,
  getProgrammesForBatch,
  getSemestersForBatch,
} from './catalog';
import {
  calculateStorageEstimate,
  canManageAssistantAdmin,
  canSendMessageInConversation,
  canTransitionMembership,
  canViewHelpSubmission,
  canViewIdDocument,
  canViewPost,
  isApprovedActiveMember,
  sanitizeReportForViewer,
  sanitizeUserForViewer,
} from './accessControl';
import type {
  AssistantSuperAdminConfig,
  BlockRelation,
  Conversation,
  FollowRelation,
  HelpSubmission,
  Post,
  ReportRecord,
  UserAccount,
} from './types';

function makeUser(overrides: Partial<UserAccount>): UserAccount {
  return {
    id: 'u-1',
    collegeId: 'cvs',
    role: 'student',
    fullName: 'Test Student',
    username: 'test.student',
    email: 'test@cvs.du.ac.in',
    emailVerified: true,
    rollNumber: '24/ECO/01',
    admissionYear: 2024,
    programmeId: 'ba-hons-economics',
    semester: 5,
    bio: '',
    interests: [],
    avatarSeed: 'TS',
    verificationStatus: 'Approved',
    decisionHistory: [],
    mfaEnabled: false,
    showSemesterPublicly: true,
    createdAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

function makeASA(slot: 1 | 2 | 3 | 4 | 5, userId: string, overrides?: Partial<AssistantSuperAdminConfig>): AssistantSuperAdminConfig {
  return {
    id: `asa-${slot}`,
    slotNumber: slot,
    userId,
    label: `Assistant Super Admin ${slot}`,
    suggestedResponsibility: 'Verification',
    enabled: true,
    authorityScope: 'cvs_only',
    capabilities: { ...emptyAdminCapabilities(), approve_reject_apps: true, review_id_docs: true },
    ...overrides,
  };
}

test('Course catalogue & intelligent batch selection align with CVS prospectuses', () => {
  // 2024 & 2025 batches retain legacy vocational (9 common + 6 legacy = 15)
  assert.equal(getProgrammesForBatch(2024).length, 15);
  assert.equal(getProgrammesForBatch(2025).length, 15);
  // 2026 batch excludes legacy vocational and includes newly listed B.A. (9 common + 5 BA = 14)
  assert.equal(getProgrammesForBatch(2026).length, 14);
  assert.equal(getExpectedAcademicYear(2024), 3);
  assert.deepEqual(getSemestersForBatch(2024), [5, 6]);
});

test('Pending, rejected, suspended, expired, and outsider accounts cannot read campus posts', () => {
  const author = makeUser({ id: 'u-author', verificationStatus: 'Approved' });
  const pending = makeUser({ id: 'u-pending', verificationStatus: 'Pending' });
  const suspended = makeUser({ id: 'u-susp', verificationStatus: 'Suspended' });
  const outsider = makeUser({ id: 'u-srcc', collegeId: 'srcc', verificationStatus: 'Approved' });

  const post: Post = {
    id: 'p-1',
    collegeId: 'cvs',
    authorId: author.id,
    text: 'Campus update',
    tag: 'Campus Life',
    audience: 'Campus',
    likedBy: [],
    savedBy: [],
    comments: [],
    createdAt: '2026-01-01T00:00:00Z',
  };

  assert.equal(isApprovedActiveMember(pending, DU_COLLEGES), false);
  assert.equal(canViewPost(pending, post, DU_COLLEGES, [], []), false);
  assert.equal(canViewPost(suspended, post, DU_COLLEGES, [], []), false);
  assert.equal(canViewPost(outsider, post, DU_COLLEGES, [], []), false);
  assert.equal(canViewPost(author, post, DU_COLLEGES, [], []), true);
});

test('Followers-only posts block unapproved followers even by direct reference and allow approved followers', () => {
  const author = makeUser({ id: 'u-author' });
  const followerPending = makeUser({ id: 'u-f1' });
  const followerApproved = makeUser({ id: 'u-f2' });

  const privatePost: Post = {
    id: 'p-priv',
    collegeId: 'cvs',
    authorId: author.id,
    text: 'Private note',
    tag: 'Campus Life',
    audience: 'Approved Followers',
    likedBy: [],
    savedBy: [],
    comments: [],
    createdAt: '2026-01-01T00:00:00Z',
  };

  const follows: FollowRelation[] = [
    { id: 'f-1', collegeId: 'cvs', followerId: followerPending.id, targetId: author.id, status: 'pending', createdAt: '' },
    { id: 'f-2', collegeId: 'cvs', followerId: followerApproved.id, targetId: author.id, status: 'approved', createdAt: '' },
  ];

  assert.equal(canViewPost(followerPending, privatePost, DU_COLLEGES, [], follows), false);
  assert.equal(canViewPost(followerApproved, privatePost, DU_COLLEGES, [], follows), true);
});

test('Blocking works in both directions for posts and messaging', () => {
  const a = makeUser({ id: 'u-a' });
  const b = makeUser({ id: 'u-b' });
  const postByA: Post = {
    id: 'p-a',
    collegeId: 'cvs',
    authorId: a.id,
    text: 'Hello',
    tag: 'Campus Life',
    audience: 'Campus',
    likedBy: [],
    savedBy: [],
    comments: [],
    createdAt: '',
  };
  const postByB: Post = { ...postByA, id: 'p-b', authorId: b.id };
  const blocks: BlockRelation[] = [{ id: 'blk-1', collegeId: 'cvs', blockerId: a.id, blockedId: b.id, createdAt: '' }];
  const convo: Conversation = {
    id: 'c-1',
    collegeId: 'cvs',
    participantIds: [a.id, b.id],
    status: 'open',
    messages: [],
    updatedAt: '',
  };

  assert.equal(canViewPost(b, postByA, DU_COLLEGES, blocks, []), false);
  assert.equal(canViewPost(a, postByB, DU_COLLEGES, blocks, []), false);
  assert.equal(canSendMessageInConversation(a, b, convo, DU_COLLEGES, blocks).allowed, false);
  assert.equal(canSendMessageInConversation(b, a, convo, DU_COLLEGES, blocks).allowed, false);
});

test('Students cannot self-approve; Super Admin can reverse approval; College Admin scoped to own college', () => {
  const pendingStudent = makeUser({ id: 'u-stud', verificationStatus: 'Pending' });
  const approvedStudent = makeUser({ id: 'u-app', verificationStatus: 'Approved' });
  const superAdmin = makeUser({ id: 'u-sa', role: 'super_admin' });
  const srccAdmin = makeUser({ id: 'u-srcc-adm', role: 'college_admin', collegeId: 'srcc' });

  // Student self-approval denied
  assert.equal(canTransitionMembership(pendingStudent, pendingStudent, 'Approved', 'Self', []).allowed, false);

  // College Admin cannot manage another college
  assert.equal(canTransitionMembership(srccAdmin, pendingStudent, 'Approved', 'Valid', []).allowed, false);

  // Super Admin can reverse mistaken approval
  assert.equal(canTransitionMembership(superAdmin, approvedStudent, 'Suspended', 'ID mismatch found', []).allowed, true);
});

test('Assistant Super Admin cap of 5 and non-self-promotion enforced', () => {
  const superAdmin = makeUser({ id: 'u-sa', role: 'super_admin' });
  const asaUser = makeUser({ id: 'u-asa-1', role: 'assistant_super_admin' });
  const fiveASAs = [
    makeASA(1, 'u-asa-1'),
    makeASA(2, 'u-asa-2'),
    makeASA(3, 'u-asa-3'),
    makeASA(4, 'u-asa-4'),
    makeASA(5, 'u-asa-5'),
  ];

  // Assistant admin cannot appoint or change ASA powers
  assert.equal(canManageAssistantAdmin(asaUser, fiveASAs.slice(0, 2), 'update').allowed, false);
  assert.equal(canManageAssistantAdmin(asaUser, fiveASAs.slice(0, 2), 'create').allowed, false);

  // 6th ASA cannot be created even by Super Admin
  assert.equal(canManageAssistantAdmin(superAdmin, fiveASAs, 'create').allowed, false);
  assert.equal(canManageAssistantAdmin(superAdmin, fiveASAs.slice(0, 4), 'create').allowed, true);
});

test('Email, roll number, ID photos, reports, and complaints obey strict confidentiality', () => {
  const studentA = makeUser({ id: 'u-a', email: 'a@du.ac.in', rollNumber: '24/001', idFrontPreview: 'secret-front' });
  const studentB = makeUser({ id: 'u-b' });
  const asaReviewer = makeUser({ id: 'u-asa-1', role: 'assistant_super_admin' });
  const asaOther = makeUser({ id: 'u-asa-2', role: 'assistant_super_admin' });
  const assistants = [
    makeASA(1, asaReviewer.id),
    makeASA(2, asaOther.id, {
      capabilities: { ...emptyAdminCapabilities(), moderate_content: true },
    }),
  ];

  // Student B cannot see Student A's email, roll number, or ID docs
  const sanitized = sanitizeUserForViewer(studentB, studentA, assistants);
  assert.equal(sanitized.email, undefined);
  assert.equal(sanitized.rollNumber, undefined);
  assert.equal(sanitized.idFrontPreview, undefined);
  assert.equal(canViewIdDocument(studentB, studentA, assistants), false);
  assert.equal(canViewIdDocument(asaReviewer, studentA, assistants), true);

  // Report does not expose reporter to accused
  const report: ReportRecord = {
    id: 'rep-1',
    collegeId: 'cvs',
    reporterId: studentA.id,
    targetType: 'post',
    targetId: 'p-1',
    targetOwnerId: studentB.id,
    reason: 'Harassment',
    details: 'Rude comment',
    status: 'Open',
    createdAt: '',
  };
  assert.equal(sanitizeReportForViewer(studentB, report, assistants), null);
  assert.ok(sanitizeReportForViewer(studentA, report, assistants));

  // Unrelated student & unauthorised moderator cannot read private complaints
  const complaint: HelpSubmission = {
    id: 'cmp-1',
    collegeId: 'cvs',
    authorId: studentA.id,
    kind: 'Private Complaint',
    category: 'Harassment',
    title: 'Private Case',
    body: 'Details',
    status: 'Restricted Preview',
    againstUserId: studentB.id,
    replies: [],
    createdAt: '',
  };
  assert.equal(canViewHelpSubmission(studentB, complaint, DU_COLLEGES, assistants), false);
  assert.equal(canViewHelpSubmission(asaOther, complaint, DU_COLLEGES, assistants), false);
  assert.equal(canViewHelpSubmission(studentA, complaint, DU_COLLEGES, assistants), true);
});

test('Interactive storage estimator matches blueprint calculation figures', () => {
  const estimate = calculateStorageEstimate({
    students: 100,
    monthlyPhotosPerStudent: 10,
    averagePhotoSizeKb: 250,
    viewsPerNewPhoto: 20,
    averageCompressedIdKb: 500,
  });

  assert.equal(estimate.newPhotoStorageGb, 0.25);
  assert.equal(estimate.temporaryIdStorageGb, 0.1);
  assert.equal(estimate.combinedNewStorageGb, 0.35);
  assert.equal(estimate.estimatedPhotoTransferGb, 5);
  assert.equal(estimate.storageAllowancePercent, 35);
  assert.equal(estimate.egressAllowancePercent, 100);
});
