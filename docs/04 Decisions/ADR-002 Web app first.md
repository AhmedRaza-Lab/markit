# ADR-002: Web app first (no native app in V1)

**Date:** 2026-11-22 · **Status:** Accepted

## Decision
Build one responsive React web app. Members use it in their phone browser (can be "installed" as a PWA). No React Native / Flutter in V1.

## Why
- One codebase, faster to ship
- Phone browsers can use the camera for QR scanning (`html5-qrcode`); this needs HTTPS
- The mobile screens in Figma (06–09, 18–27) become mobile layouts of the same web app

## Revisit when
A client needs push notifications or offline scanning (V2).
