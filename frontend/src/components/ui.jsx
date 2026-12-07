import { cn } from '../utils'

export function Card({ className, children, ...props }) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-stone-200/70 bg-white shadow-sm dark:border-pine-800 dark:bg-pine-900',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}

export function StatCard({ icon: Icon, label, value, sub }) {
  return (
    <Card className="flex items-center gap-4 p-5">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
        <Icon size={22} />
      </div>
      <div className="min-w-0">
        <div className="text-sm text-stone-500 dark:text-stone-400">{label}</div>
        <div className="truncate text-2xl font-bold text-stone-900 dark:text-white">{value}</div>
        {sub && <div className="text-xs text-stone-400">{sub}</div>}
      </div>
    </Card>
  )
}

export function Button({ variant = 'primary', className, ...props }) {
  const styles = {
    primary:
      'bg-pine-950 text-white hover:bg-pine-800 disabled:bg-pine-400 dark:bg-pine-100 dark:text-pine-950 dark:hover:bg-white dark:disabled:bg-pine-700',
    secondary:
      'bg-stone-100 text-stone-800 hover:bg-stone-200 dark:bg-pine-800 dark:text-stone-100 dark:hover:bg-pine-700',
    danger:
      'bg-red-600 text-white hover:bg-red-700 dark:bg-red-700 dark:hover:bg-red-600',
    ghost:
      'bg-transparent text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-pine-800',
  }
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60',
        styles[variant],
        className,
      )}
      {...props}
    />
  )
}

export function Input({ className, ...props }) {
  return (
    <input
      className={cn(
        'w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder-stone-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-pine-700 dark:bg-pine-950 dark:text-stone-100 dark:placeholder-stone-500',
        className,
      )}
      {...props}
    />
  )
}

export function Textarea({ className, ...props }) {
  return (
    <textarea
      className={cn(
        'w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder-stone-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-pine-700 dark:bg-pine-950 dark:text-stone-100 dark:placeholder-stone-500',
        className,
      )}
      {...props}
    />
  )
}

export function Select({ className, children, ...props }) {
  return (
    <select
      className={cn(
        'w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-pine-700 dark:bg-pine-950 dark:text-stone-100',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  )
}

export function Label({ children, className }) {
  return (
    <label className={cn('mb-1 block text-xs font-medium text-stone-600 dark:text-stone-300', className)}>
      {children}
    </label>
  )
}

export function EmptyState({ icon: Icon, title, hint, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 py-16 text-center dark:border-pine-700">
      {Icon && <Icon size={40} className="mb-3 text-stone-300 dark:text-pine-600" />}
      <div className="font-medium text-stone-600 dark:text-stone-300">{title}</div>
      {hint && <div className="mt-1 max-w-sm text-sm text-stone-400">{hint}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Spinner({ className }) {
  return (
    <div className={cn('h-6 w-6 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent', className)} />
  )
}

export function Badge({ children, tone = 'green' }) {
  const tones = {
    green: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
    amber: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
    red: 'bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300',
    gray: 'bg-stone-100 text-stone-700 dark:bg-pine-800 dark:text-stone-300',
  }
  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', tones[tone])}>
      {children}
    </span>
  )
}

export function Modal({ open, onClose, title, children, wide }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className={`relative w-full rounded-2xl bg-white p-6 shadow-xl dark:bg-pine-900 ${wide ? 'max-w-3xl' : 'max-w-md'}`}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-stone-900 dark:text-white">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 dark:hover:bg-pine-800">✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function formatDuration(seconds) {
  if (!seconds) return '0:00'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`
}

export function formatDate(d) {
  if (!d) return ''
  return new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export function formatDateTime(d) {
  if (!d) return ''
  return new Date(d).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}
