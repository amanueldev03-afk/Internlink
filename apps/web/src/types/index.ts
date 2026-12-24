// Shared TypeScript domain types and the 11-role union type for apps/web.
export const USER_ROLES = [
  'SYSTEM_ADMIN',
  'DEPT_COORDINATOR',
  'DEAN',
  'INTERNSHIP_OFFICER',
  'DORM_ADMIN',
  'STUDENT_UNION',
  'FINANCE_OFFICER',
  'UNIV_ADVISOR',
  'COMPANY_HR',
  'COMPANY_ADVISOR',
  'STUDENT',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_LABELS: Record<UserRole, string> = {
  SYSTEM_ADMIN: 'System Admin',
  DEPT_COORDINATOR: 'Department Coordinator',
  DEAN: 'Dean',
  INTERNSHIP_OFFICER: 'Internship Officer',
  DORM_ADMIN: 'Dormitory Admin',
  STUDENT_UNION: 'Student Union',
  FINANCE_OFFICER: 'Finance Officer',
  UNIV_ADVISOR: 'University Advisor',
  COMPANY_HR: 'Company HR',
  COMPANY_ADVISOR: 'Company Advisor',
  STUDENT: 'Student',
};

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  type: 'UNIVERSITY' | 'COMPANY';
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
}

export interface StudentProfile {
  id: string;
  studentIdNumber: string;
  departmentId: string | null;
  academicYear: number;
  graduationYear: number | null;
  cgpa: string | null;
  degreeProgram: string | null;
  skills: string[];
  softSkills: string[];
  interests: string[];
  careerGoals: string | null;
  cvUrl: string | null;
  aiExtractedData?: Record<string, unknown> | null;
}

export interface CompanyProfile {
  id: string;
  companyName: string;
  registrationNumber: string;
  industry: string;
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
}

export interface StaffProfile {
  id: string;
  employeeId: string;
  departmentId: string | null;
  title: string | null;
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
}

export interface AuthenticatedIdentity {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  phone: string | null;
  isActive: boolean;
  organizationId: string | null;
  organization: OrganizationSummary | null;
  profile: StudentProfile | CompanyProfile | StaffProfile | null;
}

export type ApplicationStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'SHORTLISTED'
  | 'INTERVIEWING'
  | 'COMPANY_ACCEPTED'
  | 'DEPT_APPROVED'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'ESCALATED_TO_DEAN'
  | 'DEAN_APPROVED'
  | 'DEAN_REJECTED'
  | 'PLACED'
  | 'COMPLETED';

export type ClearanceOffice = 'DORM_ADMIN' | 'FINANCE_OFFICER' | 'STUDENT_UNION';
export type ClearanceItemStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'HOLD';
export type OverallClearanceStatus = 'CLEARED' | 'REJECTED' | 'INCOMPLETE';

export interface ClearanceChecklistItem {
  id: string;
  office: ClearanceOffice;
  status: ClearanceItemStatus;
  remarks?: string | null;
  reviewedAt?: string | null;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    totalPages?: number;
  };
}
