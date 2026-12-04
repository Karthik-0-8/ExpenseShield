import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import StatusBadge from '../components/StatusBadge'
import StatCard from '../components/StatCard'
import { useUser } from '../context/UserContext'

const CATEGORIES = ['TRAVEL', 'ACCOMMODATION', 'MEALS', 'OFFICE_SUPPLIES']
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

export default function ExpensesPage() {
  const { currentUser, role } = useUser()
  const isEmployee = role === 'employee'
  const navigate = useNavigate()

  const [expenses, setExpenses]     = useState([])
  const [loading, setLoading]       = useState(true)
  const [filterEmp, setFilterEmp]   = useState('')
  const [showForm, setShowForm]     = useState(false)
  const [form, setForm]             = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [toast, setToast]           = useState(null)

  const emptyForm = () => ({
    employeeId: isEmployee ? currentUser : '',
    category: 'TRAVEL', amountInr: '', description: '', receiptReference: '',
  })

  const showMsg = (msg, type = 'success') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api.expenses.list()
      setExpenses(Array.isArray(data) ? data : [])
    } catch { showMsg('Failed to load expenses', 'error') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const handleCreate = async e => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await api.expenses.create({ ...form, amountInr: Number(form.amountInr) })
      setShowForm(false); setForm(emptyForm()); showMsg('Draft created'); load()
    } catch { showMsg('Failed to create expense', 'error') }
    finally { setSubmitting(false) }
  }

  const handleSubmit = async id => {
    try { const r = await api.expenses.submit(id); showMsg(`Submitted → ${r?.status ?? 'done'}`); load() }
    catch { showMsg('Submit failed', 'error') }
  }

  const handleDelete = async id => {
    if (!window.confirm('Delete this draft?')) return
    try { await api.expenses.delete(id); showMsg('Deleted'); load() }
    catch { showMsg('Delete failed', 'error') }
  }

  const all = isEmployee ? expenses.filter(e => e.employeeId === currentUser) : expenses
  const visible = filterEmp ? all.filter(e => e.employeeId?.toLowerCase().includes(filterEmp.toLowerCase())) : all
  const counts = {
    draft:   all.filter(e => e.status === 'DRAFT').length,
    pending: all.filter(e => e.status === 'PENDING_APPROVAL').length,
    done:    all.filter(e => ['APPROVED','REIMBURSED'].includes(e.status)).length,
    flagged: all.filter(e => e.status === 'FLAGGED').length,
  }

  return (
    <div>
      <Toast toast={toast} />

      {/* Page banner */}
      <div className="bg-white border-b border-gray-100 px-6 py-5">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-gray-900">{isEmployee ? 'My Expenses' : 'All Expenses'}</h1>
            <p className="text-sm text-gray-400 mt-0.5">
              {isEmployee ? 'Create and track your expense claims' : 'View and manage all employee expenses'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!isEmployee && (
              <input type="text" placeholder="Filter by employee…" value={filterEmp} onChange={e => setFilterEmp(e.target.value)}
                className="border border-gray-200 rounded-md px-3 py-1.5 text-sm w-44 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white" />
            )}
            <button onClick={() => { setForm(emptyForm()); setShowForm(true) }}
              className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-3 py-1.5 rounded-md transition-colors">
              + New Expense
            </button>
            <button onClick={load} className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-md transition-colors">↻</button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-6 py-5 space-y-4">
        <div className="grid grid-cols-5 gap-3">
          <StatCard label="Total"    value={all.length}     accent="gray"  />
          <StatCard label="Draft"    value={counts.draft}   accent="gray"  />
          <StatCard label="Pending"  value={counts.pending} accent="amber" />
          <StatCard label="Approved" value={counts.done}    accent="green" />
          <StatCard label="Flagged"  value={counts.flagged} accent="red"   />
        </div>

        {loading ? (
          <div className="text-center py-16 text-gray-400 text-sm">Loading…</div>
        ) : visible.length === 0 ? (
          <div className="bg-white border border-gray-100 rounded-lg text-center py-16 text-gray-400 text-sm">
            {isEmployee ? 'No expenses yet — create your first one.' : 'No expenses found.'}
          </div>
        ) : (
          <div className="bg-white border border-gray-100 rounded-lg overflow-hidden">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  {['ID', 'Employee', 'Category', 'Amount', 'Status', 'Policy', 'Receipt Ref', ''].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider bg-gray-50/50">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {visible.map(exp => (
                  <tr key={exp.id} className="hover:bg-gray-50/60 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-gray-300">{short(exp.id)}</td>
                    <td className="px-4 py-3 font-medium text-gray-800">{exp.employeeId}</td>
                    <td className="px-4 py-3 text-xs text-gray-500 uppercase tracking-wide">{exp.category}</td>
                    <td className="px-4 py-3 font-semibold text-gray-900 tabular-nums">{fmt(exp.amountInr)}</td>
                    <td className="px-4 py-3"><StatusBadge status={exp.status} /></td>
                    <td className="px-4 py-3"><StatusBadge status={exp.policyOutcome} /></td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-400">{exp.receiptReference ?? '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5">
                        {exp.status === 'DRAFT' && (<>
                          <button onClick={() => handleSubmit(exp.id)} className="text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-2.5 py-1 rounded font-medium transition-colors">Submit</button>
                          <button onClick={() => handleDelete(exp.id)} className="text-xs text-gray-400 hover:text-red-600 hover:bg-red-50 px-2.5 py-1 rounded font-medium transition-colors">Delete</button>
                        </>)}
                        {exp.status !== 'DRAFT' && (
                          <button onClick={() => navigate(`/claim/${exp.id}`)} className="text-xs text-indigo-600 hover:bg-indigo-50 px-2.5 py-1 rounded font-medium transition-colors">View</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-[1px] flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-lg w-full max-w-md border border-gray-100">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="text-base font-semibold text-gray-900">New Expense</h2>
              <button onClick={() => setShowForm(false)} className="text-gray-300 hover:text-gray-600 text-xl leading-none transition-colors">×</button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">Employee ID</label>
                {isEmployee ? (
                  <div className="w-full border border-gray-100 bg-gray-50 rounded-md px-3 py-2 text-sm text-gray-500 font-mono">{currentUser}</div>
                ) : (
                  <input required type="text" value={form.employeeId ?? ''} onChange={e => setForm(f => ({ ...f, employeeId: e.target.value }))} placeholder="e.g. EMP-001"
                    className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" />
                )}
              </div>
              {[
                { label: 'Amount (INR)', key: 'amountInr', type: 'number', placeholder: '5000' },
                { label: 'Description', key: 'description', type: 'text', placeholder: 'e.g. Client visit to Bangalore' },
                { label: 'Receipt Reference', key: 'receiptReference', type: 'text', placeholder: 'e.g. RCPT-2026-001' },
              ].map(({ label, key, type, placeholder }) => (
                <div key={key}>
                  <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">{label}</label>
                  <input required type={type} min={type === 'number' ? 1 : undefined} value={form[key] ?? ''} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} placeholder={placeholder}
                    className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" />
                </div>
              ))}
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">Category</label>
                <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                  className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white">
                  {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div className="flex gap-2 pt-1">
                <button type="submit" disabled={submitting}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-medium py-2 rounded-md transition-colors">
                  {submitting ? 'Creating…' : 'Create Draft'}
                </button>
                <button type="button" onClick={() => setShowForm(false)}
                  className="flex-1 border border-gray-200 text-gray-600 text-sm font-medium py-2 rounded-md hover:bg-gray-50 transition-colors">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
