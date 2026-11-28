# ADR-001: No location / map check

**Date:** 2026-11-22 · **Status:** Accepted

## Decision
Remove GPS location checks, the allowed-radius map, and the "outside campus" screen completely.

## Why
- Keeps the app simple; no location permissions or map APIs
- The rotating QR (changes every 30 sec) already stops most proxy attendance: a student has to see the teacher's screen at that moment

## Consequence
Removed from the Figma design (Settings, onboarding, scan screens). Could come back later only if a client asks for it.
