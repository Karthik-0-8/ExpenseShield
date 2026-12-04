import { NavLink } from 'react-router-dom'
import { useUser } from '../context/UserContext'

const EMPLOYEE_LINKS = [
  { to: '/expenses',       label: 'My Expenses'       },
  { to: '/reimbursements', label: 'My Reimbursements' },
]

const ADMIN_LINKS = [
  { to: '/expenses',       label: 'All Expenses'   },
  { to: '/policies',       label: 'Policies'       },
  { to: '/approvals',      label: 'Approvals'      },
  { to: '/reimbursements', label: 'Reimbursements' },
]

export default function Sidebar() {
  const { currentUser, setCurrentUserId, USERS, role } = useUser()
  const links = role === 'admin' ? ADMIN_LINKS : EMPLOYEE_LINKS

  return (
    <div className="w-52 flex-shrink-0 bg-slate-900 flex flex-col">
      <div className="px-5 py-4 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 bg-indigo-600 rounded flex items-center justify-center flex-shrink-0">
            <span className="text-white text-[10px] font-bold">ES</span>
          </div>
          <span className="text-white font-semibold text-sm tracking-tight">ExpenseShield</span>
        </div>
      </div>

      <nav className="flex-1 px-3 py-3 space-y-0.5">
        {links.map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `block px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="px-4 py-4 border-t border-slate-800 space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-slate-500 text-xs">Logged in as</p>
          <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
            role === 'admin'
              ? 'bg-indigo-900 text-indigo-300'
              : 'bg-slate-800 text-slate-400'
          }`}>
            {role === 'admin' ? 'Admin' : 'Employee'}
          </span>
        </div>
        <select
          value={currentUser}
          onChange={e => setCurrentUserId(e.target.value)}
          className="w-full bg-slate-800 text-slate-200 text-xs rounded px-2 py-1.5 border border-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          {USERS.map(u => (
            <option key={u.id} value={u.id}>{u.name} ({u.id})</option>
          ))}
        </select>
      </div>
    </div>
  )
}
