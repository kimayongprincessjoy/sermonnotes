import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts'
import { api } from '../api'
import { Card, Spinner, StatCard, formatDate, formatDuration } from '../components/ui'
import { Clock, Disc3, FileText, NotebookPen } from 'lucide-react'

const COLORS = ['#d97706', '#f59e0b', '#b45309', '#fbbf24', '#92400e', '#78350f', '#4338ca', '#6366f1', '#312e81', '#a5b4fc']

export default function Reports() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.reports().then(setData).finally(() => setLoading(false))
  }, [])

  if (loading) {
    return <div className="flex h-64 items-center justify-center"><Spinner className="h-10 w-10" /></div>
  }
  if (!data) return null

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">
      <h2 className="text-2xl font-bold text-stone-900 dark:text-white">Reports & Statistics</h2>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Disc3} label="Total Sermons" value={data.total_sermons} />
        <StatCard icon={Clock} label="Hours Recorded" value={`${data.total_hours}h`} />
        <StatCard icon={FileText} label="Transcriptions" value={data.total_transcriptions} />
        <StatCard icon={NotebookPen} label="Notes" value={data.total_notes} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="mb-4 font-semibold text-stone-900 dark:text-white">Sermons per Month</h3>
          {data.monthly_sermons.length === 0 ? (
            <p className="text-sm text-stone-400">No data yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={data.monthly_sermons}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e4ee" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#d97706" radius={[6, 6, 0, 0]} name="Sermons" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card className="p-5">
          <h3 className="mb-4 font-semibold text-stone-900 dark:text-white">Most Mentioned Bible Books</h3>
          {data.top_bible_books.length === 0 ? (
            <p className="text-sm text-stone-400">No Bible references detected yet. Run "Detect in transcript" on a sermon.</p>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={data.top_bible_books} dataKey="count" nameKey="book" innerRadius={50} outerRadius={80} paddingAngle={2}>
                    {data.top_bible_books.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <ul className="mt-2 space-y-1">
                {data.top_bible_books.map((b, i) => (
                  <li key={b.book} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-stone-700 dark:text-stone-300">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                      {b.book}
                    </span>
                    <span className="text-stone-400">{b.count}×</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>

      <Card className="p-5">
        <h3 className="mb-4 font-semibold text-stone-900 dark:text-white">Recording History</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-left text-xs uppercase text-stone-400 dark:border-pine-800">
                <th className="pb-2 pr-4">Sermon</th>
                <th className="pb-2 pr-4">Preacher</th>
                <th className="pb-2 pr-4">Date</th>
                <th className="pb-2 pr-4">Duration</th>
                <th className="pb-2 pr-4">Words</th>
              </tr>
            </thead>
            <tbody>
              {data.history.map((h) => (
                <tr key={h.id} className="border-b border-stone-100 dark:border-pine-800/60">
                  <td className="py-2.5 pr-4">
                    <Link to={`/sermons/${h.id}`} className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">{h.title}</Link>
                    {h.archived && <span className="ml-2 text-xs text-amber-600">(archived)</span>}
                  </td>
                  <td className="py-2.5 pr-4 text-stone-600 dark:text-stone-300">{h.preacher || '—'}</td>
                  <td className="py-2.5 pr-4 text-stone-500">{formatDate(h.service_date)}</td>
                  <td className="py-2.5 pr-4 text-stone-500">{formatDuration(h.duration_seconds)}</td>
                  <td className="py-2.5 pr-4 text-stone-500">{h.word_count.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.history.length === 0 && (
            <p className="py-6 text-center text-sm text-stone-400">No recordings yet.</p>
          )}
        </div>
      </Card>
    </div>
  )
}
