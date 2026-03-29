-- AlterEnum
ALTER TYPE "ProjectType" ADD VALUE 'LOCAL';

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "projectPath" TEXT;
