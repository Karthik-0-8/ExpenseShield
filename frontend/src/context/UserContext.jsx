import { createContext, useContext, useState } from 'react'

const UserContext = createContext(null)

const USERS = [
  { id: 'EMP-001', name: 'Alice (Employee)', role: 'employee' },
  { id: 'EMP-002', name: 'Bob (Employee)',   role: 'employee' },
  { id: 'MGR-001', name: 'Carol (Manager)',  role: 'manager' },
  { id: 'MGR-002', name: 'David (Manager)',  role: 'manager' },
]

export function UserProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(USERS[0].id)
  const user = USERS.find(u => u.id === currentUser)
  return (
    <UserContext.Provider value={{ currentUser, setCurrentUser, USERS, role: user?.role }}>
      {children}
    </UserContext.Provider>
  )
}

export function useUser() {
  return useContext(UserContext)
}
