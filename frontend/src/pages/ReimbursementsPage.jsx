import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import StatusBadge from '../components/StatusBadge'
import StatCard from '../components/StatCard'
import { useUser } from '../context/UserContext'

const fmt   = n  => n  != null ? `₹${Number(n).toLocaleString('en-IN')}` : '—'
const short = id => id ? id.slice(0, 8) + '…' : '—'

export default function ReimbursementsPage() {
  const { currentUser, role } = useUser()
  const isEmployee = role === 'employee'
  const navigate = useNavigate()

  const [items, setItems]     = useState([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try { const data = await api.reimbursements.list(); setItems(Array.isArray(data) ? data : []) }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const visible   = isEmployee ? items.filter(r => r.employeeId === currentUser) : items
  const completed = visible.filter(r => r.status === 'COMPLETED')
  const totalAmt  = completed.reduce((s, r) => s + (Number(r.amountInr) || 0), 0)

  return (
    <div>
      {/* Page banner */}
      <div className="bg-white border-b border-gray-100 px-6 py-5">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-gray-900">{isEmployee ? 'My Reimbursements' : 'Reimbursements'}</h1>
            <p className="text-sm text-gray-400 mt-0.5">
              {isEmployee ? 'Track your processed payments' : 'All processed reimbursement payments'}
            </p>
          </div>
          <button onClick={load} className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-md transition-colors">↻</button>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-5xl mx-auto px-6 py-5 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <StatCard label="Total Records"    value={visible.length}   accent="gray"   />
          <StatCard label="Completed"        value={completed.length} accent="green"  />
          <StatCard label="Total Reimbursed" value={totalAmt ? fmt(totalAmt) : '—'}
            accent="indigo"
            sub={completed.length > 0 ? `across ${completed.length} claim${completed.length !== 1 ? 's' : ''}` : undefined} />
        </div>

        {loading ? (
          <div className="text-center py-16 text-gray-400 text-sm">Loading…</div>
        ) : visible.length === 0 ? (
          <div className="bg-white border border-gray-100 rounded-lg text-center py-16 text-gray-400 text-sm">
            {isEmployee ? 'No reimbursements yet. Submit and get expenses approved first.' : 'No reimbursements yet.'}
          </div>
        ) : (
          <div className="bg-white border border-gray-100 rounded-lg overflow-hidden">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  {['Expense', 'Employee', 'Amount', 'Status', 'Payment Ref', 'Processed At', ''].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider bg-gray-50/50">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {visible.map(r => (
                  <tr key={r.id} className="hover:bg-gray-50/60 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-gray-300">{short(r.expenseId)}</td>
                    <td className="px-4 py-3 font-medium text-gray-800">{r.employeeId}</td>
                    <td className="px-4 py-3 font-semibold text-gray-900 tabular-nums">{fmt(r.amountInr)}</td>
                    <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-500">{r.paymentReference || '—'}</td>
                    <td className="px-4 py-3 text-xs text-gray-400">
                      {r.processedAt ? new Date(r.processedAt).toLocaleString('en-IN') : '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => navigate(`/claim/${r.expenseId}`)}
                        className="text-xs text-indigo-600 hover:bg-indigo-50 px-2.5 py-1 rounded font-medium transition-colors">
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
