import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import StatusBadge from '../components/StatusBadge'
import StatCard from '../components/StatCard'
import { useUser } from '../context/UserContext'

const fmt   = n  => n  != null ? `₹${Number(n).toLocaleString('en-IN')}` : '—'
const short = id => id ? id.slice(0, 8) + '…' : '—'

function Toast({ toast }) {
  if (!toast) return null
  return (
    <div className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 bg-white rounded-lg border shadow-sm text-sm text-gray-800 ${toast.type === 'error' ? 'border-red-200' : 'border-gray-200'}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${toast.type === 'error' ? 'bg-red-500' : 'bg-green-500'}`} />
      {toast.msg}
    </div>
  )
}

export default function ApprovalsPage() {
  const { currentUser, role } = useUser()
  const navigate = useNavigate()

  const [tasks, setTasks]     = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter]   = useState('PENDING')
  const [modal, setModal]     = useState(null)
  const [text, setText]       = useState('')
  const [toast, setToast]     = useState(null)

  const showMsg = (msg, type = 'success') => {
    setToast({ msg, type }); setTimeout(() => setToast(null), 3000)
  }

  const load = useCallback(async () => {
    setLoading(true)
    try { const data = await api.approvals.list(); setTasks(Array.isArray(data) ? data : []) }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const handleDecision = async () => {
    if (!modal) return
    try {
      if (modal.action === 'approve') await api.approvals.approve(modal.task.id, text)
      else                            await api.approvals.reject(modal.task.id, text)
      showMsg(`Task ${modal.action}d`); setModal(null); setText(''); load()
    } catch { showMsg('Action failed', 'error') }
  }

  const pending  = tasks.filter(t => t.status === 'PENDING')
  const approved = tasks.filter(t => t.status === 'APPROVED')
  const rejected = tasks.filter(t => t.status === 'REJECTED')
  const filtered = filter === 'ALL' ? tasks : pending

  return (
    <div>
      <Toast toast={toast} />

      {/* Page banner */}
      <div className="bg-white border-b border-gray-100 px-6 py-5">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-gray-900">Approvals</h1>
            <p className="text-sm text-gray-400 mt-0.5">Review and action pending expense claims</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-md border border-gray-200 overflow-hidden text-xs">
              {['PENDING', 'ALL'].map(f => (
                <button key={f} onClick={() => setFilter(f)}
                  className={`px-3 py-1.5 font-medium transition-colors ${filter === f ? 'bg-indigo-600 text-white' : 'bg-white text-gray-500 hover:bg-gray-50'}`}>
                  {f === 'PENDING' ? `Pending (${pending.length})` : 'All'}
                </button>
              ))}
            </div>
            <button onClick={load} className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-md transition-colors">↻</button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-6 py-5 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <StatCard label="Pending Review" value={pending.length}  accent="amber" />
          <StatCard label="Approved"       value={approved.length} accent="green" />
          <StatCard label="Rejected"       value={rejected.length} accent="red"   />
        </div>

        {loading ? (
          <div className="text-center py-16 text-gray-400 text-sm">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-gray-100 rounded-lg text-center py-16 text-gray-400 text-sm">No tasks to show</div>
        ) : (
          <div className="bg-white border border-gray-100 rounded-lg overflow-hidden">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  {['Expense', 'Employee', 'Category', 'Amount', 'Policy', 'Violation', 'Status', ''].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider bg-gray-50/50">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map(task => (
                  <tr key={task.id} className={`transition-colors ${task.status === 'PENDING' ? 'hover:bg-amber-50/30' : 'hover:bg-gray-50/60'}`}>
                    <td className="px-4 py-3 font-mono text-xs text-gray-300">{short(task.expenseId)}</td>
                    <td className="px-4 py-3 font-medium text-gray-800">{task.employeeId}</td>
                    <td className="px-4 py-3 text-xs text-gray-500 uppercase tracking-wide">{task.category}</td>
                    <td className="px-4 py-3 font-semibold text-gray-900 tabular-nums">{fmt(task.amountInr)}</td>
                    <td className="px-4 py-3"><StatusBadge status={task.policyOutcome} /></td>
                    <td className="px-4 py-3 text-xs text-gray-400 max-w-[160px]">
                      <span className="truncate block" title={task.policyViolationReason}>{task.policyViolationReason || '—'}</span>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={task.status} /></td>
                    <td className="px-4 py-3 text-right">
                      {task.status === 'PENDING' ? (
                        role !== 'admin' ? (
                          <span className="text-xs text-gray-300">Only admins can approve</span>
                        ) : task.employeeId === currentUser ? (
                          <span className="text-xs text-amber-500">Cannot self-approve</span>
                        ) : (
                          <div className="flex gap-1.5 justify-end">
                            <button onClick={() => { setModal({ task, action: 'approve' }); setText('') }}
                              className="text-xs bg-green-50 hover:bg-green-100 text-green-700 px-2.5 py-1 rounded font-medium transition-colors">Approve</button>
                            <button onClick={() => { setModal({ task, action: 'reject' }); setText('') }}
                              className="text-xs text-gray-400 hover:text-red-600 hover:bg-red-50 px-2.5 py-1 rounded font-medium transition-colors">Reject</button>
                          </div>
                        )
                      ) : (
                        <div className="flex items-center gap-2 justify-end">
                          <span className="text-xs text-gray-300 italic truncate max-w-[120px]" title={task.reviewerComment}>{task.reviewerComment || '—'}</span>
                          <button onClick={() => navigate(`/claim/${task.expenseId}`)}
                            className="text-xs text-indigo-600 hover:bg-indigo-50 px-2.5 py-1 rounded font-medium transition-colors flex-shrink-0">View</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Decision modal */}
      {modal && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-[1px] flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-lg w-full max-w-sm border border-gray-100">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="text-base font-semibold text-gray-900 capitalize">{modal.action} Task</h2>
              <button onClick={() => setModal(null)} className="text-gray-300 hover:text-gray-600 text-xl leading-none">×</button>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1.5 border border-gray-100">
                <div className="flex justify-between"><span className="text-gray-400">Employee</span><span className="font-medium text-gray-800">{modal.task.employeeId}</span></div>
                <div className="flex justify-between"><span className="text-gray-400">Category</span><span className="font-medium text-gray-800">{modal.task.category}</span></div>
                <div className="flex justify-between"><span className="text-gray-400">Amount</span><span className="font-semibold text-gray-900 tabular-nums">{fmt(modal.task.amountInr)}</span></div>
                {modal.task.policyViolationReason && (
                  <div className="flex justify-between gap-4"><span className="text-gray-400 flex-shrink-0">Violation</span><span className="text-orange-600 text-right">{modal.task.policyViolationReason}</span></div>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">
                  {modal.action === 'approve' ? 'Comment (optional)' : 'Reason (required)'}
                </label>
                <textarea value={text} onChange={e => setText(e.target.value)} rows={3}
                  placeholder={modal.action === 'approve' ? 'e.g. All receipts verified.' : 'e.g. Missing original receipt.'}
                  className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none" />
              </div>
              <div className="flex gap-2">
                <button onClick={handleDecision} disabled={modal.action === 'reject' && !text.trim()}
                  className={`flex-1 text-white text-sm font-medium py-2 rounded-md disabled:opacity-40 transition-colors ${modal.action === 'approve' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-500 hover:bg-red-600'}`}>
                  Confirm {modal.action === 'approve' ? 'Approval' : 'Rejection'}
                </button>
                <button onClick={() => setModal(null)} className="flex-1 border border-gray-200 text-gray-600 text-sm font-medium py-2 rounded-md hover:bg-gray-50 transition-colors">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
