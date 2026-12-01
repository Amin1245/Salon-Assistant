-- Additive only: four nullable columns, no backfill needed.
-- Rollback: ALTER TABLE "ShopDomain" DROP COLUMN "lastCheckedAt", DROP COLUMN "lastError", DROP COLUMN "providerAddedAt", DROP COLUMN "verification";
-- AlterTable
ALTER TABLE "ShopDomain" ADD COLUMN     "lastCheckedAt" TIMESTAMPTZ(3),
ADD COLUMN     "lastError" TEXT,
ADD COLUMN     "providerAddedAt" TIMESTAMPTZ(3),
ADD COLUMN     "verification" JSONB;
