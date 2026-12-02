import { useState, useEffect, useCallback } from 'react'
import { api } from '../api'
import StatusBadge from '../components/StatusBadge'

const fmt  = n  => n  != null ? `₹${Number(n).toLocaleString('en-IN')}` : '—'
const short = id => id ? id.slice(0, 8) + '…' : '—'

export default function ReimbursementsPage() {
  const [items, setItems]     = useState([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api.reimbursements.list()
      setItems(Array.isArray(data) ? data : [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reimbursements</h1>
          <p className="text-sm text-gray-500 mt-0.5">{items.length} record{items.length !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={load} className="text-gray-400 hover:text-gray-600 text-lg px-1">↻</button>
      </div>

      {loading ? (
        <div className="text-center py-16 text-gray-400">Loading…</div>
      ) : items.length === 0 ? (
        <div className="text-center py-16 text-gray-400">No reimbursements yet</div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                {['Expense ID', 'Employee', 'Amount', 'Status', 'Payment Ref', 'Processed At'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {items.map(r => (
                <tr key={r.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-xs text-gray-400">{short(r.expenseId)}</td>
                  <td className="px-4 py-3 font-medium text-gray-900">{r.employeeId}</td>
                  <td className="px-4 py-3 font-medium text-gray-900">{fmt(r.amountInr)}</td>
                  <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-500">{r.paymentReference || '—'}</td>
                  <td className="px-4 py-3 text-xs text-gray-400">
                    {r.processedAt ? new Date(r.processedAt).toLocaleString('en-IN') : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
