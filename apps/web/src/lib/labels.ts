// Display names for roles. In code the roles are always ADMIN / MANAGER / MEMBER;
// "Student / Teacher / Employee" are only labels that depend on the organization type.
type OrgType = 'SCHOOL' | 'COLLEGE' | 'OFFICE' | 'OTHER'
type Role = 'ADMIN' | 'MANAGER' | 'MEMBER'

export function roleLabels(type: OrgType): Record<Role, { one: string; many: string }> {
  const academic = type === 'SCHOOL' || type === 'COLLEGE'
  return {
    ADMIN: { one: 'Admin', many: 'Admins' },
    MANAGER: academic ? { one: 'Teacher', many: 'Teachers' } : { one: 'Manager', many: 'Managers' },
    MEMBER: academic
      ? { one: 'Student', many: 'Students' }
      : type === 'OFFICE'
        ? { one: 'Employee', many: 'Employees' }
        : { one: 'Member', many: 'Members' },
  }
}
