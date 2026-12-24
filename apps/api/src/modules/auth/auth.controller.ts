// Express request handlers and Zod schemas for authentication and onboarding.
import type { Request, Response } from 'express';
import { z } from 'zod';
import { ApiError } from '../../shared/errors/ApiError.js';
import { authService } from './auth.service.js';

const phoneSchema = z
  .string()
  .trim()
  .min(7)
  .max(30)
  .regex(/^(?=.*\d)[+\d\s().-]+$/, 'Invalid phone number format');

export const registerStudentSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().max(254),
  password: z.string().min(8).max(128),
  phone: phoneSchema.optional(),
  studentIdNumber: z.string().trim().min(2).max(64),
  departmentId: z.uuid().optional(),
  academicYear: z.coerce.number().int().min(1).max(8),
  graduationYear: z.coerce.number().int().min(2024).max(2040).optional(),
  cgpa: z.coerce.number().min(0).max(4).optional(),
  degreeProgram: z.string().trim().min(2).max(120).optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
});

export const registerCompanySchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().max(254),
  password: z.string().min(8).max(128),
  phone: phoneSchema.optional(),
  companyName: z.string().trim().min(2).max(160),
  registrationNumber: z.string().trim().min(2).max(100),
  industry: z.string().trim().min(2).max(100),
  companyEmail: z.email().max(254),
  companyPhone: phoneSchema,
  address: z.string().trim().min(2).max(255),
  website: z.url().max(255).optional(),
  description: z.string().trim().max(1500).optional(),
});

export const registerStaffSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().max(254),
  password: z.string().min(8).max(128),
  phone: phoneSchema.optional(),
  role: z.enum([
    'DEPT_COORDINATOR',
    'DEAN',
    'INTERNSHIP_OFFICER',
    'DORM_ADMIN',
    'STUDENT_UNION',
    'FINANCE_OFFICER',
    'UNIV_ADVISOR',
  ]),
  organizationId: z.uuid().optional(),
  departmentId: z.uuid().optional(),
  employeeId: z.string().trim().min(2).max(64),
  title: z.string().trim().min(2).max(120).optional(),
});

export const authController = {
  async me(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const data = await authService.getMe(req.user.id);
    res.status(200).json({ success: true, data });
  },

  async registerStudent(req: Request, res: Response): Promise<void> {
    const data = await authService.registerStudent(req.body);
    res.status(201).json({ success: true, data });
  },

  async registerCompany(req: Request, res: Response): Promise<void> {
    const data = await authService.registerCompany(req.body);
    res.status(201).json({ success: true, data });
  },

  async registerStaff(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const data = await authService.registerStaff(req.body, req.user.id);
    res.status(201).json({ success: true, data });
  },
};
