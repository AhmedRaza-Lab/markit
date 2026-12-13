// The logged-in user as the mock layer sees it. A separate small file so AuthContext can set it
// without pulling the sample data and handlers into the real app's download.
type MockUser = { id: number; name: string; code: string | null; email: string | null; role: 'ADMIN' | 'MANAGER' | 'MEMBER' } | null
let me: MockUser = null
export function setMockUser(u: MockUser) {
  me = u
}
export const mockUser = () => me
