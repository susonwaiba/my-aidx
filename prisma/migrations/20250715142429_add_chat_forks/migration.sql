-- AlterTable
ALTER TABLE "Chat" ADD COLUMN     "forkMessageId" TEXT,
ADD COLUMN     "parentChatId" TEXT;

-- AddForeignKey
ALTER TABLE "Chat" ADD CONSTRAINT "Chat_parentChatId_fkey" FOREIGN KEY ("parentChatId") REFERENCES "Chat"("id") ON DELETE SET NULL ON UPDATE CASCADE;
