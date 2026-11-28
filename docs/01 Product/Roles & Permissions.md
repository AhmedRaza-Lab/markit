# Roles & Permissions

Labels change with organization type (see [[MVP Scope]]):

| Org type | Manager role is called | Member role is called | Groups |
|----------|-----------------------|-----------------------|--------|
| School | Teacher | Student | Classes / Sections |
| College | Teacher | Student | Departments → Classes |
| Office | Manager | Employee | Departments |
| Other | Manager | Member | Groups |

In code there are only 3 roles: `ADMIN`, `MANAGER`, `MEMBER`. The labels above are display text only.

| Action | Admin | Manager | Member |
|--------|:-----:|:-------:|:------:|
| Org settings | ✅ | ❌ | ❌ |
| Add / import members | ✅ | ❌ | ❌ |
| Start live session | ✅ | ✅ (own groups) | ❌ |
| Mark someone manually | ✅ | ✅ (own groups) | ❌ |
| Scan QR / enter class code | ❌ | ❌ | ✅ |
| View dashboard & reports | ✅ all | ✅ own groups | ✅ own history only |
| Apply for leave | ❌ | ✅ | ✅ |
| Approve leave | ✅ | ✅ (own groups) | ❌ |
