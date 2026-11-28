# ADR-013: Bottom tab bar for members on phones

**Date:** 2026-11-28 · **Status:** Accepted (owner)

## Decision
- Members (`MEMBER` role) on screens **narrower than 768 px** get the Figma bottom tab bar instead of the sidebar:
  **Home** (today + my QR) · **Scan** · **History** · **Profile**.
- Leave is reached from Home and Profile. Log out is on Profile.
- Admins and managers keep the sidebar (a drawer on phones). Members on a laptop keep the sidebar too.

## Why
- Students use phones; one thumb reaches the bottom bar. Four items cover what they do every day.
- Owner's words: "students/members on phones should get the bottom tab bar from Figma. Keep it simple: Home/QR, Scan, History, Profile."

## Consequence
- `AppLayout` picks the layout by role and screen width. A new `/profile` page is needed ([[02 Screens]] S20).
