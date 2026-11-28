# Git Workflow

How MarkIt uses git. Set up 2026-11-28. Local only: **no remote** (no GitHub yet, [[ADR-004 Local only for now]]).

## Rules (owner's words, see [[Feedback Log]] 2026-11-28)
- `main` = the stable copy. Nothing goes to `main` until a piece of work is finished and the owner says so.
- **Every feature or design step gets its own branch**, cut from `main` (or from the branch it builds on).
- **No commits until the owner says**: work stays uncommitted on its branch until it is done ("dont commit will make new branch untill it's done").
- Never commit `.env` or `node_modules` (both are in `.gitignore`).
- Commit identity is set for this repo only: `git config user.name` / `user.email`.

## Branch names
| Prefix | For | Example |
|---|---|---|
| `design/` | design spec or UI polish (frontend look only) | `design/ui-polish` |
| `feature/` | a new feature | `feature/kiosk-undo` |
| `backend/` | API / database work | `backend/v1-api-gaps` |
| `fix/` | a bug fix | `fix/class-code-letter-l` |

## Branches now (2026-11-28)
| Branch | From | Holds | Committed? |
|---|---|---|---|
| `main` | — | first commit `6e50b5a` "Initial commit: MarkIt V1 (Weeks 1-4 built)" | yes |
| `design/v1-spec` | `main` | (created for the design spec; the spec work moved on to `design/ui-polish`) | no new commits |
| `design/ui-polish` | `design/v1-spec` | design spec (`docs/06 Design/`), ADR-011–014, polish steps P1–P12 in `apps/web` | **no, uncommitted** (owner's rule) |

Note: uncommitted changes are not "on" a branch in git; they live in the working folder. Switching branches carries them along. So **don't switch branches** until `design/ui-polish` is committed.

## Next branches (planned)
- `backend/v1-api-gaps`: the API items D1–D19 from [[04 Data Model]] (bulk roster save, kiosk undo + AuditLog, remove `L` from class codes, dashboard week/by-class, member %, …).

## Everyday commands (PowerShell)
```powershell
git status                      # what changed
git switch main                 # go to main
git switch -c feature/<name>    # new branch from where you are
git add -A                      # stage everything (check .env is not listed!)
git commit -m "P5 member screens"
git switch main
git merge design/ui-polish      # only when the owner says the work is done
git branch -v                   # list branches
```

## Before merging `design/ui-polish` into `main`
- Remove the temporary `/ui-kit` page (`apps/web/src/pages/UiKit.tsx` and its route in `App.tsx`).
- `npx tsc -b` in `apps/web` passes.
- Hand tests in [[Pending Tests]] are done or noted.

Related: [[Roadmap]], [[Session Handoff]]
