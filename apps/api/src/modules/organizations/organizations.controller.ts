import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions, Roles } from '../../common/decorators/permissions.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { OrganizationGuard } from '../../common/guards/organization.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { getClientIp, getUserAgent } from '../../common/utils/request-context.util';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { RegisterCompanyDto } from './dto/register-company.dto';
import { RegisterStaffDto } from './dto/register-staff.dto';
import { ReviewVerificationDto } from './dto/review-verification.dto';
import { OrganizationsService } from './organizations.service';

@ApiTags('Organizations')
@Controller('api/v1/organizations')
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: true,
  }),
)
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Public()
  @Post('companies/register')
  registerCompany(@Body() input: RegisterCompanyDto, @Req() request: Request) {
    return this.organizations.registerCompany(input, getClientIp(request), getUserAgent(request));
  }

  @Public()
  @Post('staff/register')
  registerStaff(@Body() input: RegisterStaffDto, @Req() request: Request) {
    return this.organizations.registerStaff(input, getClientIp(request), getUserAgent(request));
  }

  @ApiBearerAuth('bearer')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Roles('SYSTEM_ADMIN')
  @Permissions('MANAGE_ORGANIZATIONS')
  @Get('verifications/pending')
  listPendingVerifications() {
    return this.organizations.listPendingVerifications();
  }

  @ApiBearerAuth('bearer')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Roles('SYSTEM_ADMIN')
  @Permissions('MANAGE_ORGANIZATIONS')
  @Patch('verifications/:id/review')
  reviewVerification(
    @Param('id') id: string,
    @Body() input: ReviewVerificationDto,
    @CurrentUser() admin: AuthenticatedUser,
    @Req() request: Request,
  ) {
    return this.organizations.reviewVerification(
      id,
      input,
      admin,
      getClientIp(request),
      getUserAgent(request),
    );
  }

  @ApiBearerAuth('bearer')
  @UseGuards(JwtAuthGuard, OrganizationGuard, PermissionsGuard)
  @Permissions('MANAGE_INTERNSHIPS')
  @Get(':organizationId')
  getOrganizationOverview(@Param('organizationId') organizationId: string) {
    return this.organizations.getOrganizationOverview(organizationId);
  }
}
