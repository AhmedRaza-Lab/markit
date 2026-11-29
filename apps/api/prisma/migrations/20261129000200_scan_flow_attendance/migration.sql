-- Schema v2, part 2: timing policies, weekly schedule, session and attendance fields, scans, devices, audit log (ADR-017).
-- New columns start as optional, the old data is copied into them, then they become required and old columns are dropped.

-- 1. New tables
CREATE TABLE `Correction` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `attendanceId` INTEGER NOT NULL,
    `byId` INTEGER NOT NULL,
    `fromStatus` ENUM('PRESENT', 'LATE', 'ABSENT', 'LEAVE') NULL,
    `toStatus` ENUM('PRESENT', 'LATE', 'ABSENT', 'LEAVE') NOT NULL,
    `fromTime` DATETIME(3) NULL,
    `toTime` DATETIME(3) NULL,
    `reason` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `TimingPolicy` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orgId` INTEGER NOT NULL,
    `scopeType` ENUM('ORG', 'DEPARTMENT', 'GROUP', 'SCHEDULE', 'SESSION', 'PERSON') NOT NULL,
    `scopeId` INTEGER NOT NULL,
    `groupId` INTEGER NOT NULL DEFAULT 0,
    `startTime` VARCHAR(191) NULL,
    `endTime` VARCHAR(191) NULL,
    `opensBeforeMin` INTEGER NULL,
    `graceMin` INTEGER NULL,
    `lateCutoffMin` INTEGER NULL,
    `afterCutoff` ENUM('LATE', 'ABSENT') NULL,
    `closesAfterEndMin` INTEGER NULL,
    `workingDays` VARCHAR(191) NULL,
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `TimingPolicy_orgId_idx`(`orgId`),
    UNIQUE INDEX `TimingPolicy_scopeType_scopeId_groupId_key`(`scopeType`, `scopeId`, `groupId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ScheduleSlot` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orgId` INTEGER NOT NULL,
    `groupId` INTEGER NOT NULL,
    `weekday` INTEGER NOT NULL,
    `startTime` VARCHAR(191) NOT NULL,
    `endTime` VARCHAR(191) NOT NULL,
    `room` VARCHAR(191) NULL,
    `validFrom` DATE NULL,
    `validTo` DATE NULL,

    INDEX `ScheduleSlot_orgId_weekday_idx`(`orgId`, `weekday`),
    INDEX `ScheduleSlot_groupId_idx`(`groupId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `Device` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orgId` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `kind` ENUM('KIOSK', 'FIXED_SCANNER', 'STAFF_PHONE') NOT NULL,
    `place` VARCHAR(191) NULL,
    `boundGroupId` INTEGER NULL,
    `keyHash` VARCHAR(191) NOT NULL,
    `lastSeenAt` DATETIME(3) NULL,
    `revokedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Device_keyHash_key`(`keyHash`),
    INDEX `Device_orgId_idx`(`orgId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ScanEvent` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orgId` INTEGER NOT NULL,
    `sessionId` INTEGER NULL,
    `userId` INTEGER NULL,
    `credentialId` INTEGER NULL,
    `deviceId` INTEGER NULL,
    `scannedById` INTEGER NULL,
    `scannedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `result` ENUM('ACCEPTED', 'DUPLICATE', 'WRONG_CLASS', 'NO_SESSION', 'TOO_EARLY', 'CLOSED', 'UNKNOWN', 'REVOKED', 'INACTIVE') NOT NULL,
    `lateByMin` INTEGER NULL,
    `clientEventId` VARCHAR(191) NOT NULL,
    `response` JSON NULL,
    `undoToken` VARCHAR(191) NULL,
    `undoneAt` DATETIME(3) NULL,

    INDEX `ScanEvent_orgId_scannedAt_idx`(`orgId`, `scannedAt`),
    INDEX `ScanEvent_sessionId_userId_idx`(`sessionId`, `userId`),
    INDEX `ScanEvent_userId_scannedAt_idx`(`userId`, `scannedAt`),
    UNIQUE INDEX `ScanEvent_orgId_clientEventId_key`(`orgId`, `clientEventId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `AuditLog` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orgId` INTEGER NOT NULL,
    `actorType` ENUM('USER', 'DEVICE', 'SYSTEM') NOT NULL,
    `actorId` INTEGER NULL,
    `actorName` VARCHAR(191) NOT NULL,
    `action` ENUM('CORRECTION', 'KIOSK_UNDO', 'CARD_REISSUE', 'TIMING_CHANGE', 'DEVICE_CHANGE', 'ENROLLMENT_CHANGE', 'SESSION_CANCEL') NOT NULL,
    `target` VARCHAR(191) NOT NULL,
    `before` TEXT NULL,
    `after` TEXT NULL,
    `reason` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AuditLog_orgId_createdAt_idx`(`orgId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 2. New columns (optional for now)
ALTER TABLE `Session` DROP FOREIGN KEY `Session_startedById_fkey`;
ALTER TABLE `Session` ADD COLUMN `cancelReason` VARCHAR(191) NULL,
    ADD COLUMN `date` DATE NULL,
    ADD COLUMN `endedAt` DATETIME(3) NULL,
    ADD COLUMN `orgId` INTEGER NULL,
    ADD COLUMN `scheduleSlotId` INTEGER NULL,
    MODIFY `startedById` INTEGER NULL,
    MODIFY `status` ENUM('SCHEDULED', 'LIVE', 'ENDED', 'CANCELLED') NOT NULL DEFAULT 'SCHEDULED';

ALTER TABLE `Attendance` ADD COLUMN `lateByMin` INTEGER NULL,
    ADD COLUMN `leaveId` INTEGER NULL,
    ADD COLUMN `markedByDeviceId` INTEGER NULL,
    ADD COLUMN `markedById` INTEGER NULL,
    ADD COLUMN `scanEventId` INTEGER NULL,
    ADD COLUMN `source` ENUM('QR_SCAN', 'KIOSK', 'MANUAL', 'AUTO_ABSENT', 'LEAVE') NULL,
    ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

ALTER TABLE `LeaveRequest` ADD COLUMN `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD COLUMN `reviewNote` VARCHAR(191) NULL,
    ADD COLUMN `reviewedAt` DATETIME(3) NULL;

-- 3. Copy the old data
-- Organization default timing from the old columns
INSERT INTO `TimingPolicy` (`orgId`, `scopeType`, `scopeId`, `startTime`, `endTime`, `opensBeforeMin`, `graceMin`, `lateCutoffMin`, `afterCutoff`, `closesAfterEndMin`, `workingDays`)
    SELECT `id`, 'ORG', `id`, `dayStart`, IF(`dayStart` < '17:00', '17:00', '23:59'), 15, `lateAfterMinutes`, GREATEST(30, `lateAfterMinutes`), 'LATE', 0, `workingDays` FROM `Organization`;

-- People with a custom timing (ADR-006)
INSERT INTO `TimingPolicy` (`orgId`, `scopeType`, `scopeId`, `startTime`, `graceMin`, `workingDays`)
    SELECT `orgId`, 'PERSON', `id`, `dayStart`, `lateAfterMinutes`, `workingDays` FROM `User`
    WHERE `dayStart` IS NOT NULL OR `lateAfterMinutes` IS NOT NULL OR `workingDays` IS NOT NULL;

-- Sessions: organization, local date (every organization is Asia/Karachi = UTC+5 at this point) and an end time
UPDATE `Session` s JOIN `Group` g ON g.`id` = s.`groupId`
    SET s.`orgId` = g.`orgId`, s.`date` = DATE(DATE_ADD(s.`startsAt`, INTERVAL 5 HOUR)),
        s.`endedAt` = IF(s.`status` = 'ENDED', s.`endsAt`, NULL),
        s.`endsAt` = COALESCE(s.`endsAt`, DATE_ADD(s.`startsAt`, INTERVAL 1 HOUR));

UPDATE `Attendance` SET `source` = CASE `method` WHEN 'QR' THEN 'QR_SCAN' WHEN 'MANUAL' THEN 'MANUAL' ELSE 'KIOSK' END;

-- 4. Make the copied columns required and drop the old ones
ALTER TABLE `Session` DROP COLUMN `classCode`,
    MODIFY `date` DATE NOT NULL,
    MODIFY `orgId` INTEGER NOT NULL,
    MODIFY `endsAt` DATETIME(3) NOT NULL;
ALTER TABLE `Attendance` DROP COLUMN `method`,
    MODIFY `source` ENUM('QR_SCAN', 'KIOSK', 'MANUAL', 'AUTO_ABSENT', 'LEAVE') NOT NULL;
ALTER TABLE `User` DROP COLUMN `dayStart`,
    DROP COLUMN `lateAfterMinutes`,
    DROP COLUMN `workingDays`;

-- 5. Indexes and foreign keys
CREATE INDEX `Session_orgId_status_startsAt_idx` ON `Session`(`orgId`, `status`, `startsAt`);
CREATE INDEX `Session_orgId_date_idx` ON `Session`(`orgId`, `date`);
CREATE INDEX `Session_groupId_startsAt_idx` ON `Session`(`groupId`, `startsAt`);
CREATE UNIQUE INDEX `Session_groupId_scheduleSlotId_date_key` ON `Session`(`groupId`, `scheduleSlotId`, `date`);
CREATE INDEX `Attendance_userId_sessionId_idx` ON `Attendance`(`userId`, `sessionId`);
ALTER TABLE `Session` ADD CONSTRAINT `Session_scheduleSlotId_fkey` FOREIGN KEY (`scheduleSlotId`) REFERENCES `ScheduleSlot`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `Session` ADD CONSTRAINT `Session_startedById_fkey` FOREIGN KEY (`startedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `Correction` ADD CONSTRAINT `Correction_attendanceId_fkey` FOREIGN KEY (`attendanceId`) REFERENCES `Attendance`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `ScheduleSlot` ADD CONSTRAINT `ScheduleSlot_groupId_fkey` FOREIGN KEY (`groupId`) REFERENCES `Group`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `ScanEvent` ADD CONSTRAINT `ScanEvent_sessionId_fkey` FOREIGN KEY (`sessionId`) REFERENCES `Session`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
