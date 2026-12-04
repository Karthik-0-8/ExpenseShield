const BORDER = {
  gray:   'border-l-[3px] border-gray-200',
  amber:  'border-l-[3px] border-amber-400',
  green:  'border-l-[3px] border-green-500',
  red:    'border-l-[3px] border-red-400',
  indigo: 'border-l-[3px] border-indigo-500',
  blue:   'border-l-[3px] border-blue-500',
}

const ACCENT = {
  gray:   'text-gray-900',
  amber:  'text-amber-600',
  green:  'text-green-600',
  red:    'text-red-500',
  indigo: 'text-indigo-600',
  blue:   'text-blue-600',
}

export default function StatCard({ label, value, sub, accent = 'gray' }) {
  return (
    <div className={`bg-white rounded-lg px-4 py-4 ${BORDER[accent] ?? BORDER.gray}`}>
      <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">{label}</p>
      <p className={`text-2xl font-semibold tabular-nums mt-1 ${ACCENT[accent] ?? 'text-gray-900'}`}>{value}</p>
      {sub != null && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  )
}
