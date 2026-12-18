-- Rename the hashed session lookup column to match the Prisma unique field.
ALTER TABLE "AuthSession" RENAME COLUMN "tokenHash" TO "token";

ALTER INDEX "AuthSession_tokenHash_key" RENAME TO "AuthSession_token_key";
