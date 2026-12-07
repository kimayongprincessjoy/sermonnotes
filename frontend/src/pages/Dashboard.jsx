import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BookMarked, Clock, Disc3, FileText, Library, Mic, NotebookPen, Play,
} from 'lucide-react'
import { api } from '../api'
import { useAuth } from '../auth'
import { Badge, Button, Card, EmptyState, Spinner, StatCard, formatDate, formatDateTime, formatDuration } from '../components/ui'

const VERSES = [
  '"For I know the plans I have for you," declares the LORD, "plans to prosper you and not to harm you, plans to give you hope and a future." — Jeremiah 29:11',
  '"Trust in the LORD with all your heart and lean not on your own understanding; in all your ways submit to him, and he will make your paths straight." — Proverbs 3:5-6',
  '"Be still, and know that I am God." — Psalm 46:10',
  '"I can do all this through him who gives me strength." — Philippians 4:13',
  '"The LORD is my shepherd, I lack nothing." — Psalm 23:1',
  '"Let the word of Christ dwell in you richly." — Colossians 3:16',
]

export default function Dashboard() {
  const { user } = useAuth()
  const [sermons, setSermons] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const verse = VERSES[new Date().getDate() % VERSES.length]

  useEffect(() => {
    Promise.all([api.listSermons({ sort: 'newest' }), api.reports().catch(() => null)])
      .then(([s, r]) => { setSermons(s.slice(0, 5)); setStats(r) })
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return <div className="flex h-64 items-center justify-center"><Spinner className="h-10 w-10" /></div>
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">
      {/* Welcome */}
      <Card className="bg-gradient-to-br from-pine-950 to-pine-800 p-6 text-white md:p-8">
        <p className="text-sm text-emerald-300">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        <h2 className="mt-1 text-2xl font-bold md:text-3xl">Welcome back, {user?.name?.split(' ')[0]}</h2>
        <p className="mt-3 max-w-2xl text-sm italic text-pine-200">{verse}</p>
        <Link to="/record" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white shadow hover:bg-emerald-400">
          <Mic size={18} /> Start Recording
        </Link>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Library} label="Total Sermons" value={stats?.total_sermons ?? 0} />
        <StatCard icon={Clock} label="Recording Hours" value={stats ? `${stats.total_hours}h` : '0h'} />
        <StatCard icon={FileText} label="Transcriptions" value={stats?.total_transcriptions ?? 0} />
        <StatCard icon={NotebookPen} label="Saved Notes" value={stats?.total_notes ?? 0} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent sermons */}
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4 dark:border-pine-800">
            <h3 className="font-semibold text-stone-900 dark:text-white">Recent Sermons</h3>
            <Link to="/library" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">View all</Link>
          </div>
          {sermons.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Disc3}
                title="No sermons yet"
                hint="Record your first sermon to see it here."
                action={<Link to="/record"><Button><Mic size={16} /> Record Sermon</Button></Link>}
              />
            </div>
          ) : (
            <ul className="divide-y divide-stone-100 dark:divide-pine-800">
              {sermons.map((s) => (
                <li key={s.id} className="flex items-center gap-4 px-5 py-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                    <Play size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link to={`/sermons/${s.id}`} className="block truncate font-medium text-stone-900 hover:text-emerald-700 dark:text-white dark:hover:text-emerald-300">
                      {s.title}
                    </Link>
                    <div className="truncate text-xs text-stone-500 dark:text-stone-400">
                      {s.preacher || 'Unknown preacher'} · {formatDate(s.service_date)} · {formatDuration(s.duration_seconds)}
                    </div>
                  </div>
                  <Badge tone={s.segment_count > 0 ? 'green' : 'gray'}>
                    {s.segment_count > 0 ? 'Transcribed' : 'No transcript'}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Quick actions */}
        <div className="space-y-4">
          <Card className="p-5">
            <h3 className="mb-3 font-semibold text-stone-900 dark:text-white">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-3">
              {[
                { to: '/record', label: 'New Recording', icon: Mic },
                { to: '/library', label: 'Sermons', icon: Library },
                { to: '/notes', label: 'My Notes', icon: NotebookPen },
                { to: '/bible', label: 'Bible', icon: BookMarked },
              ].map(({ to, label, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  className="flex flex-col items-center gap-2 rounded-xl border border-stone-200 p-4 text-center text-sm font-medium text-stone-700 transition hover:border-emerald-500 hover:bg-emerald-50 dark:border-pine-800 dark:text-stone-200 dark:hover:bg-pine-800/50"
                >
                  <Icon size={20} className="text-emerald-700 dark:text-emerald-400" />
                  {label}
                </Link>
              ))}
            </div>
          </Card>
          <Card className="p-5">
            <h3 className="mb-2 font-semibold text-stone-900 dark:text-white">Recording Tip</h3>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              Place your device near the speaker (not too close) for the clearest transcription. You can pause anytime — nothing is lost.
            </p>
            <p className="mt-2 text-xs text-stone-400">Last sync: {formatDateTime(new Date().toISOString())}</p>
          </Card>
        </div>
      </div>
    </div>
  )
}
