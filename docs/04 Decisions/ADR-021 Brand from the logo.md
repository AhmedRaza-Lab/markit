# ADR-021 Brand from the logo (Design System v3)

**Date:** 2026-12-13 · **Status:** Accepted (owner: "create a beautiful product that aligns with my logo and make a design system that covers everywhere")

## Context
The owner added a logo pack (`apps/web/public/brand/`). The logo is an indigo **M** (`#3A2FA0`) with a green check
(`#23C55E`) and a rounded geometric wordmark. The app still used the Figma / v2 tokens: primary blue `#2563EB`, Inter
only, Present shown in blue ([[ADR-019 Design System v2]]). Next to the logo the blue looked like a different product.

## Decision
1. **The logo wins over the Figma tokens.** Primary is the logo indigo `#3A2FA0` (white text on it 10:1). Hover `#2E2484`,
   text on soft indigo `#2B2280`, focus ring `#8B82DE` (3.3:1 on white). Neutrals are tinted toward the indigo
   (ink `#15123A`, muted `#55527A`, canvas `#F4F3FB`, line `#E3E1F3`). Gradients and shadows use the indigo.
2. **Present is green again**, because the logo's check means "marked". The logo green `#23C55E` is too light for text or
   marks on white (2.3:1), so Present uses `#16A34A` for dots, bars and lines (3.3:1), `#166534` for text on its soft fill,
   and `#15803D` where white text sits on it (kiosk panel, roster "P" button). The logo green itself is kept for decoration
   on the dark brand panels (sign-in headline, scanner line, ID card stripe). Late, Absent, On leave and Not yet keep their v2 colours.
3. **Lexend** (self-hosted, OFL) is the display face: it matches the wordmark (single-storey a, slanted t). It is used for
   page titles, card titles (h1, h2) and big numbers. Inter stays for body text, tables and forms.
4. **One badge look** (owner's style): a soft tinted pill with a light border, a filled coloured circle with a small white
   icon, and an UPPERCASE semibold label (`components/ds/Flag.tsx`; `StatusBadge` draws every status with it).
5. **The table frame accent** (was light teal, owner request of 2026-12-13) becomes a light lavender from the brand, so it
   no longer competes with the green Present. It is one token set (`accent-*` in `index.css`); putting the teal values back
   restores the old look.
6. Colours for places that can't read CSS (ID card canvas, print windows) live in `src/lib/brand.ts` and match the tokens.

## Consequences
- CLAUDE.md's "primary #2563EB, Inter" line is updated to point at [[07 Design System v3]]. The Figma file still shows the
  old blue; it should be updated to match (not done here).
- Screens look different without code changes in most pages, because they already used tokens.
- Not checked in a browser here (the cloud computer has no browser). The owner should look at every page once, mainly
  the green Present next to the amber Late on the live roster.
