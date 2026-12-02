import { useState, useEffect, useCallback } from 'react'
import { api } from '../api'
import StatusBadge from '../components/StatusBadge'

const CATEGORIES = ['TRAVEL', 'ACCOMMODATION', 'MEALS', 'OFFICE_SUPPLIES']
const EMPTY_FORM = { employeeId: '', category: 'TRAVEL', amountInr: '', description: '', receiptReference: '' }

const fmt  = n  => n  != null ? `₹${Number(n).toLocaleString('en-IN')}` : '—'
const short = id => id ? id.slice(0, 8) + '…' : '—'

function Toast({ toast }) {
  if (!toast) return null
  return (
    <div className={`fixed top-4 right-4 z-50 px-4 py-2 rounded shadow-lg text-white text-sm ${toast.type === 'error' ? 'bg-red-600' : 'bg-green-600'}`}>
      {toast.msg}
    </div>
  )
}

export default function ExpensesPage() {
  const [expenses, setExpenses]       = useState([])
  const [loading, setLoading]         = useState(true)
  const [filterEmp, setFilterEmp]     = useState('')
  const [showForm, setShowForm]       = useState(false)
  const [form, setForm]               = useState(EMPTY_FORM)
  const [submitting, setSubmitting]   = useState(false)
  const [toast, setToast]             = useState(null)

  const showMsg = (msg, type = 'success') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api.expenses.list()
      setExpenses(Array.isArray(data) ? data : [])
    } catch {
      showMsg('Failed to load expenses', 'error')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const handleCreate = async e => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await api.expenses.create({ ...form, amountInr: Number(form.amountInr) })
      setShowForm(false)
      setForm(EMPTY_FORM)
      showMsg('Draft created')
      load()
    } catch {
      showMsg('Failed to create expense', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubmit = async id => {
    try {
      const r = await api.expenses.submit(id)
      showMsg(`Submitted → ${r?.status ?? 'done'}`)
      load()
    } catch {
      showMsg('Submit failed', 'error')
    }
  }

  const handleDelete = async id => {
    if (!window.confirm('Delete this draft?')) return
    try {
      await api.expenses.delete(id)
      showMsg('Draft deleted')
      load()
    } catch {
      showMsg('Delete failed', 'error')
    }
  }

  const filtered = filterEmp
    ? expenses.filter(e => e.employeeId?.toLowerCase().includes(filterEmp.toLowerCase()))
    : expenses

  return (
    <div className="max-w-6xl mx-auto">
      <Toast toast={toast} />

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Expenses</h1>
          <p className="text-sm text-gray-500 mt-0.5">{filtered.length} record{filtered.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="text"
            placeholder="Filter by employee…"
            value={filterEmp}
            onChange={e => setFilterEmp(e.target.value)}
            className="border border-gray-300 rounded px-3 py-1.5 text-sm w-48 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            onClick={() => setShowForm(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 rounded"
          >
            + New Expense
          </button>
          <button onClick={load} className="text-gray-400 hover:text-gray-600 text-lg px-1">↻</button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-16 text-gray-400">Loading…</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400">No expenses found</div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                {['ID', 'Employee', 'Category', 'Amount', 'Status', 'Policy', 'Receipt Ref', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(exp => (
                <tr key={exp.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-xs text-gray-400">{short(exp.id)}</td>
                  <td className="px-4 py-3 font-medium text-gray-900">{exp.employeeId}</td>
                  <td className="px-4 py-3 text-gray-600">{exp.category}</td>
                  <td className="px-4 py-3 font-medium text-gray-900">{fmt(exp.amountInr)}</td>
                  <td className="px-4 py-3"><StatusBadge status={exp.status} /></td>
                  <td className="px-4 py-3"><StatusBadge status={exp.policyOutcome} /></td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-500">{exp.receiptReference ?? '—'}</td>
                  <td className="px-4 py-3">
                    {exp.status === 'DRAFT' && (
                      <div className="flex gap-2">
                        <button onClick={() => handleSubmit(exp.id)} className="text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-2 py-1 rounded font-medium">Submit</button>
                        <button onClick={() => handleDelete(exp.id)} className="text-xs bg-red-50 hover:bg-red-100 text-red-700 px-2 py-1 rounded font-medium">Delete</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <h2 className="text-lg font-semibold text-gray-900">New Expense</h2>
              <button onClick={() => { setShowForm(false); setForm(EMPTY_FORM) }} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4">
              {[
                { label: 'Employee ID',       key: 'employeeId',        type: 'text',   placeholder: 'e.g. EMP-001' },
                { label: 'Amount (INR)',       key: 'amountInr',         type: 'number', placeholder: '5000' },
                { label: 'Description',       key: 'description',       type: 'text',   placeholder: 'e.g. Client visit' },
                { label: 'Receipt Reference', key: 'receiptReference',  type: 'text',   placeholder: 'e.g. RCPT-2024-001' },
              ].map(({ label, key, type, placeholder }) => (
                <div key={key}>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
                  <input
                    required
                    type={type}
                    min={type === 'number' ? 1 : undefined}
                    value={form[key]}
                    onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                    placeholder={placeholder}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              ))}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                <select
                  value={form.category}
                  onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-medium py-2 rounded"
                >
                  {submitting ? 'Creating…' : 'Create Draft'}
                </button>
                <button
                  type="button"
                  onClick={() => { setShowForm(false); setForm(EMPTY_FORM) }}
                  className="flex-1 border border-gray-300 text-gray-700 text-sm font-medium py-2 rounded hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
