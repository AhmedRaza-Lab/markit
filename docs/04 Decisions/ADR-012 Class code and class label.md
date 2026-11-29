# ADR-012: Secret class code vs. readable class label

**Date:** 2026-11-28 · **Status:** Superseded in part by [[ADR-015 Staff scan student QR]] (2026-11-29). The secret class code goes; the class label stays

## Decision
- The **class code** members type to check in stays **random, 6 characters**, new for every session.
  - Readable characters only: `A–Z` and `2–9`, **without** `0 O 1 I L`. This is what `modules/sessions` already does.
  - It is shown as two groups of three (`K7M 2QX`). Typing ignores spaces and lower case.
- A short **class label** such as `DS-204` (Figma) is only a name shown on screens. It is **never** accepted as a check-in code.
- V1 has no label field. The screens show the class name (`BSCS 5th – A`). A label field on Group can come later if wanted.

## Why
- A fixed, guessable code like `DS-204` would let someone check in from home. A random code per session cannot be guessed and dies when the session ends.
- Owner's words: "Keep the class code random 6 characters for security. Use readable characters only, avoid confusing ones like 0/O and 1/I. DS-204 can stay as the class label, not the secret code."

## Consequence
- Checked 2026-11-28: `CODE_CHARS` in `apps/api/src/modules/sessions/service.ts` already has no `0 O 1 I`, but it **still has `L`**. Removing it is a one-line backend change ([[04 Data Model]] D19), done in the backend branch, not the design branch.
