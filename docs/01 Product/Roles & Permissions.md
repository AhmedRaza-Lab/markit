# Roles & Permissions

Labels change with organization type (see [[MVP Scope]]):

| Org type | Manager role is called | Member role is called | Groups |
|----------|-----------------------|-----------------------|--------|
| School | Teacher | Student | Classes / Sections |
| College | Teacher | Student | Departments → Classes |
| Office | Manager | Employee | Departments |
| Other | Manager | Member | Groups |

In code there are only 3 roles: `ADMIN`, `MANAGER`, `MEMBER`. The labels above are display text only. A **Device** (kiosk) is not a role; it has its own key and can only send scans.

| Action | Admin | Manager | Member | Device (kiosk) |
|--------|:-----:|:-------:|:------:|:--------------:|
| Org settings | ✅ | ❌ | ❌ | ❌ |
| Add / import members | ✅ | ❌ | ❌ | ❌ |
| Start live session | ✅ | ✅ (own groups) | ❌ | ❌ |
| Mark someone manually | ✅ | ✅ (own groups) | ❌ | ❌ |
| **Scan a member's QR** | ✅ any class | ✅ own classes | ❌ | ✅ (kiosk) |
| **Show my QR** (My QR, print card) | ✅ | ✅ | ✅ | ❌ |
| **Reissue a QR card** | ✅ | ❌ | ❌ | ❌ |
| **Manage devices** (add, revoke) | ✅ | ❌ | ❌ | ❌ |
| **Manage schedules** | ✅ | ❌ | ❌ | ❌ |
| **Manage timing policies** | ✅ | ❌ | ❌ | ❌ |
| **View audit log** | ✅ | ❌ | ❌ | ❌ |
| Undo a kiosk check-in (first 10 s) | ❌ | ❌ | ❌ | ✅ (same device) |
| View dashboard & reports | ✅ all | ✅ own groups | ✅ own history only | ❌ |
| Apply for leave | ❌ | ✅ | ✅ | ❌ |
| Approve leave | ✅ | ✅ (own groups) | ❌ | ❌ |

Removed from V1: "Scan QR / enter class code" for members ([[ADR-015 Staff scan student QR]]).

"Own groups" means the classes where the person has an enrollment with the role `MANAGER`.
