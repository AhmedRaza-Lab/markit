-- Schema v2, part 1: departments, enrollments, card credentials, organization time zone (ADR-017).
-- Order matters: create the new tables and columns, COPY the old data, and only then drop the old columns.

-- 1. New columns and tables
ALTER TABLE `Organization` ADD COLUMN `timezone` VARCHAR(191) NOT NULL DEFAULT 'Asia/Karachi';

ALTER TABLE `Group` ADD COLUMN `archivedAt` DATETIME(3) NULL,
    ADD COLUMN `code` VARCHAR(191) NULL,
    ADD COLUMN `departmentId` INTEGER NULL,
    ADD COLUMN `parentId` INTEGER NULL,
    ADD COLUMN `room` VARCHAR(191) NULL,
    ADD COLUMN `rules` JSON NULL;

CREATE TABLE `Department` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orgId` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `archivedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Department_orgId_name_key`(`orgId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `Enrollment` (
    `userId` INTEGER NOT NULL,
    `groupId` INTEGER NOT NULL,
    `role` ENUM('MEMBER', 'MANAGER') NOT NULL DEFAULT 'MEMBER',
    `active` BOOLEAN NOT NULL DEFAULT true,
    `validFrom` DATE NULL,
    `validTo` DATE NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Enrollment_groupId_role_active_idx`(`groupId`, `role`, `active`),
    PRIMARY KEY (`userId`, `groupId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Credential rows are filled by prisma/migrate-data.ts (the token needs an HMAC, which SQL cannot do).
CREATE TABLE `Credential` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orgId` INTEGER NOT NULL,
    `userId` INTEGER NOT NULL,
    `type` ENUM('QR_STATIC') NOT NULL DEFAULT 'QR_STATIC',
    `tokenHash` VARCHAR(191) NOT NULL,
    `tokenHint` VARCHAR(191) NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `issuedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `revokedAt` DATETIME(3) NULL,

    UNIQUE INDEX `Credential_tokenHash_key`(`tokenHash`),
    INDEX `Credential_userId_revokedAt_idx`(`userId`, `revokedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 2. Copy the old data
INSERT INTO `Department` (`orgId`, `name`)
    SELECT DISTINCT `orgId`, TRIM(`department`) FROM `Group` WHERE `department` IS NOT NULL AND TRIM(`department`) <> '';

UPDATE `Group` g JOIN `Department` d ON d.`orgId` = g.`orgId` AND d.`name` = TRIM(g.`department`)
    SET g.`departmentId` = d.`id`;

INSERT INTO `Enrollment` (`userId`, `groupId`, `role`)
    SELECT `userId`, `groupId`, IF(`isManager`, 'MANAGER', 'MEMBER') FROM `Membership`;

UPDATE `Group` SET `rules` = JSON_OBJECT('kiosk', CAST('true' AS JSON), 'reasonRequired', CAST('true' AS JSON), 'markAll', CAST('true' AS JSON), 'minPct', 75);

-- 3. Indexes and foreign keys
CREATE INDEX `Group_orgId_departmentId_idx` ON `Group`(`orgId`, `departmentId`);
CREATE UNIQUE INDEX `Group_orgId_name_key` ON `Group`(`orgId`, `name`);

ALTER TABLE `Department` ADD CONSTRAINT `Department_orgId_fkey` FOREIGN KEY (`orgId`) REFERENCES `Organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `Group` ADD CONSTRAINT `Group_departmentId_fkey` FOREIGN KEY (`departmentId`) REFERENCES `Department`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `Group` ADD CONSTRAINT `Group_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `Group`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `Enrollment` ADD CONSTRAINT `Enrollment_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `Enrollment` ADD CONSTRAINT `Enrollment_groupId_fkey` FOREIGN KEY (`groupId`) REFERENCES `Group`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `Credential` ADD CONSTRAINT `Credential_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- 4. Drop what was replaced (old printed QR cards stop working: the flow changed)
ALTER TABLE `Membership` DROP FOREIGN KEY `Membership_userId_fkey`;
ALTER TABLE `Membership` DROP FOREIGN KEY `Membership_groupId_fkey`;
DROP TABLE `Membership`;
DROP INDEX `User_qrToken_key` ON `User`;
ALTER TABLE `User` DROP COLUMN `qrToken`;
ALTER TABLE `Group` DROP COLUMN `department`;
