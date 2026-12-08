import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export const UNIVERSITY_STAFF_ROLES = [
  'DEPARTMENT_COORDINATOR',
  'INTERNSHIP_OFFICER',
  'DORMITORY_ADMINISTRATOR',
  'STUDENT_UNION_COORDINATOR',
  'FINANCIAL_OFFICE',
  'UNIVERSITY_ADVISOR',
] as const;

export type UniversityStaffRole = (typeof UNIVERSITY_STAFF_ROLES)[number];

export class RegisterStaffDto {
  @ApiProperty({ example: 'Dawit' })
  @IsString()
  @MinLength(1)
  @Matches(/\S/)
  @MaxLength(100)
  firstName!: string;

  @ApiProperty({ example: 'Mekonnen' })
  @IsString()
  @MinLength(1)
  @Matches(/\S/)
  @MaxLength(100)
  lastName!: string;

  @ApiProperty({ example: 'dawit.mekonnen@university.edu' })
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ example: 'StrongPassword123!', minLength: 12, maxLength: 128 })
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;

  @ApiProperty({ example: '+251911223355' })
  @IsString()
  @MinLength(7)
  @MaxLength(30)
  @Matches(/^[+\d\s().-]+$/, { message: 'phone must be a valid phone number' })
  phone!: string;

  @ApiProperty({ enum: UNIVERSITY_STAFF_ROLES, example: 'DEPARTMENT_COORDINATOR' })
  @IsIn(UNIVERSITY_STAFF_ROLES)
  role!: UniversityStaffRole;

  @ApiProperty({ example: 'EMP-2026-042' })
  @IsString()
  @MinLength(2)
  @Matches(/\S/)
  @MaxLength(64)
  employeeId!: string;

  @ApiProperty({ example: 'org_univ_01' })
  @IsString()
  @MinLength(1)
  @Matches(/\S/)
  @MaxLength(64)
  organizationId!: string;

  @ApiPropertyOptional({
    example: 'dept_cs_01',
    description: 'Required when role is DEPARTMENT_COORDINATOR',
  })
  @ValidateIf(
    (input: RegisterStaffDto) =>
      input.role === 'DEPARTMENT_COORDINATOR' || input.departmentId !== undefined,
  )
  @IsString()
  @MinLength(1)
  @Matches(/\S/, { message: 'departmentId is required for DEPARTMENT_COORDINATOR' })
  @MaxLength(64)
  departmentId?: string;
}

