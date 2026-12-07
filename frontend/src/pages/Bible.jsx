import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BookOpen, Heart, Search, Star, X } from 'lucide-react'
import { api } from '../api'
import { Button, Card, EmptyState, Input, Select, Spinner } from '../components/ui'

export default function Bible() {
  const [params, setParams] = useSearchParams()
  const [books, setBooks] = useState([])
  const [book, setBook] = useState(params.get('book') || 'Genesis')
  const [chapter, setChapter] = useState(parseInt(params.get('chapter') || '1'))
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [favorites, setFavorites] = useState([])
  const [showFavs, setShowFavs] = useState(false)

  useEffect(() => {
    api.bibleBooks().then(setBooks).catch(() => {})
    api.listFavorites().then(setFavorites).catch(() => {})
  }, [])

  const loadChapter = useCallback(async (b, c) => {
    setLoading(true); setError(''); setData(null); setQuery('')
    try {
      setData(await api.bibleChapter(b, c))
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (book) loadChapter(book, chapter)
  }, [book, chapter, loadChapter])

  const bookInfo = books.find((b) => b.name === book)
  const maxCh = bookInfo?.chapters || 150

  const verses = data?.verses || []
  const q = query.trim().toLowerCase()
  const visible = q ? verses.filter((v) => v.text.toLowerCase().includes(q)) : verses

  const isFav = (v) => favorites.some((f) => f.book === data?.book && f.chapter === data?.chapter && f.verse === v.verse)

  const toggleFav = async (v) => {
    if (!data) return
    const existing = favorites.find((f) => f.book === data.book && f.chapter === data.chapter && f.verse === v.verse)
    if (existing) {
      await api.removeFavorite(existing.id)
      setFavorites((fs) => fs.filter((f) => f.id !== existing.id))
    } else {
      const fav = await api.addFavorite({ book: data.book, chapter: data.chapter, verse: v.verse, text: v.text })
      setFavorites((fs) => [fav, ...fs])
    }
  }

  const goChapter = (delta) => {
    const nc = Math.min(maxCh, Math.max(1, chapter + delta))
    setChapter(nc)
    setParams({ book, chapter: String(nc) })
  }

  const onBookChange = (b) => {
    setBook(b)
    setChapter(1)
    setParams({ book: b, chapter: '1' })
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-stone-900 dark:text-white">Bible</h2>
          <p className="text-sm text-stone-500 dark:text-stone-400">King James Version</p>
        </div>
        <Button variant={showFavs ? 'primary' : 'secondary'} onClick={() => setShowFavs((v) => !v)}>
          <Heart size={15} /> Favorites ({favorites.length})
        </Button>
      </div>

      {showFavs ? (
        <Card className="p-5">
          <h3 className="mb-3 font-semibold text-stone-900 dark:text-white">Favorite Verses</h3>
          {favorites.length === 0 ? (
            <p className="text-sm text-stone-400">No favorite verses yet. Star verses while reading.</p>
          ) : (
            <ul className="space-y-3">
              {favorites.map((f) => (
                <li key={f.id} className="rounded-xl border border-stone-200 p-4 dark:border-pine-800">
                  <div className="mb-1 flex items-center justify-between">
                    <button
                      className="text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                      onClick={() => { setBook(f.book); setChapter(f.chapter); setShowFavs(false); setParams({ book: f.book, chapter: String(f.chapter) }) }}
                    >
                      {f.book} {f.chapter}:{f.verse}
                    </button>
                    <button className="text-stone-400 hover:text-red-500" onClick={() => toggleFav({ verse: f.verse })}>
                      <X size={15} />
                    </button>
                  </div>
                  <p className="text-sm italic text-stone-600 dark:text-stone-300">"{f.text}"</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : (
        <>
          {/* Selector */}
          <Card className="grid gap-3 p-4 sm:grid-cols-[1fr_120px_auto]">
            <Select value={book} onChange={(e) => onBookChange(e.target.value)}>
              {books.map((b) => <option key={b.name} value={b.name}>{b.name}</option>)}
            </Select>
            <Input type="number" min={1} max={maxCh} value={chapter} onChange={(e) => {
              const c = Math.min(maxCh, Math.max(1, parseInt(e.target.value) || 1))
              setChapter(c); setParams({ book, chapter: String(c) })
            }} />
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => goChapter(-1)} disabled={chapter <= 1}>← Prev</Button>
              <Button variant="secondary" onClick={() => goChapter(1)} disabled={chapter >= maxCh}>Next →</Button>
            </div>
          </Card>

          <Card className="p-4">
            <div className="relative mb-4">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <Input className="pl-9" placeholder={`Search within ${book} ${chapter}…`} value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>

            {loading ? (
              <div className="flex h-48 items-center justify-center"><Spinner className="h-10 w-10" /></div>
            ) : error ? (
              <EmptyState icon={BookOpen} title="Could not load chapter" hint={error} />
            ) : (
              <div className="max-h-[65vh] space-y-2 overflow-y-auto pr-1">
                <div className="mb-3 text-sm font-semibold text-stone-900 dark:text-white">
                  {data?.book} {data?.chapter} <span className="ml-1 text-xs font-normal text-stone-400">({data?.translation})</span>
                </div>
                {visible.length === 0 ? (
                  <p className="text-sm text-stone-400">No verses match "{query}".</p>
                ) : (
                  visible.map((v) => (
                    <div key={v.verse} className="group flex gap-3 rounded-lg p-2 hover:bg-stone-50 dark:hover:bg-pine-950/60">
                      <sup className="mt-1 shrink-0 font-mono text-xs text-emerald-700 dark:text-emerald-400">{v.verse}</sup>
                      <p className="flex-1 text-[15px] leading-relaxed text-stone-700 dark:text-stone-300">{v.text}</p>
                      <button
                        onClick={() => toggleFav(v)}
                        className={`mt-1 shrink-0 ${isFav(v) ? 'text-amber-500' : 'text-stone-300 opacity-0 transition group-hover:opacity-100 hover:text-amber-500 dark:text-stone-600'}`}
                        title={isFav(v) ? 'Remove favorite' : 'Save favorite'}
                      >
                        <Star size={16} fill={isFav(v) ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  )
}
