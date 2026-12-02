import { useState, useEffect, useCallback } from 'react'
import { api } from '../api'

const fmt = n => n != null ? `₹${Number(n).toLocaleString('en-IN')}` : '—'

export default function PoliciesPage() {
  const [rules, setRules]           = useState([])
  const [loading, setLoading]       = useState(true)
  const [editingId, setEditingId]   = useState(null)
  const [editVals, setEditVals]     = useState({})
  const [toast, setToast]           = useState(null)

  const showMsg = (msg, type = 'success') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api.policies.list()
      setRules(Array.isArray(data) ? data : [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const startEdit = rule => {
    setEditingId(rule.id)
    setEditVals({ maxAmountInr: rule.maxAmountInr, active: rule.active })
  }

  const handleSave = async rule => {
    try {
      await api.policies.update(rule.id, {
        category: rule.category,
        maxAmountInr: Number(editVals.maxAmountInr),
        active: editVals.active,
      })
      showMsg(`${rule.category} updated`)
      setEditingId(null)
      load()
    } catch {
      showMsg('Update failed', 'error')
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-4 py-2 rounded shadow-lg text-white text-sm ${toast.type === 'error' ? 'bg-red-600' : 'bg-green-600'}`}>
          {toast.msg}
        </div>
      )}

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Policy Rules</h1>
          <p className="text-sm text-gray-500 mt-0.5">Expense category limits</p>
        </div>
        <button onClick={load} className="text-gray-400 hover:text-gray-600 text-lg px-1">↻</button>
      </div>

      {loading ? (
        <div className="text-center py-16 text-gray-400">Loading…</div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                {['Category', 'Max Amount (INR)', 'Active', 'Last Updated', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rules.map(rule => (
                <tr key={rule.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-semibold text-gray-900">{rule.category}</td>
                  <td className="px-4 py-3 text-gray-700">
                    {editingId === rule.id ? (
                      <input
                        type="number"
                        value={editVals.maxAmountInr}
                        onChange={e => setEditVals(v => ({ ...v, maxAmountInr: e.target.value }))}
                        className="border border-gray-300 rounded px-2 py-1 text-sm w-32 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    ) : fmt(rule.maxAmountInr)}
                  </td>
                  <td className="px-4 py-3">
                    {editingId === rule.id ? (
                      <input
                        type="checkbox"
                        checked={editVals.active}
                        onChange={e => setEditVals(v => ({ ...v, active: e.target.checked }))}
                        className="w-4 h-4 text-indigo-600 rounded"
                      />
                    ) : (
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${rule.active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-500'}`}>
                        {rule.active ? 'Active' : 'Inactive'}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-400">
                    {rule.updatedAt ? new Date(rule.updatedAt).toLocaleString('en-IN') : '—'}
                  </td>
                  <td className="px-4 py-3">
                    {editingId === rule.id ? (
                      <div className="flex gap-2">
                        <button onClick={() => handleSave(rule)} className="text-xs bg-green-50 hover:bg-green-100 text-green-700 px-2 py-1 rounded font-medium">Save</button>
                        <button onClick={() => setEditingId(null)} className="text-xs bg-gray-50 hover:bg-gray-100 text-gray-600 px-2 py-1 rounded font-medium">Cancel</button>
                      </div>
                    ) : (
                      <button onClick={() => startEdit(rule)} className="text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-2 py-1 rounded font-medium">Edit</button>
                    )}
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
