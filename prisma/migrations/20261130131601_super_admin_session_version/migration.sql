-- Rollback: ALTER TABLE "SuperAdminUser" DROP COLUMN "sessionVersion";
-- AlterTable
ALTER TABLE "SuperAdminUser" ADD COLUMN     "sessionVersion" INTEGER NOT NULL DEFAULT 0;
