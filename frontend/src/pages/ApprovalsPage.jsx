import { useState, useEffect, useCallback } from 'react'
import { api } from '../api'
import StatusBadge from '../components/StatusBadge'
import { useUser } from '../context/UserContext'

const fmt  = n  => n  != null ? `₹${Number(n).toLocaleString('en-IN')}` : '—'
const short = id => id ? id.slice(0, 8) + '…' : '—'

export default function ApprovalsPage() {
  const { currentUser, role } = useUser()
  const [tasks, setTasks]       = useState([])
  const [loading, setLoading]   = useState(true)
  const [filter, setFilter]     = useState('PENDING')
  const [modal, setModal]       = useState(null) // { task, action: 'approve' | 'reject' }
  const [text, setText]         = useState('')
  const [toast, setToast]       = useState(null)

  const showMsg = (msg, type = 'success') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api.approvals.list()
      setTasks(Array.isArray(data) ? data : [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const handleDecision = async () => {
    if (!modal) return
    try {
      if (modal.action === 'approve') await api.approvals.approve(modal.task.id, text)
      else                            await api.approvals.reject(modal.task.id, text)
      showMsg(`Task ${modal.action}d`)
      setModal(null)
      setText('')
      load()
    } catch {
      showMsg('Action failed', 'error')
    }
  }

  const filtered = filter === 'ALL' ? tasks : tasks.filter(t => t.status === 'PENDING')
  const pendingCount = tasks.filter(t => t.status === 'PENDING').length

  return (
    <div className="max-w-6xl mx-auto">
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-4 py-2 rounded shadow-lg text-white text-sm ${toast.type === 'error' ? 'bg-red-600' : 'bg-green-600'}`}>
          {toast.msg}
        </div>
      )}

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Approvals</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {pendingCount} pending · {tasks.length} total
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex rounded-md border border-gray-300 overflow-hidden text-sm">
            {['PENDING', 'ALL'].map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 font-medium transition-colors ${filter === f ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
              >
                {f === 'PENDING' ? `Pending (${pendingCount})` : 'All'}
              </button>
            ))}
          </div>
          <button onClick={load} className="text-gray-400 hover:text-gray-600 text-lg px-1">↻</button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-16 text-gray-400">Loading…</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400">No tasks</div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                {['Expense', 'Employee', 'Category', 'Amount', 'Policy', 'Violation', 'Status', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(task => (
                <tr key={task.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-xs text-gray-400">{short(task.expenseId)}</td>
                  <td className="px-4 py-3 font-medium text-gray-900">{task.employeeId}</td>
                  <td className="px-4 py-3 text-gray-600">{task.category}</td>
                  <td className="px-4 py-3 font-medium text-gray-900">{fmt(task.amountInr)}</td>
                  <td className="px-4 py-3"><StatusBadge status={task.policyOutcome} /></td>
                  <td className="px-4 py-3 text-xs text-gray-500 max-w-[180px]">
                    <span className="truncate block" title={task.policyViolationReason}>{task.policyViolationReason || '—'}</span>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={task.status} /></td>
                  <td className="px-4 py-3">
                    {task.status === 'PENDING' ? (
                      role !== 'manager' ? (
                        <span className="text-xs text-gray-400 italic">Only managers can approve</span>
                      ) : task.employeeId === currentUser ? (
                        <span className="text-xs text-amber-600 italic" title="You cannot approve your own expense">Cannot self-approve</span>
                      ) : (
                        <div className="flex gap-2">
                          <button onClick={() => { setModal({ task, action: 'approve' }); setText('') }} className="text-xs bg-green-50 hover:bg-green-100 text-green-700 px-2 py-1 rounded font-medium">Approve</button>
                          <button onClick={() => { setModal({ task, action: 'reject' });  setText('') }} className="text-xs bg-red-50 hover:bg-red-100 text-red-700 px-2 py-1 rounded font-medium">Reject</button>
                        </div>
                      )
                    ) : (
                      <span className="text-xs text-gray-400 italic">{task.reviewerComment || '—'}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <h2 className="text-lg font-semibold text-gray-900 capitalize">{modal.action} Task</h2>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1">
                <div><span className="text-gray-500">Employee:</span> <span className="font-medium">{modal.task.employeeId}</span></div>
                <div><span className="text-gray-500">Category:</span> <span className="font-medium">{modal.task.category}</span></div>
                <div><span className="text-gray-500">Amount:</span>   <span className="font-medium">{fmt(modal.task.amountInr)}</span></div>
                {modal.task.policyViolationReason && (
                  <div><span className="text-gray-500">Violation:</span> <span className="text-orange-700">{modal.task.policyViolationReason}</span></div>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {modal.action === 'approve' ? 'Comment (optional)' : 'Reason (required)'}
                </label>
                <textarea
                  value={text}
                  onChange={e => setText(e.target.value)}
                  rows={3}
                  placeholder={modal.action === 'approve' ? 'e.g. Looks good, approved.' : 'e.g. Missing original receipt'}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={handleDecision}
                  disabled={modal.action === 'reject' && !text.trim()}
                  className={`flex-1 text-white text-sm font-medium py-2 rounded disabled:opacity-40 ${modal.action === 'approve' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'}`}
                >
                  Confirm {modal.action === 'approve' ? 'Approval' : 'Rejection'}
                </button>
                <button onClick={() => setModal(null)} className="flex-1 border border-gray-300 text-gray-700 text-sm font-medium py-2 rounded hover:bg-gray-50">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
