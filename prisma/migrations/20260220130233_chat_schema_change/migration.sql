-- AlterTable
ALTER TABLE "Chat" ADD COLUMN     "isGenerating" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "summary" TEXT;

-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "isSummarized" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "reasoning" TEXT;
