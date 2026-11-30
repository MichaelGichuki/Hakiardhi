/*
  Warnings:

  - A unique constraint covering the columns `[requestId]` on the table `RequestLogs` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `requestId` to the `RequestLogs` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "RequestLogs" ADD COLUMN     "requestId" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "RequestLogs_requestId_key" ON "RequestLogs"("requestId");
