import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';

export class ReviewVerificationDto {
  @ApiProperty({ enum: ['APPROVED', 'REJECTED'], example: 'APPROVED' })
  @IsIn(['APPROVED', 'REJECTED'])
  decision!: 'APPROVED' | 'REJECTED';

  @ApiPropertyOptional({
    example: 'Missing valid business license document',
    description: 'Required when decision is REJECTED',
  })
  @ValidateIf((input: ReviewVerificationDto) => input.decision === 'REJECTED')
  @IsString()
  @MinLength(1)
  @Matches(/\S/, { message: 'rejectionReason must not be blank when rejecting a verification' })
  @MaxLength(1000)
  rejectionReason?: string;

  @ApiPropertyOptional({ example: 'Verified trade registration certificate' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
