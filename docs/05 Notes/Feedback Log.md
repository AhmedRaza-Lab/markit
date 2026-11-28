# Feedback Log

Every piece of owner feedback or correction goes here, newest last. Read it with [[Session Handoff]] at the start of a new chat. Each entry: what was said, what it means, what was done.

## 2026-11-22
- "Keep replies concise." → short answers, read the Session Handoff first.
- Login redesign tried and reverted. → Login stays as originally designed in Figma ([[Design Audit]]).

## 2026-11-25
- "Do not ask until you complete what I give" / "do not stop until you complete the full week." → Work through a whole week of the roadmap without asking in between. Only stop for something unsafe or truly blocked.
- **"You don't follow purely what's Figma build. Note that all responses and feedback given are noted in the docs folder."** → The Figma file is the source of truth for every screen: layout, spacing, colours, components, wording. Before building or changing a page, open its Figma frame (`get_design_context` / screenshot) and match it. Do not invent my own layout. Any difference must be written down here with the reason. All owner feedback is logged in this file.
  - Status: Weeks 3–4 pages (live session, scan, kiosk, dashboard, attendance, reports, leave) were built from the roadmap text, **not** checked against Figma. A Figma comparison is in [[Figma Gap List]].
- **"the design needs to be polished way more like fima build that shit is totall different"** (word for word, typos kept) → The web app looks very different from the Figma file. Needs a full polish pass so every page looks like its Figma frame (spacing, type sizes, colours, icons, cards, tables). Plan: compare each built page with its frame, write the differences in [[Figma Gap List]], fix page by page.
  - Owner also asked that this feedback be written down in their own words and to be told where it is stored. Stored here: `docs/05 Notes/Feedback Log.md` (this file, the owner quotes are verbatim, not cleaned up).
- **"you don't have to build anything you just have to notice and document then"** (word for word) → Do NOT build or change code for the Figma differences now. Only notice them and write them down. Done: [[Figma Gap List]] (page-by-page differences, reference images in `figma-refs/`). The few code changes I had started were reverted. Building the polish happens only when the owner says so.
- Where the owner feedback is stored: this file (`docs/05 Notes/Feedback Log.md`); the differences: `docs/05 Notes/Figma Gap List.md`; images: `docs/05 Notes/figma-refs/`.

Related: [[Roadmap]], [[Design Audit]]
