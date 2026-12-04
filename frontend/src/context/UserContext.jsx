import { createContext, useContext, useState } from 'react'

const UserContext = createContext(null)

export const USERS = [
  { id: 'EMP-001', name: 'Alice',  role: 'employee' },
  { id: 'EMP-002', name: 'Bob',    role: 'employee' },
  { id: 'ADM-001', name: 'Carol',  role: 'admin' },
  { id: 'ADM-002', name: 'David',  role: 'admin' },
]

export function UserProvider({ children }) {
  const [currentUserId, setCurrentUserId] = useState(USERS[0].id)
  const user = USERS.find(u => u.id === currentUserId) ?? USERS[0]
  return (
    <UserContext.Provider value={{ currentUser: user.id, user, setCurrentUserId, USERS, role: user.role }}>
      {children}
    </UserContext.Provider>
  )
}

export function useUser() {
  return useContext(UserContext)
}
