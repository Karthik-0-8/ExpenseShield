import { NavLink } from 'react-router-dom'

const links = [
  { to: '/expenses',       label: 'Expenses',       icon: '💳' },
  { to: '/policies',       label: 'Policies',       icon: '📋' },
  { to: '/approvals',      label: 'Approvals',      icon: '✅' },
  { to: '/reimbursements', label: 'Reimbursements', icon: '💰' },
]

export default function Sidebar() {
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
      <div className="p-4 border-t border-slate-700">
        <p className="text-slate-500 text-xs">4 microservices · gRPC · RabbitMQ</p>
      </div>
    </div>
  )
}
