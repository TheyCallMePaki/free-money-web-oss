ALTER TABLE "User"
  ADD COLUMN "bio" TEXT,
  ADD COLUMN "email" TEXT,
  ADD COLUMN "birthDate" TIMESTAMP(3),
  ADD COLUMN "city" TEXT,
  ADD COLUMN "country" TEXT,
  ADD COLUMN "contactPhone" TEXT,
  ADD COLUMN "profileCompletedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

