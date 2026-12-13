export type VerificationStatus =
  | 'Draft'
  | 'Pending'
  | 'Under Review'
  | 'Correction Required'
  | 'Approved'
  | 'Rejected'
  | 'Suspended'
  | 'Expired';

export type UserRole =
  | 'super_admin'
  | 'assistant_super_admin'
  | 'college_admin'
  | 'student'
  | 'teacher'
  | 'staff'
  | 'principal';

export type AdminCapabilityKey =
  | 'manage_colleges'
  | 'manage_college_admins'
  | 'manage_programmes'
  | 'manage_teacher_staff'
  | 'review_id_docs'
  | 'approve_reject_apps'
  | 'reverse_approvals'
  | 'suspend_restore_accounts'
  | 'moderate_content'
  | 'review_reports'
  | 'investigate_messages'
  | 'review_complaints'
  | 'manage_resources'
  | 'configure_features'
  | 'view_analytics'
  | 'view_audit_history';

export type AdminCapabilities = Record<AdminCapabilityKey, boolean>;

export interface CollegeFeatureConfig {
  socialFeed: boolean;
  messaging: boolean;
  resources: boolean;
  campusQA: boolean;
  societiesDirectory: boolean;
  privateComplaints: boolean;
  teacherModule: boolean;
  staffModule: boolean;
  principalModule: boolean;
}

export interface College {
  id: string;
  name: string;
  shortName: string;
  campusZone: 'North Campus' | 'South Campus' | 'Off Campus';
  establishedYear: number;
  status: 'Active' | 'Inactive';
  registrationOpen: boolean;
  themeColor: string;
  description: string;
  features: CollegeFeatureConfig;
}

export interface Programme {
  id: string;
  name: string;
  shortName?: string;
  category: 'Common' | 'Legacy Vocational' | 'Newly Listed B.A.';
  curriculum: 'UGCF 2022' | 'DU Revised UG Syllabi';
  availableBatches: number[];
}

export interface VerificationDecisionRecord {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  fromStatus: VerificationStatus;
  toStatus: VerificationStatus;
  reason: string;
}

export interface UserAccount {
  id: string;
  collegeId: string;
  role: UserRole;
  fullName: string;
  username: string;
  email: string;
  emailVerified: boolean;
  rollNumber: string;
  admissionYear: number;
  programmeId: string;
  semester: number;
  bio: string;
  interests: string[];
  avatarSeed: string;
  verificationStatus: VerificationStatus;
  idFrontPreview?: string;
  idBackPreview?: string;
  idSubmittedAt?: string;
  statusReason?: string;
  decisionHistory: VerificationDecisionRecord[];
  mfaEnabled: boolean;
  showSemesterPublicly: boolean;
  deleted?: boolean;
  createdAt: string;
}

export interface AssistantSuperAdminConfig {
  id: string;
  slotNumber: 1 | 2 | 3 | 4 | 5;
  userId: string;
  label: string;
  suggestedResponsibility: string;
  enabled: boolean;
  authorityScope: 'cvs_only' | 'all_colleges';
  capabilities: AdminCapabilities;
}

export type PostAudience = 'Campus' | 'Approved Followers';
export type PostTag = 'Campus Life' | 'Academic' | 'Opportunity' | 'Question';

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  text: string;
  createdAt: string;
}

export interface Post {
  id: string;
  collegeId: string;
  authorId: string;
  text: string;
  tag: PostTag;
  audience: PostAudience;
  photoDataUrl?: string;
  photoAlt?: string;
  photoCaption?: string;
  likedBy: string[];
  savedBy: string[];
  comments: PostComment[];
  hiddenByModerator?: boolean;
  moderationReason?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface FollowRelation {
  id: string;
  collegeId: string;
  followerId: string;
  targetId: string;
  status: 'pending' | 'approved';
  createdAt: string;
}

export interface BlockRelation {
  id: string;
  collegeId: string;
  blockerId: string;
  blockedId: string;
  createdAt: string;
}

export interface MessageRequest {
  id: string;
  collegeId: string;
  senderId: string;
  recipientId: string;
  introText: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface DirectMessage {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  clientRequestId: string;
  status: 'sent' | 'failed';
  createdAt: string;
}

export interface Conversation {
  id: string;
  collegeId: string;
  participantIds: [string, string];
  status: 'open' | 'closed';
  closedBy?: string;
  messages: DirectMessage[];
  updatedAt: string;
}

export type ResourceCategory =
  | 'Notes'
  | 'PYQs'
  | 'Syllabus'
  | 'Readings'
  | 'Slides'
  | 'Assignments';

export type PaperCategory = 'DSC' | 'DSE' | 'GE' | 'SEC' | 'VAC' | 'AEC';

export interface AcademicResource {
  id: string;
  collegeId: string;
  programmeId: string;
  curriculum: 'UGCF 2022' | 'DU Revised UG Syllabi';
  semester: number;
  subjectName: string;
  paperCode: string;
  paperCategory: PaperCategory;
  materialType: ResourceCategory;
  title: string;
  driveUrl: string;
  suggestedByUserId: string;
  status: 'Approved' | 'Pending Approval' | 'Broken Reported';
  brokenReportCount: number;
  savedBy: string[];
  createdAt: string;
}

export interface CampusSociety {
  id: string;
  collegeId: string;
  name: string;
  category: string;
  description: string;
  convenorInfo: string;
  memberCount: number;
}

export interface ReportRecord {
  id: string;
  collegeId: string;
  reporterId: string;
  targetType: 'post' | 'user' | 'message' | 'resource';
  targetId: string;
  targetOwnerId?: string;
  reason: string;
  details: string;
  status: 'Open' | 'Dismissed' | 'Warned' | 'Hidden' | 'Suspended' | 'Appealed';
  resolutionNote?: string;
  reviewedBy?: string;
  createdAt: string;
}

export interface HelpSubmission {
  id: string;
  collegeId: string;
  authorId: string;
  kind: 'Ask Campus' | 'Suggestion' | 'Official Support' | 'Private Complaint';
  category: string;
  title: string;
  body: string;
  status: 'Open' | 'Under Review' | 'Resolved' | 'Escalated' | 'Restricted Preview';
  assignedHandlerId?: string;
  againstUserId?: string;
  replies: {
    id: string;
    authorId: string;
    text: string;
    createdAt: string;
  }[];
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  collegeId: string;
  type: 'verification' | 'follow' | 'message' | 'comment' | 'like' | 'moderation';
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  collegeScope: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string;
}

export interface StorageEstimateInput {
  students: number;
  monthlyPhotosPerStudent: number;
  averagePhotoSizeKb: number;
  viewsPerNewPhoto: number;
  averageCompressedIdKb: number;
}

export interface StorageEstimateResult {
  newPhotoStorageGb: number;
  temporaryIdStorageGb: number;
  combinedNewStorageGb: number;
  estimatedPhotoTransferGb: number;
  storageAllowancePercent: number;
  egressAllowancePercent: number;
}
