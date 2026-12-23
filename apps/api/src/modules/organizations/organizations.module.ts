import { Module } from '@nestjs/common';
import { OrganizationGuard } from '../../common/guards/organization.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { PrismaModule } from '../../database/prisma.module';
import { UsersModule } from '../users/users.module';
import { OrganizationsController } from './organizations.controller';
import { OrganizationsService } from './organizations.service';

@Module({
  imports: [PrismaModule, UsersModule],
  controllers: [OrganizationsController],
  providers: [OrganizationsService, PermissionsGuard, OrganizationGuard],
  exports: [OrganizationsService],
})
export class OrganizationsModule {}

