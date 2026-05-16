/*
  Warnings:

  - You are about to drop the column `content` on the `experience` table. All the data in the column will be lost.
  - Added the required column `aptiQuestions` to the `Experience` table without a default value. This is not possible if the table is not empty.
  - Added the required column `codingQuestions` to the `Experience` table without a default value. This is not possible if the table is not empty.
  - Added the required column `companyName` to the `Experience` table without a default value. This is not possible if the table is not empty.
  - Added the required column `description` to the `Experience` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE `experience` DROP COLUMN `content`,
    ADD COLUMN `aptiQuestions` INTEGER NOT NULL,
    ADD COLUMN `codingQuestions` INTEGER NOT NULL,
    ADD COLUMN `companyName` VARCHAR(191) NOT NULL,
    ADD COLUMN `description` TEXT NOT NULL,
    MODIFY `status` ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'APPROVED';
