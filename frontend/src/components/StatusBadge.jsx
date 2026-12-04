const COLOR = {
  DRAFT:            'bg-gray-100 text-gray-600',
  PENDING_APPROVAL: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  FLAGGED:          'bg-orange-50 text-orange-700 ring-1 ring-orange-200',
  APPROVED:         'bg-green-50 text-green-700 ring-1 ring-green-200',
  REJECTED:         'bg-red-50 text-red-600 ring-1 ring-red-200',
  REIMBURSED:       'bg-blue-50 text-blue-700 ring-1 ring-blue-200',
  PENDING:          'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  COMPLETED:        'bg-green-50 text-green-700 ring-1 ring-green-200',
  ELIGIBLE:         'bg-green-50 text-green-700',
  FLAGGED_POLICY:   'bg-orange-50 text-orange-700',
  UNAVAILABLE:      'bg-gray-100 text-gray-400',
}

const LABEL = {
  PENDING_APPROVAL: 'Pending',
  FLAGGED:          'Flagged',
  APPROVED:         'Approved',
  REJECTED:         'Rejected',
  REIMBURSED:       'Reimbursed',
  COMPLETED:        'Completed',
  ELIGIBLE:         'Eligible',
  UNAVAILABLE:      'Unavailable',
  DRAFT:            'Draft',
  PENDING:          'Pending',
}

export default function StatusBadge({ status }) {
  if (!status) return <span className="text-gray-300 text-xs">—</span>
  const cls = COLOR[status] ?? 'bg-gray-100 text-gray-500'
  const label = LABEL[status] ?? status.replace(/_/g, ' ')
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${cls}`}>
      {label}
    </span>
  )
}
