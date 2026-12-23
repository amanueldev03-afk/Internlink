import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export const PHONE_PATTERN = /^(?=.*\d)[+\d\s().-]+$/;

export function IsFormattedPhone(fieldName = 'phone') {
  return applyDecorators(
    Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)),
    IsString(),
    MinLength(7),
    MaxLength(30),
    Matches(PHONE_PATTERN, {
      message: `${fieldName} must contain at least one digit and only valid phone characters`,
    }),
  );
}

