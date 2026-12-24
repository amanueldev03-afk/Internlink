// Barrel export combining all Drizzle schema tables, enums, and relational definitions.
import { relations } from 'drizzle-orm';
import {
  account,
  companyProfiles,
  departments,
  organizations,
  session,
  staffProfiles,
  studentProfiles,
  user,
} from './users.js';
import { internshipPrograms } from './internships.js';
import { applications, approvalLogs } from './applications.js';
import { accommodationRequests, clearanceItems, officialDocuments } from './clearances.js';
import { advisorAssignments, projects, weeklyReports } from './execution.js';
import { evaluations, finalResults } from './evaluations.js';

export * from './users.js';
export * from './internships.js';
export * from './applications.js';
export * from './clearances.js';
export * from './execution.js';
export * from './evaluations.js';

// ============================================================================
// Drizzle Relations
// ============================================================================

export const organizationsRelations = relations(organizations, ({ many }) => ({
  departments: many(departments),
  users: many(user),
  internshipPrograms: many(internshipPrograms),
  applications: many(applications),
  companyProfiles: many(companyProfiles),
  staffProfiles: many(staffProfiles),
}));

export const departmentsRelations = relations(departments, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [departments.organizationId],
    references: [organizations.id],
  }),
  studentProfiles: many(studentProfiles),
  staffProfiles: many(staffProfiles),
  internshipPrograms: many(internshipPrograms),
}));

export const userRelations = relations(user, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [user.organizationId],
    references: [organizations.id],
  }),
  sessions: many(session),
  accounts: many(account),
  studentProfile: one(studentProfiles, {
    fields: [user.id],
    references: [studentProfiles.userId],
  }),
  companyProfile: one(companyProfiles, {
    fields: [user.id],
    references: [companyProfiles.userId],
  }),
  staffProfile: one(staffProfiles, {
    fields: [user.id],
    references: [staffProfiles.userId],
  }),
  applications: many(applications, { relationName: 'studentApplications' }),
  approvalLogs: many(approvalLogs),
  createdPrograms: many(internshipPrograms),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}));

export const studentProfilesRelations = relations(studentProfiles, ({ one }) => ({
  user: one(user, {
    fields: [studentProfiles.userId],
    references: [user.id],
  }),
  department: one(departments, {
    fields: [studentProfiles.departmentId],
    references: [departments.id],
  }),
}));

export const companyProfilesRelations = relations(companyProfiles, ({ one }) => ({
  user: one(user, {
    fields: [companyProfiles.userId],
    references: [user.id],
  }),
  organization: one(organizations, {
    fields: [companyProfiles.organizationId],
    references: [organizations.id],
  }),
  verifiedBy: one(user, {
    fields: [companyProfiles.verifiedById],
    references: [user.id],
  }),
}));

export const staffProfilesRelations = relations(staffProfiles, ({ one }) => ({
  user: one(user, {
    fields: [staffProfiles.userId],
    references: [user.id],
  }),
  organization: one(organizations, {
    fields: [staffProfiles.organizationId],
    references: [organizations.id],
  }),
  department: one(departments, {
    fields: [staffProfiles.departmentId],
    references: [departments.id],
  }),
  verifiedBy: one(user, {
    fields: [staffProfiles.verifiedById],
    references: [user.id],
  }),
}));

export const internshipProgramsRelations = relations(internshipPrograms, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [internshipPrograms.organizationId],
    references: [organizations.id],
  }),
  department: one(departments, {
    fields: [internshipPrograms.departmentId],
    references: [departments.id],
  }),
  createdBy: one(user, {
    fields: [internshipPrograms.createdById],
    references: [user.id],
  }),
  applications: many(applications),
}));

export const applicationsRelations = relations(applications, ({ one, many }) => ({
  program: one(internshipPrograms, {
    fields: [applications.programId],
    references: [internshipPrograms.id],
  }),
  organization: one(organizations, {
    fields: [applications.organizationId],
    references: [organizations.id],
  }),
  student: one(user, {
    fields: [applications.studentId],
    references: [user.id],
    relationName: 'studentApplications',
  }),
  escalatedBy: one(user, {
    fields: [applications.escalatedById],
    references: [user.id],
    relationName: 'escalatedApplications',
  }),
  deanReviewedBy: one(user, {
    fields: [applications.deanReviewedById],
    references: [user.id],
    relationName: 'deanReviewedApplications',
  }),
  approvalLogs: many(approvalLogs),
  clearanceItems: many(clearanceItems),
  accommodationRequests: many(accommodationRequests),
  officialDocuments: many(officialDocuments),
  advisorAssignments: many(advisorAssignments),
  projects: many(projects),
  evaluations: many(evaluations),
  finalResult: one(finalResults, {
    fields: [applications.id],
    references: [finalResults.applicationId],
  }),
}));

export const approvalLogsRelations = relations(approvalLogs, ({ one }) => ({
  application: one(applications, {
    fields: [approvalLogs.applicationId],
    references: [applications.id],
  }),
  actor: one(user, {
    fields: [approvalLogs.actorId],
    references: [user.id],
  }),
}));

export const clearanceItemsRelations = relations(clearanceItems, ({ one }) => ({
  application: one(applications, {
    fields: [clearanceItems.applicationId],
    references: [applications.id],
  }),
  student: one(user, {
    fields: [clearanceItems.studentId],
    references: [user.id],
  }),
  reviewedBy: one(user, {
    fields: [clearanceItems.reviewedById],
    references: [user.id],
  }),
}));

export const accommodationRequestsRelations = relations(accommodationRequests, ({ one }) => ({
  application: one(applications, {
    fields: [accommodationRequests.applicationId],
    references: [applications.id],
  }),
  student: one(user, {
    fields: [accommodationRequests.studentId],
    references: [user.id],
  }),
  reviewedBy: one(user, {
    fields: [accommodationRequests.reviewedById],
    references: [user.id],
  }),
}));

export const officialDocumentsRelations = relations(officialDocuments, ({ one }) => ({
  application: one(applications, {
    fields: [officialDocuments.applicationId],
    references: [applications.id],
  }),
  student: one(user, {
    fields: [officialDocuments.studentId],
    references: [user.id],
  }),
  issuedBy: one(user, {
    fields: [officialDocuments.issuedById],
    references: [user.id],
  }),
}));

export const advisorAssignmentsRelations = relations(advisorAssignments, ({ one }) => ({
  application: one(applications, {
    fields: [advisorAssignments.applicationId],
    references: [applications.id],
  }),
  student: one(user, {
    fields: [advisorAssignments.studentId],
    references: [user.id],
  }),
  advisor: one(user, {
    fields: [advisorAssignments.advisorId],
    references: [user.id],
  }),
  assignedBy: one(user, {
    fields: [advisorAssignments.assignedById],
    references: [user.id],
  }),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  application: one(applications, {
    fields: [projects.applicationId],
    references: [applications.id],
  }),
  student: one(user, {
    fields: [projects.studentId],
    references: [user.id],
  }),
  weeklyReports: many(weeklyReports),
  evaluations: many(evaluations),
}));

export const weeklyReportsRelations = relations(weeklyReports, ({ one }) => ({
  project: one(projects, {
    fields: [weeklyReports.projectId],
    references: [projects.id],
  }),
  student: one(user, {
    fields: [weeklyReports.studentId],
    references: [user.id],
  }),
  reviewedBy: one(user, {
    fields: [weeklyReports.reviewedById],
    references: [user.id],
  }),
}));

export const evaluationsRelations = relations(evaluations, ({ one }) => ({
  application: one(applications, {
    fields: [evaluations.applicationId],
    references: [applications.id],
  }),
  project: one(projects, {
    fields: [evaluations.projectId],
    references: [projects.id],
  }),
  student: one(user, {
    fields: [evaluations.studentId],
    references: [user.id],
  }),
  evaluator: one(user, {
    fields: [evaluations.evaluatorId],
    references: [user.id],
  }),
}));

export const finalResultsRelations = relations(finalResults, ({ one }) => ({
  application: one(applications, {
    fields: [finalResults.applicationId],
    references: [applications.id],
  }),
  student: one(user, {
    fields: [finalResults.studentId],
    references: [user.id],
  }),
  approvedBy: one(user, {
    fields: [finalResults.approvedById],
    references: [user.id],
  }),
}));
