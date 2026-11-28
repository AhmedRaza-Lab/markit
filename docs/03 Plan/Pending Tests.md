# Pending Tests (by hand)

Things that were built but not tried by a human yet. Tick them when done. Last updated 2026-11-25.

- [ ] **Camera scan, laptop**: teacher starts a session at `/check-in`, student (`BSCS-21-001`) opens `/check-in` on `http://localhost:5173`, allows the camera and scans the QR on the teacher's screen → "marked present"
- [ ] **Camera scan, phone**: `npm run dev:phone` in `apps/web`, open `https://<laptop-ip>:5173` on the phone (same Wi-Fi), accept the certificate warning, scan → see [[ADR-008 HTTPS for phone camera]]
- [ ] Excel file picker in Members → Bulk upload (choose a real `.xlsx`)
- [ ] QR card: Print and Download PNG (Members → QR)
- [ ] Sidebar layout on a phone (menu opens/closes)
- [ ] Excel export: open the downloaded `.xlsx` in Excel (colours, frozen name column)
- [ ] Kiosk with a real barcode/QR scanner (it types the ID and presses Enter)

Related: [[Session Handoff]], [[Roadmap]]
