// Business logic layer generating verifiable PDF letters and enforcing clearance prerequisites.
import { randomBytes } from 'node:crypto';
import { uploadPdfBuffer } from '../../config/cloudinary.js';
import { env } from '../../config/env.js';
import type { AuthenticatedUser } from '../../middlewares/auth.middleware.js';
import { ApiError } from '../../shared/errors/ApiError.js';
import { generateAcceptanceLetterPdf } from '../../shared/pdf/acceptanceLetter.template.js';
import { generateCompletionCertificatePdf } from '../../shared/pdf/completionCertificate.template.js';
import { computeOverallClearanceStatus } from '../clearances/clearances.service.js';
import { documentsRepository } from './documents.repository.js';

function generateDocumentCode(prefix: string): string {
  const year = new Date().getUTCFullYear();
  const token = randomBytes(3).toString('hex').toUpperCase();
  return `IL-${prefix}-${year}-${token}`;
}

function generateVerificationCode(): string {
  return `VRF-${randomBytes(8).toString('hex').toUpperCase()}`;
}

export const documentsService = {
  async generateAcceptanceLetter(applicationId: string, actor: AuthenticatedUser) {
    const context = await documentsRepository.findPlacementDetailsForLetter(applicationId);
    if (!context) {
      throw ApiError.notFound('Application not found');
    }

    const { application, program, organization, student, studentProfile, department } = context;

    // Guard 1: Application must be PLACED.
    if (application.status !== 'PLACED') {
      throw ApiError.conflict(
        `Acceptance letter requires a PLACED application (current: ${application.status})`,
        undefined,
        'APPLICATION_NOT_PLACED',
      );
    }

    // Guard 2: All 3 clearances (DORM_ADMIN, FINANCE_OFFICER, STUDENT_UNION) must be APPROVED.
    const clearances = await documentsRepository.findClearanceItemsByApplication(application.id);
    const overallStatus = computeOverallClearanceStatus(clearances);
    if (overallStatus !== 'CLEARED') {
      throw ApiError.conflict(
        `All 3 university clearances must be APPROVED before generating an acceptance letter (current: ${overallStatus})`,
        {
          overallStatus,
          clearances: clearances.map((c) => ({ office: c.office, status: c.status })),
        },
        'CLEARANCE_INCOMPLETE',
      );
    }

    // Prevent duplicate active issuance unless explicitly revoked.
    const existing = await documentsRepository.findExistingDocument(
      application.id,
      'ACCEPTANCE_LETTER',
    );
    if (existing) {
      throw ApiError.conflict(
        'An official acceptance letter has already been issued for this application',
        { documentCode: existing.documentCode, verificationCode: existing.verificationCode },
        'DOCUMENT_ALREADY_ISSUED',
      );
    }

    const university = actor.organizationId
      ? await documentsRepository.findUniversityById(actor.organizationId)
      : null;

    const universityName = university?.name ?? 'InternLink University';
    const documentCode = generateDocumentCode('ACC');
    const verificationCode = generateVerificationCode();
    const issuedAt = new Date();
    const verifyPath = `/api/v1/documents/verify/${verificationCode}`;
    const verifyUrl = `${env.BETTER_AUTH_URL.replace(/\/$/, '')}${verifyPath}`;

    const pdfBytes = await generateAcceptanceLetterPdf({
      universityName,
      documentCode,
      verificationCode,
      issuedAt,
      studentName: student.name,
      studentEmail: student.email,
      studentIdNumber: studentProfile?.studentIdNumber ?? 'N/A',
      departmentName: department?.name ?? 'General Studies',
      degreeProgram: studentProfile?.degreeProgram ?? 'Undergraduate Program',
      hostOrganizationName: organization.name,
      programTitle: program.title,
      programType: program.type,
      location: program.isRemote ? 'Remote' : (program.location ?? 'On-site'),
      startDate: program.startDate,
      endDate: program.endDate,
      issuedByName: actor.name,
      verifyUrl,
    });

    const upload = await uploadPdfBuffer(pdfBytes, {
      folder: 'internlink/acceptance-letters',
      publicId: documentCode,
    });

    const created = await documentsRepository.createDocument({
      applicationId: application.id,
      studentId: student.id,
      type: 'ACCEPTANCE_LETTER',
      documentCode,
      verificationCode,
      cloudinaryUrl: upload.url,
      cloudinaryPublicId: upload.publicId,
      issuedById: actor.id,
      issuedAt,
      metadata: {
        storage: upload.storage,
        byteLength: upload.byteLength,
        universityName,
        hostOrganizationName: organization.name,
        programTitle: program.title,
        verifyPath,
      },
    });

    return {
      document: created,
      downloadUrl: upload.url,
      storage: upload.storage,
      verifyPath,
    };
  },

  async listApplicationDocuments(applicationId: string, actor: AuthenticatedUser) {
    const application = await documentsRepository.findApplicationById(applicationId);
    if (!application) {
      throw ApiError.notFound('Application not found');
    }

    if (actor.role === 'STUDENT' && application.studentId !== actor.id) {
      throw ApiError.forbidden(
        'You can only view documents for your own application',
        'OWNERSHIP_REQUIRED',
      );
    }

    if (
      (actor.role === 'COMPANY_HR' || actor.role === 'COMPANY_ADVISOR') &&
      application.organizationId !== actor.organizationId
    ) {
      throw ApiError.forbidden(
        'You can only view documents for placements within your company',
        'OWNERSHIP_REQUIRED',
      );
    }

    const rows = await documentsRepository.listByApplication(applicationId);
    return rows.map((row) => ({
      ...row.document,
      issuedBy: row.issuedBy,
      verifyPath: `/api/v1/documents/verify/${row.document.verificationCode}`,
    }));
  },

  async verifyDocument(verificationCode: string) {
    const row = await documentsRepository.findByVerificationCode(verificationCode.trim());
    if (!row) {
      throw ApiError.notFound(
        'No official document matches this verification code',
        'DOCUMENT_NOT_FOUND',
      );
    }

    const isValid = row.document.status === 'ISSUED' || row.document.status === 'VERIFIED';

    return {
      valid: isValid,
      status: row.document.status,
      type: row.document.type,
      documentCode: row.document.documentCode,
      verificationCode: row.document.verificationCode,
      issuedAt: row.document.issuedAt,
      student: {
        name: row.student.name,
        studentIdNumber: row.studentProfile?.studentIdNumber ?? null,
        department: row.department?.name ?? null,
      },
      placement: {
        organizationName: row.organization.name,
        organizationType: row.organization.type,
        programTitle: row.program.title,
        programType: row.program.type,
        startDate: row.program.startDate,
        endDate: row.program.endDate,
      },
    };
  },

  async generateCompletionCertificate(applicationId: string, actor: AuthenticatedUser) {
    const context = await documentsRepository.findPlacementDetailsForLetter(applicationId);
    if (!context) {
      throw ApiError.notFound('Application not found');
    }

    const { application, program, organization, student, studentProfile, department } = context;

    if (application.status !== 'PLACED' && application.status !== 'COMPLETED') {
      throw ApiError.conflict(
        `Completion certificate requires a PLACED application (current: ${application.status})`,
        undefined,
        'APPLICATION_NOT_PLACED',
      );
    }

    const existing = await documentsRepository.findExistingDocument(
      application.id,
      'COMPLETION_CERTIFICATE',
    );
    if (existing) {
      throw ApiError.conflict(
        'An official completion certificate has already been issued for this application',
        { documentCode: existing.documentCode, verificationCode: existing.verificationCode },
        'DOCUMENT_ALREADY_ISSUED',
      );
    }

    const { finalResult, project } = await documentsRepository.findFinalResultAndProject(
      application.id,
    );

    if (!finalResult) {
      throw ApiError.conflict(
        'Both company and academic evaluations must be submitted before issuing a completion certificate',
        undefined,
        'FINAL_RESULT_REQUIRED',
      );
    }

    if (!finalResult.passStatus) {
      throw ApiError.conflict(
        `Completion certificate cannot be issued because the student did not pass (grade: ${finalResult.letterGrade}, total: ${finalResult.weightedTotal})`,
        {
          weightedTotal: finalResult.weightedTotal,
          letterGrade: finalResult.letterGrade,
          passStatus: 'FAILED',
        },
        'INTERNSHIP_NOT_PASSED',
      );
    }

    const university = actor.organizationId
      ? await documentsRepository.findUniversityById(actor.organizationId)
      : null;

    const universityName = university?.name ?? 'InternLink University';
    const documentCode = generateDocumentCode('CRT');
    const verificationCode = generateVerificationCode();
    const completionDate = new Date();
    const verifyPath = `/api/v1/documents/verify/${verificationCode}`;
    const verifyUrl = `${env.BETTER_AUTH_URL.replace(/\/$/, '')}${verifyPath}`;

    const pdfBytes = await generateCompletionCertificatePdf({
      universityName,
      documentCode,
      verificationCode,
      completionDate,
      studentName: student.name,
      studentIdNumber: studentProfile?.studentIdNumber ?? 'N/A',
      departmentName: department?.name ?? 'General Studies',
      degreeProgram: studentProfile?.degreeProgram ?? 'Undergraduate Program',
      hostOrganizationName: organization.name,
      programTitle: program.title,
      projectTitle: project?.title ?? program.title,
      companyScore: finalResult.companyScore ?? 'N/A',
      academicScore: finalResult.academicScore ?? 'N/A',
      weightedTotal: finalResult.weightedTotal,
      letterGrade: finalResult.letterGrade,
      issuedByName: actor.name,
      verifyUrl,
    });

    const upload = await uploadPdfBuffer(pdfBytes, {
      folder: 'internlink/completion-certificates',
      publicId: documentCode,
    });

    const created = await documentsRepository.createDocument({
      applicationId: application.id,
      studentId: student.id,
      type: 'COMPLETION_CERTIFICATE',
      documentCode,
      verificationCode,
      cloudinaryUrl: upload.url,
      cloudinaryPublicId: upload.publicId,
      issuedById: actor.id,
      issuedAt: completionDate,
      metadata: {
        storage: upload.storage,
        byteLength: upload.byteLength,
        universityName,
        hostOrganizationName: organization.name,
        programTitle: program.title,
        projectTitle: project?.title ?? null,
        weightedTotal: finalResult.weightedTotal,
        letterGrade: finalResult.letterGrade,
        verifyPath,
      },
    });

    const updatedApplication = await documentsRepository.markApplicationCompleted({
      applicationId: application.id,
      fromStatus: application.status,
      actorId: actor.id,
      actorRole: actor.role,
      documentCode,
    });

    return {
      document: created,
      application: updatedApplication,
      finalResult: {
        ...finalResult,
        isPassed: finalResult.passStatus,
        passStatus: 'PASSED' as const,
      },
      downloadUrl: upload.url,
      storage: upload.storage,
      verifyPath,
    };
  },
};
