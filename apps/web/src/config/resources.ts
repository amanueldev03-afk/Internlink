// Refine Core resource definitions and role-scoped navigation metadata for all 11 InternLink roles.
import type { ResourceProps } from '@refinedev/core';
import type { UserRole } from '@/types';

export interface AppNavItem {
  key: string;
  label: string;
  path: string;
  icon:
    | 'LayoutDashboard'
    | 'Briefcase'
    | 'FileText'
    | 'CheckSquare'
    | 'ShieldAlert'
    | 'Building2'
    | 'Users'
    | 'FolderKanban'
    | 'Sparkles'
    | 'UserCircle'
    | 'Award';
  roles: UserRole[];
}

export const ALL_ROLES: UserRole[] = [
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
];

export const APP_NAV_ITEMS: AppNavItem[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    path: '/dashboard',
    icon: 'LayoutDashboard',
    roles: ALL_ROLES,
  },
  {
    key: 'internships',
    label: 'Internships',
    path: '/internships',
    icon: 'Briefcase',
    roles: ['STUDENT', 'DEPT_COORDINATOR', 'COMPANY_HR', 'INTERNSHIP_OFFICER', 'SYSTEM_ADMIN'],
  },
  {
    key: 'applications',
    label: 'Applications',
    path: '/applications',
    icon: 'FileText',
    roles: ['STUDENT', 'COMPANY_HR', 'DEPT_COORDINATOR', 'INTERNSHIP_OFFICER', 'SYSTEM_ADMIN'],
  },
  {
    key: 'dean-escalations',
    label: 'Dean Escalations',
    path: '/approvals/dean',
    icon: 'ShieldAlert',
    roles: ['DEAN', 'SYSTEM_ADMIN'],
  },
  {
    key: 'clearances',
    label: 'Clearances',
    path: '/clearances',
    icon: 'CheckSquare',
    roles: [
      'STUDENT',
      'DORM_ADMIN',
      'FINANCE_OFFICER',
      'STUDENT_UNION',
      'INTERNSHIP_OFFICER',
      'DEPT_COORDINATOR',
      'SYSTEM_ADMIN',
    ],
  },
  {
    key: 'projects',
    label: 'Projects & Reports',
    path: '/projects',
    icon: 'FolderKanban',
    roles: ['STUDENT', 'UNIV_ADVISOR', 'COMPANY_ADVISOR', 'DEPT_COORDINATOR', 'COMPANY_HR'],
  },
  {
    key: 'documents',
    label: 'Official Documents',
    path: '/documents',
    icon: 'Award',
    roles: ['STUDENT', 'INTERNSHIP_OFFICER', 'DEPT_COORDINATOR', 'COMPANY_HR', 'SYSTEM_ADMIN'],
  },
  {
    key: 'ai-career',
    label: 'AI Career Tools',
    path: '/ai-tools',
    icon: 'Sparkles',
    roles: ['STUDENT', 'UNIV_ADVISOR', 'COMPANY_ADVISOR'],
  },
  {
    key: 'companies',
    label: 'Company Approvals',
    path: '/admin/companies',
    icon: 'Building2',
    roles: ['SYSTEM_ADMIN', 'INTERNSHIP_OFFICER'],
  },
  {
    key: 'users',
    label: 'User Management',
    path: '/admin/users',
    icon: 'Users',
    roles: ['SYSTEM_ADMIN'],
  },
  {
    key: 'profile',
    label: 'My Profile',
    path: '/profile',
    icon: 'UserCircle',
    roles: ['STUDENT'],
  },
];

export const refineResources: ResourceProps[] = [
  {
    name: 'dashboard',
    list: '/dashboard',
    meta: { label: 'Dashboard' },
  },
  {
    name: 'internships',
    list: '/internships',
    meta: { label: 'Internships' },
  },
  {
    name: 'applications',
    list: '/applications',
    meta: { label: 'Applications' },
  },
  {
    name: 'approvals/dean',
    list: '/approvals/dean',
    meta: { label: 'Dean Escalations' },
  },
  {
    name: 'clearances',
    list: '/clearances',
    meta: { label: 'Clearances' },
  },
  {
    name: 'projects',
    list: '/projects',
    meta: { label: 'Projects & Reports' },
  },
  {
    name: 'documents',
    list: '/documents',
    meta: { label: 'Official Documents' },
  },
  {
    name: 'ai-tools',
    list: '/ai-tools',
    meta: { label: 'AI Career Tools' },
  },
  {
    name: 'companies',
    list: '/admin/companies',
    meta: { label: 'Company Approvals' },
  },
  {
    name: 'users',
    list: '/admin/users',
    meta: { label: 'User Management' },
  },
  {
    name: 'profile',
    list: '/profile',
    meta: { label: 'My Profile' },
  },
];
