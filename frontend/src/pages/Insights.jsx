import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { api } from '../api'
import { Badge, Card, EmptyState, Spinner, formatDateTime } from '../components/ui'

export default function Insights() {
  const [sermons, setSermons] = useState([])
  const [insightMap, setInsightMap] = useState({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    (async () => {
      try {
        const ss = await api.listSermons({ sort: 'newest' })
        setSermons(ss)
        const results = await Promise.all(
          ss.slice(0, 20).map((s) => api.getInsights(s.id).then((i) => [s.id, i]).catch(() => null))
        )
        setInsightMap(Object.fromEntries(results.filter(Boolean)))
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  const withInsights = sermons.filter((s) => insightMap[s.id])

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 md:p-8">
      <div>
        <h2 className="text-2xl font-bold text-stone-900 dark:text-white">Sermon Insights</h2>
        <p className="text-sm text-stone-500 dark:text-stone-400">AI-generated summaries and study helps from your transcripts</p>
      </div>

      {loading ? (
        <div className="flex h-48 items-center justify-center"><Spinner className="h-10 w-10" /></div>
      ) : withInsights.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No insights yet"
          hint="Open a sermon and use the Insights tab to generate AI-powered sermon insights. Requires an AI API key on the server."
          action={<Link to="/library" className="text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400">Go to Sermon Library →</Link>}
        />
      ) : (
        <div className="space-y-3">
          {withInsights.map((s) => {
            const ins = insightMap[s.id]
            const p = ins?.payload || {}
            return (
              <Link key={s.id} to={`/sermons/${s.id}?tab=insights`}>
                <Card className="p-5 transition hover:border-emerald-400 hover:shadow-md">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-stone-900 dark:text-white">{p.suggested_title || s.title}</div>
                      <div className="mt-1 text-sm text-stone-500 dark:text-stone-400">{s.preacher} · {formatDateTime(ins?.generated_at)}</div>
                      {p.summary && <p className="mt-2 line-clamp-2 text-sm text-stone-600 dark:text-stone-300">{p.summary}</p>}
                    </div>
                    <Badge tone="green">{ins?.provider}</Badge>
                  </div>
                </Card>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
