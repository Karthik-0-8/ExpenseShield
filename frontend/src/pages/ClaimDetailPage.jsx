import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { api } from '../api'
import StatusBadge from '../components/StatusBadge'

const fmt     = n  => n  != null ? `₹${Number(n).toLocaleString('en-IN')}` : '—'
const fmtDate = ts => ts ? new Date(ts).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'

function Field({ label, value, mono }) {
  return (
    <div>
      <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-0.5">{label}</p>
      <p className={`text-sm text-gray-800 ${mono ? 'font-mono text-xs' : ''}`}>{value ?? '—'}</p>
    </div>
  )
}

function Section({ step, title, status, badge, children, dimmed }) {
  return (
    <div className={`relative flex gap-4 ${dimmed ? 'opacity-40' : ''}`}>
      {/* Timeline connector */}
      <div className="flex flex-col items-center">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ring-2 ${
          dimmed ? 'bg-gray-100 text-gray-400 ring-gray-200' : 'bg-indigo-600 text-white ring-indigo-100'
        }`}>{step}</div>
        <div className="w-px flex-1 bg-gray-100 mt-1" />
      </div>
      <div className="flex-1 pb-8">
        <div className="flex items-center gap-2 mb-3">
          <h3 className="text-sm font-semibold text-gray-800">{title}</h3>
          {badge && <StatusBadge status={badge} />}
          {status && <span className="text-xs text-gray-400">{status}</span>}
        </div>
        {children && (
          <div className="bg-white border border-gray-100 rounded-lg px-4 py-4 space-y-3">
            {children}
          </div>
        )}
      </div>
    </div>
  )
}

export default function ClaimDetailPage() {
  const { expenseId } = useParams()
  const navigate      = useNavigate()

  const [expense, setExpense]           = useState(null)
  const [task, setTask]                 = useState(null)
  const [reimbursement, setReimbursement] = useState(null)
  const [loading, setLoading]           = useState(true)
  const [error, setError]               = useState(null)

  useEffect(() => {
    if (!expenseId) return
    setLoading(true)
    Promise.all([
      api.expenses.get(expenseId).catch(() => null),
      api.approvals.byExpense(expenseId).catch(() => null),
      api.reimbursements.byExpense(expenseId).catch(() => null),
    ]).then(([exp, approval, reimb]) => {
      if (!exp) { setError('Expense not found'); return }
      setExpense(exp)
      setTask(approval)
      setReimbursement(reimb)
    }).catch(() => setError('Failed to load claim details'))
      .finally(() => setLoading(false))
  }, [expenseId])

  return (
    <div>
      {/* Page banner */}
      <div className="bg-white border-b border-gray-100 px-6 py-5">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate(-1)}
              className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md transition-colors">
              ←
            </button>
            <div>
              <h1 className="text-lg font-semibold text-gray-900">Claim Details</h1>
              <p className="text-xs text-gray-400 font-mono mt-0.5">{expenseId}</p>
            </div>
          </div>
          {expense && <StatusBadge status={expense.status} />}
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-6 py-6">
        {loading ? (
          <div className="text-center py-20 text-gray-400 text-sm">Loading claim…</div>
        ) : error ? (
          <div className="text-center py-20 text-red-400 text-sm">{error}</div>
        ) : (
          <div>
            {/* Step 1 — Expense */}
            <Section step="1" title="Expense Submission" badge={expense.status}>
              <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                <Field label="Employee"        value={expense.employeeId} />
                <Field label="Category"        value={expense.category} />
                <Field label="Amount"          value={fmt(expense.amountInr)} />
                <Field label="Receipt Ref"     value={expense.receiptReference} mono />
                <Field label="Submitted"       value={fmtDate(expense.submittedAt)} />
                <Field label="Created"         value={fmtDate(expense.createdAt)} />
              </div>
              {expense.description && (
                <div>
                  <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-0.5">Description</p>
                  <p className="text-sm text-gray-700">{expense.description}</p>
                </div>
              )}
            </Section>

            {/* Step 2 — Policy Check */}
            <Section step="2" title="Policy Evaluation"
              badge={expense.policyOutcome}
              dimmed={!expense.policyOutcome}>
              {expense.policyOutcome ? (
                <div className="space-y-3">
                  <Field label="Outcome" value={expense.policyOutcome} />
                  {expense.policyViolationReason && (
                    <div>
                      <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-0.5">Violation Reason</p>
                      <p className="text-sm text-orange-700 bg-orange-50 rounded px-3 py-2 border border-orange-100">
                        {expense.policyViolationReason}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-gray-400 italic">Not yet evaluated</p>
              )}
            </Section>

            {/* Step 3 — Approval */}
            <Section step="3" title="Approval Decision"
              badge={task?.status}
              dimmed={!task}>
              {task ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                    <Field label="Decision"    value={task.status} />
                    <Field label="Decided At"  value={fmtDate(task.decidedAt)} />
                  </div>
                  {task.reviewerComment ? (
                    <div>
                      <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-1">Admin Comment</p>
                      <div className="bg-indigo-50 border border-indigo-100 rounded-lg px-4 py-3">
                        <p className="text-sm text-indigo-800 leading-relaxed">"{task.reviewerComment}"</p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-gray-400 italic">No comment left by reviewer</p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-gray-400 italic">Awaiting approval decision</p>
              )}
            </Section>

            {/* Step 4 — Reimbursement */}
            <Section step="4" title="Reimbursement"
              badge={reimbursement?.status}
              dimmed={!reimbursement}>
              {reimbursement ? (
                <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                  <Field label="Amount"          value={fmt(reimbursement.amountInr)} />
                  <Field label="Status"          value={reimbursement.status} />
                  <Field label="Payment Ref"     value={reimbursement.paymentReference} mono />
                  <Field label="Processed At"    value={fmtDate(reimbursement.processedAt)} />
                </div>
              ) : (
                <p className="text-xs text-gray-400 italic">
                  {task?.status === 'APPROVED' ? 'Processing reimbursement…' : 'Reimbursement will be initiated after approval'}
                </p>
              )}
            </Section>
          </div>
        )}
      </div>
    </div>
  )
}
