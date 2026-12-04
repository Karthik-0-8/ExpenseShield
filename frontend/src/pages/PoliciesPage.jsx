import { useState, useEffect, useCallback } from 'react'
import { api } from '../api'
import StatCard from '../components/StatCard'

const fmt = n => n != null ? `₹${Number(n).toLocaleString('en-IN')}` : '—'

function Toast({ toast }) {
  if (!toast) return null
  return (
    <div className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 bg-white rounded-lg border shadow-sm text-sm text-gray-800 ${toast.type === 'error' ? 'border-red-200' : 'border-gray-200'}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${toast.type === 'error' ? 'bg-red-500' : 'bg-green-500'}`} />
      {toast.msg}
    </div>
  )
}

export default function PoliciesPage() {
  const [rules, setRules]         = useState([])
  const [loading, setLoading]     = useState(true)
  const [editingId, setEditingId] = useState(null)
  const [editVals, setEditVals]   = useState({})
  const [toast, setToast]         = useState(null)

  const showMsg = (msg, type = 'success') => {
    setToast({ msg, type }); setTimeout(() => setToast(null), 3000)
  }

  const load = useCallback(async () => {
    setLoading(true)
    try { const data = await api.policies.list(); setRules(Array.isArray(data) ? data : []) }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const startEdit = rule => { setEditingId(rule.id); setEditVals({ maxAmountInr: rule.maxAmountInr, active: rule.active }) }

  const handleSave = async rule => {
    try {
      await api.policies.update(rule.id, { category: rule.category, maxAmountInr: Number(editVals.maxAmountInr), active: editVals.active })
      showMsg(`${rule.category} updated`); setEditingId(null); load()
    } catch { showMsg('Update failed', 'error') }
  }

  const active   = rules.filter(r => r.active).length
  const inactive = rules.filter(r => !r.active).length

  return (
    <div>
      <Toast toast={toast} />

      {/* Page banner */}
      <div className="bg-white border-b border-gray-100 px-6 py-5">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-gray-900">Policy Rules</h1>
            <p className="text-sm text-gray-400 mt-0.5">Define spending limits by expense category</p>
          </div>
          <button onClick={load} className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-md transition-colors">↻</button>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-6 py-5 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <StatCard label="Total Rules" value={rules.length} accent="gray"  />
          <StatCard label="Active"      value={active}       accent="green" />
          <StatCard label="Inactive"    value={inactive}     accent="gray"  />
        </div>

        {loading ? (
          <div className="text-center py-16 text-gray-400 text-sm">Loading…</div>
        ) : (
          <div className="bg-white border border-gray-100 rounded-lg overflow-hidden">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  {['Category', 'Max Limit', 'Status', 'Last Updated', ''].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider bg-gray-50/50">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {rules.map(rule => (
                  <tr key={rule.id} className="hover:bg-gray-50/60 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-800 uppercase text-xs tracking-wide">{rule.category}</td>
                    <td className="px-4 py-3">
                      {editingId === rule.id ? (
                        <input type="number" value={editVals.maxAmountInr}
                          onChange={e => setEditVals(v => ({ ...v, maxAmountInr: e.target.value }))}
                          className="border border-gray-200 rounded-md px-2.5 py-1.5 text-sm w-32 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                      ) : (
                        <span className="font-semibold text-gray-900 tabular-nums">{fmt(rule.maxAmountInr)}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {editingId === rule.id ? (
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" checked={editVals.active} onChange={e => setEditVals(v => ({ ...v, active: e.target.checked }))}
                            className="w-4 h-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500" />
                          <span className="text-sm text-gray-600">Active</span>
                        </label>
                      ) : (
                        <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${rule.active ? 'text-green-700' : 'text-gray-400'}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${rule.active ? 'bg-green-500' : 'bg-gray-300'}`} />
                          {rule.active ? 'Active' : 'Inactive'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-400">{rule.updatedAt ? new Date(rule.updatedAt).toLocaleString('en-IN') : '—'}</td>
                    <td className="px-4 py-3 text-right">
                      {editingId === rule.id ? (
                        <div className="flex gap-1.5 justify-end">
                          <button onClick={() => handleSave(rule)} className="text-xs bg-green-50 hover:bg-green-100 text-green-700 px-2.5 py-1 rounded font-medium transition-colors">Save</button>
                          <button onClick={() => setEditingId(null)} className="text-xs text-gray-400 hover:bg-gray-100 px-2.5 py-1 rounded font-medium transition-colors">Cancel</button>
                        </div>
                      ) : (
                        <button onClick={() => startEdit(rule)} className="text-xs text-indigo-600 hover:bg-indigo-50 px-2.5 py-1 rounded font-medium transition-colors">Edit</button>
                      )}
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
