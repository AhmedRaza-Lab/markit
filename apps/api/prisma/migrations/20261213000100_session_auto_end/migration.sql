-- A forgotten session that ends by itself is written to the audit log (ADR-020).
ALTER TABLE `AuditLog` MODIFY `action` ENUM('CORRECTION', 'KIOSK_UNDO', 'CARD_REISSUE', 'TIMING_CHANGE', 'DEVICE_CHANGE', 'ENROLLMENT_CHANGE', 'SESSION_CANCEL', 'SESSION_AUTO_END') NOT NULL;
