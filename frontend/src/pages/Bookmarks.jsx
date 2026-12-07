import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, Trash2 } from 'lucide-react'
import { api } from '../api'
import { Button, Card, EmptyState, Spinner, formatDateTime } from '../components/ui'

function fmtMs(ms) {
  const s = Math.floor((ms || 0) / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export default function Bookmarks() {
  const [bookmarks, setBookmarks] = useState([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setBookmarks(await api.listBookmarks())
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const remove = async (id) => { await api.deleteBookmark(id); load() }

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 md:p-8">
      <div>
        <h2 className="text-2xl font-bold text-stone-900 dark:text-white">Bookmarks</h2>
        <p className="text-sm text-stone-500 dark:text-stone-400">Important moments across all your sermons</p>
      </div>

      {loading ? (
        <div className="flex h-48 items-center justify-center"><Spinner className="h-10 w-10" /></div>
      ) : bookmarks.length === 0 ? (
        <EmptyState icon={Bookmark} title="No bookmarks yet" hint="While recording or reviewing a sermon, mark important moments to find them quickly later." />
      ) : (
        <div className="space-y-3">
          {bookmarks.map((b) => (
            <Card key={b.id} className="flex items-center gap-4 p-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 font-mono text-xs font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                {fmtMs(b.timestamp_ms)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-medium text-stone-900 dark:text-white">{b.label}</div>
                {b.comment && <div className="truncate text-sm text-stone-500 dark:text-stone-400">{b.comment}</div>}
                <Link to={`/sermons/${b.sermon_id}?tab=transcript`} className="text-xs text-emerald-700 hover:underline dark:text-emerald-400">
                  {b.sermon_title}
                </Link>
                <span className="ml-2 text-xs text-stone-400">{formatDateTime(b.created_at)}</span>
              </div>
              <Link to={`/sermons/${b.sermon_id}`}>
                <Button variant="secondary" className="!px-3 !py-1.5 text-xs">Open</Button>
              </Link>
              <button className="rounded p-1.5 text-stone-400 hover:text-red-500" onClick={() => remove(b.id)}>
                <Trash2 size={15} />
              </button>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
