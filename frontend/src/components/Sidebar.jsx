import { NavLink } from 'react-router-dom'
import { useUser } from '../context/UserContext'

const links = [
  { to: '/expenses',       label: 'Expenses',       icon: '💳' },
  { to: '/policies',       label: 'Policies',       icon: '📋' },
  { to: '/approvals',      label: 'Approvals',      icon: '✅' },
  { to: '/reimbursements', label: 'Reimbursements', icon: '💰' },
]

export default function Sidebar() {
  const { currentUser, setCurrentUser, USERS } = useUser()
  const user = USERS.find(u => u.id === currentUser)

  return (
    <div className="w-56 flex-shrink-0 bg-slate-900 flex flex-col">
      <div className="p-5 border-b border-slate-700">
        <h1 className="text-white font-bold text-lg tracking-tight">ExpenseShield</h1>
        <p className="text-slate-400 text-xs mt-0.5">BITS Pilani · Assignment 2</p>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {links.map(({ to, label, icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`
            }
          >
            <span className="text-base">{icon}</span>
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="p-4 border-t border-slate-700 space-y-2">
        <p className="text-slate-500 text-xs">Logged in as</p>
        <select
          value={currentUser}
          onChange={e => setCurrentUser(e.target.value)}
          className="w-full bg-slate-800 text-slate-200 text-xs rounded px-2 py-1.5 border border-slate-600 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          {USERS.map(u => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </select>
        <p className="text-slate-600 text-xs">{user?.id}</p>
      </div>
    </div>
  )
}
