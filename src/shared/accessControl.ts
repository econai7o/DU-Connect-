import type {
  AdminCapabilityKey,
  AssistantSuperAdminConfig,
  BlockRelation,
  College,
  Conversation,
  FollowRelation,
  HelpSubmission,
  Post,
  ReportRecord,
  StorageEstimateInput,
  StorageEstimateResult,
  UserAccount,
  VerificationStatus,
} from './types';

export function isApprovedActiveMember(
  user: UserAccount | null | undefined,
  colleges: College[]
): boolean {
  if (!user || user.deleted) return false;
  if (
    user.role === 'super_admin' ||
    user.role === 'assistant_super_admin' ||
    user.role === 'college_admin'
  ) {
    return true;
  }
  if (user.verificationStatus !== 'Approved') return false;
  const college = colleges.find((c) => c.id === user.collegeId);
  return Boolean(college && college.status === 'Active');
}

export function isBlockedBetween(
  userAId: string,
  userBId: string,
  blocks: BlockRelation[]
): boolean {
  return blocks.some(
    (b) =>
      (b.blockerId === userAId && b.blockedId === userBId) ||
      (b.blockerId === userBId && b.blockedId === userAId)
  );
}

export function isApprovedFollower(
  followerId: string,
  targetId: string,
  follows: FollowRelation[]
): boolean {
  return follows.some(
    (f) => f.followerId === followerId && f.targetId === targetId && f.status === 'approved'
  );
}

export function hasAdminCapability(
  actor: UserAccount | null | undefined,
  capability: AdminCapabilityKey,
  targetCollegeId: string,
  assistants: AssistantSuperAdminConfig[]
): boolean {
  if (!actor || actor.deleted) return false;
  if (actor.role === 'super_admin') return true;
  if (actor.role === 'assistant_super_admin') {
    const asa = assistants.find((a) => a.userId === actor.id);
    if (!asa || !asa.enabled) return false;
    if (asa.authorityScope === 'cvs_only' && targetCollegeId !== 'cvs') return false;
    return Boolean(asa.capabilities[capability]);
  }
  if (actor.role === 'college_admin') {
    if (actor.collegeId !== targetCollegeId) return false;
    const allowedCollegeAdminCapabilities: AdminCapabilityKey[] = [
      'review_id_docs',
      'approve_reject_apps',
      'reverse_approvals',
      'suspend_restore_accounts',
      'moderate_content',
      'review_reports',
      'manage_programmes',
      'manage_resources',
      'view_analytics',
    ];
    return allowedCollegeAdminCapabilities.includes(capability);
  }
  return false;
}

export function canViewPost(
  viewer: UserAccount | null | undefined,
  post: Post,
  colleges: College[],
  blocks: BlockRelation[],
  follows: FollowRelation[],
  assistants: AssistantSuperAdminConfig[] = []
): boolean {
  if (!viewer || viewer.deleted) return false;

  // Moderators / Super Admin with scoped capability can inspect for moderation
  if (
    viewer.role === 'super_admin' ||
    hasAdminCapability(viewer, 'moderate_content', post.collegeId, assistants)
  ) {
    return true;
  }

  // Non-approved / pending / suspended / rejected / expired students cannot read ANY campus posts
  if (!isApprovedActiveMember(viewer, colleges)) return false;

  // Strict college isolation
  if (viewer.collegeId !== post.collegeId) return false;

  // Hidden by moderator is unavailable to regular students
  if (post.hiddenByModerator && viewer.id !== post.authorId) return false;

  // Bidirectional block check
  if (isBlockedBetween(viewer.id, post.authorId, blocks)) return false;

  // Author can always view their own post while active
  if (viewer.id === post.authorId) return true;

  if (post.audience === 'Campus') return true;

  // Approved Followers audience
  return isApprovedFollower(viewer.id, post.authorId, follows);
}

export function canViewStudentProfile(
  viewer: UserAccount | null | undefined,
  target: UserAccount,
  colleges: College[],
  blocks: BlockRelation[],
  assistants: AssistantSuperAdminConfig[] = []
): boolean {
  if (!viewer || viewer.deleted || target.deleted) return false;
  if (viewer.id === target.id) return true;
  if (
    viewer.role === 'super_admin' ||
    hasAdminCapability(viewer, 'review_id_docs', target.collegeId, assistants) ||
    hasAdminCapability(viewer, 'suspend_restore_accounts', target.collegeId, assistants)
  ) {
    return true;
  }
  if (!isApprovedActiveMember(viewer, colleges)) return false;
  if (viewer.collegeId !== target.collegeId) return false;
  if (target.verificationStatus !== 'Approved') return false;
  if (isBlockedBetween(viewer.id, target.id, blocks)) return false;
  return true;
}

export function sanitizeUserForViewer(
  viewer: UserAccount | null | undefined,
  target: UserAccount,
  assistants: AssistantSuperAdminConfig[] = []
): Omit<UserAccount, 'email' | 'rollNumber' | 'idFrontPreview' | 'idBackPreview'> & {
  email?: string;
  rollNumber?: string;
  idFrontPreview?: string;
  idBackPreview?: string;
} {
  const isSelf = viewer?.id === target.id;
  const canInspectVerification =
    viewer &&
    (viewer.role === 'super_admin' ||
      hasAdminCapability(viewer, 'review_id_docs', target.collegeId, assistants));

  if (isSelf || canInspectVerification) {
    return { ...target };
  }

  // Never expose student email, roll number, or verification ID documents to other students
  const {
    email: _email,
    rollNumber: _roll,
    idFrontPreview: _front,
    idBackPreview: _back,
    ...publicSafe
  } = target;

  return {
    ...publicSafe,
    semester: target.showSemesterPublicly ? target.semester : 0,
  };
}

export function canViewIdDocument(
  viewer: UserAccount | null | undefined,
  target: UserAccount,
  assistants: AssistantSuperAdminConfig[]
): boolean {
  if (!viewer || viewer.deleted) return false;
  if (viewer.id === target.id) return true;
  return hasAdminCapability(viewer, 'review_id_docs', target.collegeId, assistants);
}

export function canSendMessageInConversation(
  sender: UserAccount | null | undefined,
  recipient: UserAccount | null | undefined,
  conversation: Conversation | null | undefined,
  colleges: College[],
  blocks: BlockRelation[]
): { allowed: boolean; reason?: string } {
  if (!sender || !recipient || !conversation) {
    return { allowed: false, reason: 'Conversation unavailable.' };
  }
  if (!isApprovedActiveMember(sender, colleges) || !isApprovedActiveMember(recipient, colleges)) {
    return { allowed: false, reason: 'Both members must hold approved campus access.' };
  }
  if (sender.collegeId !== recipient.collegeId || sender.collegeId !== conversation.collegeId) {
    return { allowed: false, reason: 'Cross-college messaging is disabled.' };
  }
  if (isBlockedBetween(sender.id, recipient.id, blocks)) {
    return { allowed: false, reason: 'Messaging unavailable due to block settings.' };
  }
  if (!conversation.participantIds.includes(sender.id) || !conversation.participantIds.includes(recipient.id)) {
    return { allowed: false, reason: 'Not a conversation participant.' };
  }
  if (conversation.status === 'closed') {
    return { allowed: false, reason: 'Conversation closed. Send a new message request to reopen.' };
  }
  return { allowed: true };
}

export function canTransitionMembership(
  actor: UserAccount | null | undefined,
  target: UserAccount,
  nextStatus: VerificationStatus,
  reason: string,
  assistants: AssistantSuperAdminConfig[]
): { allowed: boolean; error?: string } {
  if (!actor || actor.deleted) {
    return { allowed: false, error: 'Authentication required.' };
  }
  if (actor.id === target.id) {
    return { allowed: false, error: 'Students and admins cannot approve or modify their own verification status.' };
  }
  if (!reason || reason.trim().length < 3) {
    return { allowed: false, error: 'A clear administrative reason is required for every decision.' };
  }

  const requiredCapability: AdminCapabilityKey =
    nextStatus === 'Suspended' || nextStatus === 'Expired'
      ? 'suspend_restore_accounts'
      : target.verificationStatus === 'Approved'
        ? 'reverse_approvals'
        : 'approve_reject_apps';

  if (!hasAdminCapability(actor, requiredCapability, target.collegeId, assistants)) {
    return {
      allowed: false,
      error: 'You lack the required scoped capability for this verification action.',
    };
  }

  return { allowed: true };
}

export function canManageAssistantAdmin(
  actor: UserAccount | null | undefined,
  currentAssistants: AssistantSuperAdminConfig[],
  action: 'create' | 'update' | 'remove' | 'revoke_all'
): { allowed: boolean; error?: string } {
  if (!actor || actor.deleted) {
    return { allowed: false, error: 'Authentication required.' };
  }
  // Only the founder Super Admin can appoint, remove, or change Assistant Super Admin powers
  if (actor.role !== 'super_admin') {
    return {
      allowed: false,
      error: 'Only the Super Admin can appoint, remove, or modify Assistant Super Admin permissions.',
    };
  }
  if (action === 'create' && currentAssistants.length >= 5) {
    return {
      allowed: false,
      error: 'Maximum limit of 5 Assistant Super Admins reached. A sixth Assistant Super Admin cannot be created.',
    };
  }
  return { allowed: true };
}

export function sanitizeReportForViewer(
  viewer: UserAccount | null | undefined,
  report: ReportRecord,
  assistants: AssistantSuperAdminConfig[]
): (Omit<ReportRecord, 'reporterId'> & { reporterId?: string }) | null {
  if (!viewer || viewer.deleted) return null;
  if (viewer.id === report.reporterId) {
    return { ...report };
  }
  // Accused person must NEVER see who reported them
  if (report.targetOwnerId === viewer.id) {
    return null;
  }
  if (hasAdminCapability(viewer, 'review_reports', report.collegeId, assistants)) {
    return { ...report };
  }
  return null;
}

export function canViewHelpSubmission(
  viewer: UserAccount | null | undefined,
  submission: HelpSubmission,
  colleges: College[],
  assistants: AssistantSuperAdminConfig[]
): boolean {
  if (!viewer || viewer.deleted) return false;
  if (submission.kind === 'Private Complaint') {
    // Conflict of interest: user complained against cannot view/handle
    if (submission.againstUserId && submission.againstUserId === viewer.id) {
      return false;
    }
    if (viewer.id === submission.authorId) return true;
    if (
      submission.assignedHandlerId === viewer.id &&
      hasAdminCapability(viewer, 'review_complaints', submission.collegeId, assistants)
    ) {
      return true;
    }
    if (viewer.role === 'super_admin') {
      // Super Admin only sees assigned/escalated or justified cases, never unauthorised random moderators
      return true;
    }
    return false;
  }

  if (submission.kind === 'Ask Campus') {
    return (
      isApprovedActiveMember(viewer, colleges) && viewer.collegeId === submission.collegeId
    );
  }

  return viewer.id === submission.authorId || viewer.role === 'super_admin';
}

export function calculateStorageEstimate(input: StorageEstimateInput): StorageEstimateResult {
  const students = Math.max(0, input.students);
  const monthlyPhotos = Math.max(0, input.monthlyPhotosPerStudent);
  const avgPhotoKb = Math.max(0, input.averagePhotoSizeKb);
  const viewsPerPhoto = Math.max(0, input.viewsPerNewPhoto);
  const avgIdKb = Math.max(0, input.averageCompressedIdKb);

  // Convert KB to decimal GB (1,000,000 KB = 1 GB, matching Blueprint page 35: 100 * 10 * 250KB = 0.25 GB)
  const newPhotoStorageGb = Number(((students * monthlyPhotos * avgPhotoKb) / 1_000_000).toFixed(2));
  const temporaryIdStorageGb = Number(((students * 2 * avgIdKb) / 1_000_000).toFixed(2));
  const combinedNewStorageGb = Number((newPhotoStorageGb + temporaryIdStorageGb).toFixed(2));
  const estimatedPhotoTransferGb = Number(
    ((students * monthlyPhotos * avgPhotoKb * viewsPerPhoto) / 1_000_000).toFixed(2)
  );

  // Free tier allowances: 1 GB storage, 5 GB egress
  const storageAllowancePercent = Math.round((combinedNewStorageGb / 1.0) * 100);
  const egressAllowancePercent = Math.round((estimatedPhotoTransferGb / 5.0) * 100);

  return {
    newPhotoStorageGb,
    temporaryIdStorageGb,
    combinedNewStorageGb,
    estimatedPhotoTransferGb,
    storageAllowancePercent,
    egressAllowancePercent,
  };
}
