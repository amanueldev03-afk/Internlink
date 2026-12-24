// Express request handlers and Zod schemas for student profile endpoints.
import type { Request, Response } from 'express';
import { z } from 'zod';
import { ApiError } from '../../shared/errors/ApiError.js';
import { studentsService } from './students.service.js';

const studentProjectSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(1500).optional(),
  url: z.url().max(255).optional(),
  technologies: z.array(z.string().trim().min(1).max(60)).max(25).optional(),
});

export const updateStudentProfileSchema = z
  .object({
    departmentId: z.uuid().optional(),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
    academicYear: z.coerce.number().int().min(1).max(8).optional(),
    graduationYear: z.coerce.number().int().min(2024).max(2040).optional(),
    cgpa: z.coerce.number().min(0).max(4).optional(),
    degreeProgram: z.string().trim().min(2).max(120).optional(),
    skills: z.array(z.string().trim().min(1).max(60)).max(50).optional(),
    softSkills: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
    projects: z.array(studentProjectSchema).max(20).optional(),
    interests: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
    careerGoals: z.string().trim().max(2000).optional(),
    bio: z.string().trim().max(2000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one profile field must be provided for update',
  });

export const studentsController = {
  async getProfile(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const data = await studentsService.getProfile(req.user.id);
    res.status(200).json({ success: true, data });
  },

  async updateProfile(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const data = await studentsService.updateProfile(req.user.id, req.body);
    res.status(200).json({ success: true, data });
  },
};
