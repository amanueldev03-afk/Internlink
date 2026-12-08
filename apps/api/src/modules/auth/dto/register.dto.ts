import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Gender } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'Abebe' })
  @IsString()
  @MinLength(1)
  @Matches(/\S/)
  @MaxLength(100)
  firstName!: string;

  @ApiProperty({ example: 'Kebede' })
  @IsString()
  @MinLength(1)
  @Matches(/\S/)
  @MaxLength(100)
  lastName!: string;

  @ApiProperty({ example: 'abebe.kebede@student.edu' })
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ example: 'StrongPassword123!', minLength: 12, maxLength: 128 })
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;

  @ApiProperty({ example: '+251911223344' })
  @IsString()
  @MinLength(7)
  @MaxLength(30)
  @Matches(/^[+\d\s().-]+$/, { message: 'phone must be a valid phone number' })
  phone!: string;

  @ApiProperty({ example: 'UGR/1234/15' })
  @IsString()
  @MinLength(2)
  @Matches(/\S/)
  @MaxLength(64)
  studentIdNumber!: string;

  @ApiProperty({ enum: Gender, example: Gender.MALE })
  @IsEnum(Gender)
  gender!: Gender;

  @ApiProperty({ example: 4, minimum: 1, maximum: 8 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(8)
  academicYear!: number;

  @ApiPropertyOptional({ example: 'dept_cs_01' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @Matches(/\S/)
  @MaxLength(64)
  departmentId?: string;
}
