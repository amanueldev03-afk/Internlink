DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "User"
    GROUP BY lower("email")
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'User.email has case-insensitive duplicates; resolve them before rerunning this migration';
  END IF;
END $$;

CREATE EXTENSION IF NOT EXISTS "citext";

DROP INDEX "User_email_key";

ALTER TABLE "User"
ALTER COLUMN "email" TYPE CITEXT USING "email"::CITEXT;

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
