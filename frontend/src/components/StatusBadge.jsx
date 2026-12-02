const COLOR = {
  DRAFT:            'bg-gray-100 text-gray-700',
  PENDING_APPROVAL: 'bg-amber-100 text-amber-800',
  FLAGGED:          'bg-orange-100 text-orange-800',
  APPROVED:         'bg-green-100 text-green-800',
  REJECTED:         'bg-red-100 text-red-800',
  REIMBURSED:       'bg-blue-100 text-blue-800',
  PENDING:          'bg-amber-100 text-amber-800',
  COMPLETED:        'bg-green-100 text-green-800',
  ELIGIBLE:         'bg-green-100 text-green-800',
  UNAVAILABLE:      'bg-gray-100 text-gray-500',
}

export default function StatusBadge({ status }) {
  if (!status) return <span className="text-gray-300">—</span>
  const cls = COLOR[status] ?? 'bg-gray-100 text-gray-600'
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  )
}
