-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE');

-- AlterTable: CompanyProfile (backfill existing rows safely before setting NOT NULL)
ALTER TABLE "CompanyProfile"
ADD COLUMN "address" TEXT,
ADD COLUMN "companyEmail" TEXT,
ADD COLUMN "companyPhone" TEXT,
ADD COLUMN "registrationNumber" TEXT;

UPDATE "CompanyProfile" cp
SET
  "address" = COALESCE(cp."address", ''),
  "companyEmail" = COALESCE(cp."companyEmail", (SELECT u."email"::text FROM "User" u WHERE u."id" = cp."userId"), ''),
  "companyPhone" = COALESCE(cp."companyPhone", ''),
  "registrationNumber" = COALESCE(cp."registrationNumber", 'LEGACY-' || cp."id"),
  "industry" = COALESCE(cp."industry", 'General');

ALTER TABLE "CompanyProfile"
ALTER COLUMN "address" SET NOT NULL,
ALTER COLUMN "companyEmail" SET NOT NULL,
ALTER COLUMN "companyPhone" SET NOT NULL,
ALTER COLUMN "registrationNumber" SET NOT NULL,
ALTER COLUMN "industry" SET NOT NULL;

-- AlterTable: OrganizationMember
ALTER TABLE "OrganizationMember"
ADD COLUMN "departmentId" TEXT,
ADD COLUMN "employeeId" TEXT,
ADD COLUMN "status" "VerificationStatus" NOT NULL DEFAULT 'PENDING';

-- AlterTable: StudentProfile
ALTER TABLE "StudentProfile"
ADD COLUMN "academicYear" INTEGER NOT NULL,
ADD COLUMN "departmentId" TEXT,
ADD COLUMN "gender" "Gender" NOT NULL,
ADD COLUMN "studentIdNumber" TEXT NOT NULL;

-- AlterTable: User (backfill NULL phone values before setting NOT NULL)
UPDATE "User"
SET "phone" = ''
WHERE "phone" IS NULL;

ALTER TABLE "User"
ALTER COLUMN "phone" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "CompanyProfile_registrationNumber_key" ON "CompanyProfile"("registrationNumber");

-- CreateIndex
CREATE INDEX "OrganizationMember_departmentId_idx" ON "OrganizationMember"("departmentId");

-- CreateIndex
CREATE INDEX "OrganizationMember_status_idx" ON "OrganizationMember"("status");

-- CreateIndex
CREATE UNIQUE INDEX "StudentProfile_studentIdNumber_key" ON "StudentProfile"("studentIdNumber");

-- CreateIndex
CREATE INDEX "StudentProfile_departmentId_idx" ON "StudentProfile"("departmentId");

-- AddForeignKey
ALTER TABLE "OrganizationMember" ADD CONSTRAINT "OrganizationMember_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentProfile" ADD CONSTRAINT "StudentProfile_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

