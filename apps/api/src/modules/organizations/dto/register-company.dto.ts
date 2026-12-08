import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterCompanyDto {
  @ApiProperty({ example: 'Sara' })
  @IsString()
  @MinLength(1)
  @Matches(/\S/)
  @MaxLength(100)
  firstName!: string;

  @ApiProperty({ example: 'Tesfaye' })
  @IsString()
  @MinLength(1)
  @Matches(/\S/)
  @MaxLength(100)
  lastName!: string;

  @ApiProperty({ example: 'hr@acme.io' })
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

  @ApiProperty({ example: 'Acme Software PLC' })
  @IsString()
  @MinLength(2)
  @Matches(/\S/)
  @MaxLength(150)
  companyName!: string;

  @ApiProperty({ example: 'contact@acme.io' })
  @IsEmail()
  @MaxLength(254)
  companyEmail!: string;

  @ApiProperty({ example: '+251115551234' })
  @IsString()
  @MinLength(7)
  @MaxLength(30)
  @Matches(/^[+\d\s().-]+$/, { message: 'companyPhone must be a valid phone number' })
  companyPhone!: string;

  @ApiProperty({ example: 'TIN-0098765432' })
  @IsString()
  @MinLength(2)
  @Matches(/\S/)
  @MaxLength(100)
  registrationNumber!: string;

  @ApiProperty({ example: 'Software Engineering' })
  @IsString()
  @MinLength(2)
  @Matches(/\S/)
  @MaxLength(100)
  industry!: string;

  @ApiProperty({ example: 'Bole Sub-City, Addis Ababa' })
  @IsString()
  @MinLength(2)
  @Matches(/\S/)
  @MaxLength(255)
  address!: string;

  @ApiPropertyOptional({ example: 'https://acme.io' })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(255)
  website?: string;

  @ApiPropertyOptional({ example: 'Enterprise software and cloud engineering company' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  companyDescription?: string;
}
