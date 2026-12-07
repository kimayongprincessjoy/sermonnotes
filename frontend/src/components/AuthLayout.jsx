export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-pine-50 via-amber-50/40 to-pine-100 p-4 dark:from-pine-950 dark:via-pine-900 dark:to-pine-950">
      <div className="w-full max-w-md">
        <div className="rounded-2xl border border-stone-200/70 bg-white p-8 shadow-sm dark:border-white/10 dark:bg-pine-900">
          <div className="mb-6 flex flex-col items-center text-center">
            <img
              src="/logo/sermonnotes-logo.png"
              alt="SermonNotes"
              className="h-12 w-auto dark:hidden"
            />
            <img
              src="/logo/sermonnotes-logo-dark.png"
              alt="SermonNotes"
              className="hidden h-12 w-auto dark:block"
            />
          </div>
          <h2 className="mb-1 text-xl font-semibold text-pine-950 dark:text-white">{title}</h2>
          {subtitle && <p className="mb-6 text-sm text-stone-500 dark:text-stone-400">{subtitle}</p>}
          {!subtitle && <div className="mb-6" />}
          {children}
        </div>
        {footer && <div className="mt-4 text-center text-sm text-stone-500 dark:text-stone-400">{footer}</div>}
      </div>
    </div>
  )
}
