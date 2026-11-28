# ADR-007: Excel import is parsed in the browser

**Date:** 2026-11-25 · **Status:** Accepted

## Decision
- The browser reads the `.xlsx` (`read-excel-file`) and sends the rows as JSON to `POST /api/members/import` with `dryRun: true` (preview) and then `dryRun: false` (save).
- The server validates every row again. Rows with errors are reported by Excel row number and skipped; valid rows are saved.
- If the Password column is empty, the person's ID code is their first password (needs 6+ characters).

## Why
- No file upload / multer / temp files on the server; the same JSON endpoint is easy to test with curl
- 500 members cannot need 500 typed passwords, and V1 has no OTP or email ([[ADR-004 Local only for now]])

## Consequence
- Max 500 rows per import (bcrypt hashing is slow per row)
- A code used as password is weak. A "change my password" screen (or forced change at first login) is a later item
- The page never trusts the file: role words, duplicates, classes and org are all checked on the server
