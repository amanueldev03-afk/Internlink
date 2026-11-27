CREATE EXTENSION IF NOT EXISTS "citext";

DROP INDEX "User_email_key";

ALTER TABLE "User"
ALTER COLUMN "email" TYPE CITEXT USING "email"::CITEXT;

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
