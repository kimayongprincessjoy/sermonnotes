import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import {
  BookOpen, Bookmark, ChevronLeft, ChevronRight, ClipboardList,
  Disc3, Heart, Home, Library, LogOut, Moon, NotebookPen, PieChart,
  Settings as SettingsIcon, Sparkles, Sun, User, X,
} from 'lucide-react'
import { useAuth } from '../auth'
import Logo from './Logo'

const NAV = [
  {
    label: 'MAIN',
    items: [
      { to: '/', label: 'Dashboard', icon: Home, end: true },
      { to: '/record', label: 'Record Sermon', icon: Disc3 },
      { to: '/library', label: 'Sermon Library', icon: Library },
      { to: '/notes', label: 'My Notes', icon: NotebookPen },
      { to: '/bookmarks', label: 'Bookmarks', icon: Bookmark },
    ],
  },
  {
    label: 'STUDY',
    items: [
      { to: '/bible', label: 'Bible', icon: BookOpen },
      { to: '/insights', label: 'Sermon Insights', icon: Sparkles },
      { to: '/reflections', label: 'My Reflections', icon: Heart },
    ],
  },
  {
    label: 'ACCOUNT',
    items: [
      { to: '/reports', label: 'Reports', icon: PieChart },
      { to: '/profile', label: 'Profile', icon: User },
      { to: '/settings', label: 'Settings', icon: SettingsIcon },
    ],
  },
]

function SidebarContent({ collapsed, onNavigate, onLogout }) {
  const { user } = useAuth()
  return (
    <div className="flex h-full flex-col">
      <div className={`flex items-center gap-3 border-b border-white/10 px-4 py-4 ${collapsed ? 'justify-center' : ''}`}>
        {collapsed ? (
          <Logo variant="icon" className="h-9 w-9 rounded-xl" />
        ) : (
          <Logo variant="full" className="h-9 w-auto" />
        )}
      </div>
      {!collapsed && (
        <div className="border-b border-white/10 px-4 py-2">
          <div className="truncate text-xs text-pine-300">{user?.name}</div>
        </div>
      )}

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV.map((section) => (
          <div key={section.label}>
            {!collapsed && (
              <div className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-pine-400">
                {section.label}
              </div>
            )}
            <div className="space-y-0.5">
              {section.items.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={onNavigate}
                  title={collapsed ? label : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                      collapsed ? 'justify-center' : ''
                    } ${
                      isActive
                        ? 'bg-emerald-500/20 font-medium text-emerald-200'
                        : 'text-pine-200 hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  <Icon size={18} className="shrink-0" />
                  {!collapsed && <span className="truncate">{label}</span>}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        <button
          onClick={onLogout}
          title={collapsed ? 'Logout' : undefined}
          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-pine-200 hover:bg-white/10 hover:text-white ${collapsed ? 'justify-center' : ''}`}
        >
          <LogOut size={18} className="shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>

      {!collapsed && (
        <div className="mt-auto border-t border-white/10 px-3 py-3">
          <div className="flex flex-col gap-1 text-xs text-pine-400">
            <a href="/privacy" className="hover:text-white">Privacy Policy</a>
            <a href="/terms" className="hover:text-white">Terms of Service</a>
          </div>
        </div>
      )}
    </div>
  )
}

export default function Layout() {
  const { user, logout } = useAuth()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sn_sidebar') === 'collapsed')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('sn_theme')
    if (saved) return saved === 'dark'
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('sn_theme', dark ? 'dark' : 'light')
  }, [dark])

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      localStorage.setItem('sn_sidebar', c ? 'expanded' : 'collapsed')
      return !c
    })
  }

  return (
    <div className="flex h-screen bg-cream-50 text-stone-900 dark:bg-pine-950 dark:text-stone-200">
      {/* Desktop sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-white/10 bg-pine-950 transition-all duration-200 md:block ${
          collapsed ? 'w-[68px]' : 'w-60'
        }`}
      >
        <SidebarContent collapsed={collapsed} onLogout={logout} />
      </aside>

      {/* Mobile sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-pine-950">
            <button
              className="absolute right-2 top-4 rounded-lg p-1.5 text-pine-200 hover:bg-pine-800"
              onClick={() => setMobileOpen(false)}
            >
              <X size={18} />
            </button>
            <SidebarContent collapsed={false} onNavigate={() => setMobileOpen(false)} onLogout={logout} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="flex items-center gap-3 border-b border-pine-950/10 bg-white/80 px-4 py-3 backdrop-blur dark:border-white/10 dark:bg-pine-950/70">
          <button
            className="rounded-lg p-2 text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-pine-800 md:hidden"
            onClick={() => setMobileOpen(true)}
          >
            <ClipboardList size={20} />
          </button>
          <div className="min-w-0 flex-1" />
          <button
            onClick={() => setDark((d) => !d)}
            className="rounded-lg p-2 text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-pine-800"
            title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button
            onClick={toggleCollapsed}
            className="hidden rounded-lg p-2 text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-pine-800 md:block"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </header>

        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
