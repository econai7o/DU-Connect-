import type {
  AdminCapabilities,
  AdminCapabilityKey,
  CampusSociety,
  College,
  Programme,
} from './types';

export const DU_COLLEGES: College[] = [
  {
    id: 'cvs',
    name: 'College of Vocational Studies',
    shortName: 'CVS',
    campusZone: 'South Campus',
    establishedYear: 1972,
    status: 'Active',
    registrationOpen: true,
    themeColor: '#0B7930',
    description:
      'First operational pilot campus on DU Connect. Verified CVS students can share campus updates, connect across courses, and browse batch-aligned study resources.',
    features: {
      socialFeed: true,
      messaging: true,
      resources: true,
      campusQA: true,
      societiesDirectory: true,
      privateComplaints: false,
      teacherModule: false,
      staffModule: false,
      principalModule: false,
    },
  },
  {
    id: 'gargi',
    name: 'Gargi College',
    shortName: 'Gargi',
    campusZone: 'South Campus',
    establishedYear: 1967,
    status: 'Inactive',
    registrationOpen: false,
    themeColor: '#104832',
    description: 'Isolated DU college community awaiting Super Admin activation.',
    features: {
      socialFeed: true,
      messaging: false,
      resources: true,
      campusQA: true,
      societiesDirectory: true,
      privateComplaints: false,
      teacherModule: false,
      staffModule: false,
      principalModule: false,
    },
  },
  {
    id: 'hansraj',
    name: 'Hansraj College',
    shortName: 'Hansraj',
    campusZone: 'North Campus',
    establishedYear: 1948,
    status: 'Inactive',
    registrationOpen: false,
    themeColor: '#104832',
    description: 'Isolated DU college community awaiting Super Admin activation.',
    features: {
      socialFeed: true,
      messaging: false,
      resources: true,
      campusQA: true,
      societiesDirectory: true,
      privateComplaints: false,
      teacherModule: false,
      staffModule: false,
      principalModule: false,
    },
  },
  {
    id: 'hindu',
    name: 'Hindu College',
    shortName: 'Hindu',
    campusZone: 'North Campus',
    establishedYear: 1899,
    status: 'Inactive',
    registrationOpen: false,
    themeColor: '#104832',
    description: 'Isolated DU college community awaiting Super Admin activation.',
    features: {
      socialFeed: true,
      messaging: false,
      resources: true,
      campusQA: true,
      societiesDirectory: true,
      privateComplaints: false,
      teacherModule: false,
      staffModule: false,
      principalModule: false,
    },
  },
  {
    id: 'kmc',
    name: 'Kirori Mal College',
    shortName: 'KMC',
    campusZone: 'North Campus',
    establishedYear: 1954,
    status: 'Inactive',
    registrationOpen: false,
    themeColor: '#104832',
    description: 'Isolated DU college community awaiting Super Admin activation.',
    features: {
      socialFeed: true,
      messaging: false,
      resources: true,
      campusQA: true,
      societiesDirectory: true,
      privateComplaints: false,
      teacherModule: false,
      staffModule: false,
      principalModule: false,
    },
  },
  {
    id: 'lsr',
    name: 'Lady Shri Ram College for Women',
    shortName: 'LSR',
    campusZone: 'South Campus',
    establishedYear: 1956,
    status: 'Inactive',
    registrationOpen: false,
    themeColor: '#104832',
    description: 'Isolated DU college community awaiting Super Admin activation.',
    features: {
      socialFeed: true,
      messaging: false,
      resources: true,
      campusQA: true,
      societiesDirectory: true,
      privateComplaints: false,
      teacherModule: false,
      staffModule: false,
      principalModule: false,
    },
  },
  {
    id: 'pgdav',
    name: 'PGDAV College',
    shortName: 'PGDAV',
    campusZone: 'South Campus',
    establishedYear: 1957,
    status: 'Inactive',
    registrationOpen: false,
    themeColor: '#104832',
    description: 'Isolated DU college community awaiting Super Admin activation.',
    features: {
      socialFeed: true,
      messaging: false,
      resources: true,
      campusQA: true,
      societiesDirectory: true,
      privateComplaints: false,
      teacherModule: false,
      staffModule: false,
      principalModule: false,
    },
  },
  {
    id: 'ramjas',
    name: 'Ramjas College',
    shortName: 'Ramjas',
    campusZone: 'North Campus',
    establishedYear: 1917,
    status: 'Inactive',
    registrationOpen: false,
    themeColor: '#104832',
    description: 'Isolated DU college community awaiting Super Admin activation.',
    features: {
      socialFeed: true,
      messaging: false,
      resources: true,
      campusQA: true,
      societiesDirectory: true,
      privateComplaints: false,
      teacherModule: false,
      staffModule: false,
      principalModule: false,
    },
  },
  {
    id: 'srcc',
    name: 'Shri Ram College of Commerce',
    shortName: 'SRCC',
    campusZone: 'North Campus',
    establishedYear: 1926,
    status: 'Inactive',
    registrationOpen: false,
    themeColor: '#104832',
    description: 'Isolated DU college community awaiting Super Admin activation.',
    features: {
      socialFeed: true,
      messaging: false,
      resources: true,
      campusQA: true,
      societiesDirectory: true,
      privateComplaints: false,
      teacherModule: false,
      staffModule: false,
      principalModule: false,
    },
  },
  {
    id: 'venky',
    name: 'Sri Venkateswara College',
    shortName: 'SVC',
    campusZone: 'South Campus',
    establishedYear: 1961,
    status: 'Inactive',
    registrationOpen: false,
    themeColor: '#104832',
    description: 'Isolated DU college community awaiting Super Admin activation.',
    features: {
      socialFeed: true,
      messaging: false,
      resources: true,
      campusQA: true,
      societiesDirectory: true,
      privateComplaints: false,
      teacherModule: false,
      staffModule: false,
      principalModule: false,
    },
  },
];

// Complete 20-programme CVS catalogue combined from 2025-26 & 2026-27 Prospectuses
export const CVS_PROGRAMMES: Programme[] = [
  // A. Common programmes (1–9)
  {
    id: 'ba-hons-economics',
    name: 'B.A. (Hons.) Economics',
    shortName: 'Eco (Hons.)',
    category: 'Common',
    curriculum: 'UGCF 2022',
    availableBatches: [2023, 2024, 2025, 2026],
  },
  {
    id: 'ba-hons-english',
    name: 'B.A. (Hons.) English',
    shortName: 'Eng (Hons.)',
    category: 'Common',
    curriculum: 'UGCF 2022',
    availableBatches: [2023, 2024, 2025, 2026],
  },
  {
    id: 'ba-hons-hindi',
    name: 'B.A. (Hons.) Hindi',
    shortName: 'Hindi (Hons.)',
    category: 'Common',
    curriculum: 'UGCF 2022',
    availableBatches: [2023, 2024, 2025, 2026],
  },
  {
    id: 'ba-hons-history',
    name: 'B.A. (Hons.) History',
    shortName: 'History (Hons.)',
    category: 'Common',
    curriculum: 'UGCF 2022',
    availableBatches: [2023, 2024, 2025, 2026],
  },
  {
    id: 'bcom-hons',
    name: 'B.Com. (Hons.)',
    shortName: 'B.Com (H)',
    category: 'Common',
    curriculum: 'UGCF 2022',
    availableBatches: [2023, 2024, 2025, 2026],
  },
  {
    id: 'ba-hons-bbe',
    name: 'B.A. (Hons.) Business Economics / BBE',
    shortName: 'BBE',
    category: 'Common',
    curriculum: 'UGCF 2022',
    availableBatches: [2023, 2024, 2025, 2026],
  },
  {
    id: 'bsc-hons-cs',
    name: 'B.Sc. (Hons.) Computer Science',
    shortName: 'CS (Hons.)',
    category: 'Common',
    curriculum: 'UGCF 2022',
    availableBatches: [2023, 2024, 2025, 2026],
  },
  {
    id: 'bms',
    name: 'Bachelor of Management Studies (BMS)',
    shortName: 'BMS',
    category: 'Common',
    curriculum: 'UGCF 2022',
    availableBatches: [2023, 2024, 2025, 2026],
  },
  {
    id: 'ba-vs-tourism',
    name: 'B.A. (VS) Tourism Management',
    shortName: 'Tourism',
    category: 'Common',
    curriculum: 'UGCF 2022',
    availableBatches: [2023, 2024, 2025, 2026],
  },

  // B. Legacy vocational programmes (10–15) — retained for 2023, 2024, 2025 batches
  {
    id: 'ba-vs-omsp',
    name: 'Office Management and Secretarial Practice',
    shortName: 'OMSP',
    category: 'Legacy Vocational',
    curriculum: 'DU Revised UG Syllabi',
    availableBatches: [2023, 2024, 2025],
  },
  {
    id: 'ba-vs-mmrb',
    name: 'Marketing Management and Retail Business',
    shortName: 'MMRB',
    category: 'Legacy Vocational',
    curriculum: 'DU Revised UG Syllabi',
    availableBatches: [2023, 2024, 2025],
  },
  {
    id: 'ba-vs-hrm',
    name: 'Human Resource Management',
    shortName: 'HRM',
    category: 'Legacy Vocational',
    curriculum: 'DU Revised UG Syllabi',
    availableBatches: [2023, 2024, 2025],
  },
  {
    id: 'ba-vs-mmi',
    name: 'Management and Marketing of Insurance',
    shortName: 'MMI',
    category: 'Legacy Vocational',
    curriculum: 'DU Revised UG Syllabi',
    availableBatches: [2023, 2024, 2025],
  },
  {
    id: 'ba-vs-mm',
    name: 'Material Management',
    shortName: 'MM',
    category: 'Legacy Vocational',
    curriculum: 'DU Revised UG Syllabi',
    availableBatches: [2023, 2024, 2025],
  },
  {
    id: 'ba-vs-sme',
    name: 'Small and Medium Enterprises',
    shortName: 'SME',
    category: 'Legacy Vocational',
    curriculum: 'DU Revised UG Syllabi',
    availableBatches: [2023, 2024, 2025],
  },

  // C. Newly listed B.A. programmes (16–20) — 2026–27 prospectus
  {
    id: 'ba-prog-commerce-ca',
    name: 'B.A. Programme (Commerce + Computer Applications)',
    shortName: 'Com + CA',
    category: 'Newly Listed B.A.',
    curriculum: 'UGCF 2022',
    availableBatches: [2026],
  },
  {
    id: 'ba-prog-commerce-eco',
    name: 'B.A. Programme (Commerce + Economics)',
    shortName: 'Com + Eco',
    category: 'Newly Listed B.A.',
    curriculum: 'UGCF 2022',
    availableBatches: [2026],
  },
  {
    id: 'ba-prog-commerce-hindi',
    name: 'B.A. Programme (Commerce + Hindi)',
    shortName: 'Com + Hindi',
    category: 'Newly Listed B.A.',
    curriculum: 'UGCF 2022',
    availableBatches: [2026],
  },
  {
    id: 'ba-prog-eco-math',
    name: 'B.A. Programme (Economics + Mathematics)',
    shortName: 'Eco + Math',
    category: 'Newly Listed B.A.',
    curriculum: 'UGCF 2022',
    availableBatches: [2026],
  },
  {
    id: 'ba-prog-hist-polsci',
    name: 'B.A. Programme (History + Political Science)',
    shortName: 'Hist + PolSci',
    category: 'Newly Listed B.A.',
    curriculum: 'UGCF 2022',
    availableBatches: [2026],
  },
];

export const ADMISSION_BATCHES = [2026, 2025, 2024, 2023] as const;

export function getExpectedAcademicYear(admissionYear: number): number {
  switch (admissionYear) {
    case 2026:
      return 1;
    case 2025:
      return 2;
    case 2024:
      return 3;
    case 2023:
      return 4;
    default:
      return 1;
  }
}

export function getSemestersForBatch(admissionYear: number): [number, number] {
  switch (admissionYear) {
    case 2026:
      return [1, 2];
    case 2025:
      return [3, 4];
    case 2024:
      return [5, 6];
    case 2023:
      return [7, 8];
    default:
      return [1, 2];
  }
}

export function getProgrammesForBatch(admissionYear: number): Programme[] {
  return CVS_PROGRAMMES.filter((p) => p.availableBatches.includes(admissionYear));
}

export function getProgrammeById(programmeId: string): Programme | undefined {
  return CVS_PROGRAMMES.find((p) => p.id === programmeId);
}

export const ADMIN_CAPABILITY_META: {
  key: AdminCapabilityKey;
  group: 'Management' | 'Verification' | 'Content & Safety' | 'System';
  label: string;
}[] = [
  { key: 'manage_colleges', group: 'Management', label: 'Manage colleges' },
  { key: 'manage_college_admins', group: 'Management', label: 'Manage college admins' },
  { key: 'manage_programmes', group: 'Management', label: 'Manage programmes and departments' },
  { key: 'manage_teacher_staff', group: 'Management', label: 'Manage teacher and staff accounts' },
  { key: 'review_id_docs', group: 'Verification', label: 'Review college ID documents' },
  { key: 'approve_reject_apps', group: 'Verification', label: 'Approve or reject applications' },
  { key: 'reverse_approvals', group: 'Verification', label: 'Reverse previous approvals' },
  { key: 'suspend_restore_accounts', group: 'Verification', label: 'Suspend or restore accounts' },
  { key: 'moderate_content', group: 'Content & Safety', label: 'Moderate posts and comments' },
  { key: 'review_reports', group: 'Content & Safety', label: 'Review reports' },
  { key: 'investigate_messages', group: 'Content & Safety', label: 'Investigate reported messages' },
  { key: 'review_complaints', group: 'Content & Safety', label: 'Review assigned complaints' },
  { key: 'manage_resources', group: 'Content & Safety', label: 'Manage academic resources' },
  { key: 'configure_features', group: 'System', label: 'Configure delegated features' },
  { key: 'view_analytics', group: 'System', label: 'View analytics' },
  { key: 'view_audit_history', group: 'System', label: 'View delegated audit history' },
];

export function emptyAdminCapabilities(): AdminCapabilities {
  return {
    manage_colleges: false,
    manage_college_admins: false,
    manage_programmes: false,
    manage_teacher_staff: false,
    review_id_docs: false,
    approve_reject_apps: false,
    reverse_approvals: false,
    suspend_restore_accounts: false,
    moderate_content: false,
    review_reports: false,
    investigate_messages: false,
    review_complaints: false,
    manage_resources: false,
    configure_features: false,
    view_analytics: false,
    view_audit_history: false,
  };
}

export const CVS_SOCIETIES: CampusSociety[] = [
  {
    id: 'soc-comsoc',
    collegeId: 'cvs',
    name: 'ComSoc CVS',
    category: 'Commerce & Finance',
    description: 'The Commerce Society of CVS hosting case competitions, finance workshops, and peer mentorship.',
    convenorInfo: 'Student Core Team · Block B',
    memberCount: 142,
  },
  {
    id: 'soc-enactus',
    collegeId: 'cvs',
    name: 'Enactus CVS',
    category: 'Social Entrepreneurship',
    description: 'Community-driven social enterprise projects empowering local artisans and sustainable ventures.',
    convenorInfo: 'Project Leads · Room 14',
    memberCount: 88,
  },
  {
    id: 'soc-tech',
    collegeId: 'cvs',
    name: 'Techeons CVS',
    category: 'Computer Science & Tech',
    description: 'Department of Computer Science technical society organising hackathons, coding labs, and OSS sprints.',
    convenorInfo: 'CS Lab Wing',
    memberCount: 96,
  },
  {
    id: 'soc-debsoc',
    collegeId: 'cvs',
    name: 'Vakta — Debating Society',
    category: 'Literary & Debate',
    description: 'Parliamentary debates, MUN delegations, and public speaking sessions across Delhi University.',
    convenorInfo: 'Seminar Hall Annex',
    memberCount: 64,
  },
  {
    id: 'soc-kalakriti',
    collegeId: 'cvs',
    name: 'Kalakriti',
    category: 'Fine Arts & Photography',
    description: 'Campus photography walks, mural installations, and annual visual arts exhibitions.',
    convenorInfo: 'Open Lawn Studio',
    memberCount: 73,
  },
  {
    id: 'soc-nss',
    collegeId: 'cvs',
    name: 'NSS CVS',
    category: 'Community Service',
    description: 'National Service Scheme unit coordinating blood donation drives, literacy camps, and campus greening.',
    convenorInfo: 'Ground Floor Office',
    memberCount: 185,
  },
];

export const OFFICIAL_SUPPORT_CHANNELS = [
  {
    id: 'sup-nodal',
    title: 'CVS Student Verification & Nodal Desk',
    channel: 'verification@cvs.du.ac.in (Demo Reference)',
    scope: 'Roll number discrepancies, batch correction, and ID re-verification.',
  },
  {
    id: 'sup-anti-ragging',
    title: 'Anti-Ragging & Campus Safety Committee',
    channel: 'UGC 24x7 Helpline: 1800-180-5522 · CVS Proctorial Desk',
    scope: 'Immediate safety intervention and statutory anti-ragging escalation.',
  },
  {
    id: 'sup-icc',
    title: 'Internal Complaints Committee (ICC)',
    channel: 'College Principal Office · Authorised Committee',
    scope: 'Formal statutory grievances requiring confidential institutional handling.',
  },
  {
    id: 'sup-du-syllabus',
    title: 'University of Delhi Official Syllabi',
    channel: 'DU Revised UG Syllabi · UGCF 2022 Portal',
    scope: 'Authoritative paper codes, credit distribution, and reading lists.',
  },
];

export const MASTER_TRACKER_SECTIONS = [
  {
    id: '01',
    title: '01 — Foundation',
    items: [
      'Existing demo repository inspection',
      'DU Connect branding',
      'College directory',
      'CVS college configuration',
      'Responsive five-tab navigation',
    ],
  },
  {
    id: '02',
    title: '02 — Academics',
    items: [
      'Combined 20-programme catalogue',
      'Historical batch confirmation',
      'Year and semester selection',
      'Subject and paper-code mapping',
      'Official syllabus sources',
    ],
  },
  {
    id: '03',
    title: '03 — Verification',
    items: [
      'Authentication',
      'Student registration',
      'Private front/back ID uploads',
      'Manual review',
      'Pending account lock',
      'Approval and reversal',
    ],
  },
  {
    id: '04',
    title: '04 — Administration',
    items: [
      'Super Admin account',
      'Maximum five Assistant Super Admins',
      'Granular assistant permissions',
      'College Admin panel',
      'Feature and role configuration',
      'Administrative audit history',
    ],
  },
  {
    id: '05',
    title: '05 — Social',
    items: [
      'Campus feed',
      'Following feed',
      'Photo/text posting',
      'Profiles',
      'Follow requests',
      'Likes and comments',
      'Saved posts',
      'Notifications',
    ],
  },
  {
    id: '06',
    title: '06 — Interaction',
    items: [
      'Student discovery',
      'Society directory',
      'Report and Block',
      'Message requests',
      'Private text messaging',
    ],
  },
  {
    id: '07',
    title: '07 — Resources & Help',
    items: [
      'Notes and PYQ library',
      'Semester and subject filters',
      'Drive link management',
      'Campus Q&A',
      'Official support routes',
      'Restricted complaint demo',
    ],
  },
  {
    id: '08',
    title: '08 — Security & Testing',
    items: [
      'College isolation',
      'Private post permissions',
      'Private media security',
      'Admin MFA',
      'Account deletion',
      'Revocation tests',
      'Mobile performance tests',
      'Backup and rollback',
      'Pilot safety approval',
    ],
  },
];

export const MANDATORY_ACCEPTANCE_CRITERIA = [
  'Pending students cannot read any campus posts.',
  'Outsiders cannot access student records through backend requests.',
  "CVS students cannot read another college's private feed.",
  'An unapproved follower cannot open a followers-only post through a direct URL.',
  'Approved followers can read permitted posts.',
  'Blocking works in both directions.',
  'Revoked membership immediately denies new data requests.',
  'Students cannot approve themselves.',
  'Assistant admins cannot grant themselves additional powers.',
  'A sixth Assistant Super Admin cannot be created.',
  'College Admin cannot manage another college without authority.',
  'Super Admin can reverse a mistaken approval.',
  'ID photographs are not publicly accessible.',
  'Private media obeys audience permissions.',
  'Email and roll number are hidden from other students.',
  'Reports do not expose the reporter to the accused.',
  'Unrelated students cannot read complaints.',
  'Unauthorised moderators cannot open private complaints.',
  'A PYQ can be found using the correct academic filters.',
  'Failed uploads and messages do not create duplicates.',
  'All primary screens work at 360px mobile width.',
  'Account deletion revokes access.',
  'Sensitive admin actions create audit records.',
  'Backup restoration and rollback work correctly.',
];
