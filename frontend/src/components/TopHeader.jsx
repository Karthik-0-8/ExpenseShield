import { useUser } from '../context/UserContext'

export default function TopHeader() {
  const { user, role } = useUser()

  return (
    <header className="flex-shrink-0 bg-white border-b border-gray-100 px-5 h-11 flex items-center justify-between shadow-sm z-10">
      <div className="flex items-center gap-2.5">
        <div className="w-6 h-6 bg-indigo-600 rounded flex items-center justify-center flex-shrink-0">
          <span className="text-white text-[10px] font-bold">ES</span>
        </div>
        <span className="font-semibold text-gray-900 text-sm tracking-tight">ExpenseShield</span>
      </div>
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center">
          <span className="text-gray-600 text-xs font-semibold">{user?.name?.[0] ?? '?'}</span>
        </div>
        <span className="text-xs text-gray-700 font-medium">{user?.name}</span>
        <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${
          role === 'admin'
            ? 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100'
            : 'bg-gray-100 text-gray-500'
        }`}>
          {role === 'admin' ? 'Admin' : 'Employee'}
        </span>
      </div>
    </header>
  )
}
