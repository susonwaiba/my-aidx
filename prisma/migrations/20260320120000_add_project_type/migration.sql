-- CreateEnum
CREATE TYPE "ProjectType" AS ENUM ('DEFAULT', 'DOCKER_CONTAINER_NEXTJS');

-- AlterTable
ALTER TABLE "Project" ADD COLUMN "type" "ProjectType" NOT NULL DEFAULT 'DEFAULT';

-- Preserve behavior for existing projects (container-backed Next.js flow)
UPDATE "Project" SET "type" = 'DOCKER_CONTAINER_NEXTJS';
