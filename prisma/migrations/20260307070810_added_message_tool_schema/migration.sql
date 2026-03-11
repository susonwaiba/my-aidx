/*
  Warnings:

  - You are about to drop the column `rawResponseJson` on the `MessageTool` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "MessageTool" DROP COLUMN "rawResponseJson",
ADD COLUMN     "responseJson" JSONB;
