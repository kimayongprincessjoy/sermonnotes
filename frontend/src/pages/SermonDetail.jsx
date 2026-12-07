import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  Archive, ArchiveRestore, BookmarkPlus, Check, Copy, Download,
  FileText, Loader2, Pencil, Plus, RefreshCw, Search, Sparkles,
  Trash2, X,
} from 'lucide-react'
import { api } from '../api'
import {
  Badge, Button, Card, EmptyState, Input, Label, Select, Spinner,
  Textarea, formatDate, formatDateTime, formatDuration,
} from '../components/ui'

function fmtMs(ms) {
  const s = Math.floor((ms || 0) / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

const TABS = [
  { id: 'transcript', label: 'Transcript' },
  { id: 'notes', label: 'Notes' },
  { id: 'insights', label: 'Insights' },
  { id: 'bible', label: 'Bible References' },
]

export default function SermonDetail() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const [sermon, setSermon] = useState(null)
  const [segments, setSegments] = useState([])
  const [notes, setNotes] = useState([])
  const [bookmarks, setBookmarks] = useState([])
  const [refs, setRefs] = useState([])
  const [insights, setInsights] = useState(null)
  const [tab, setTab] = useState(params.get('tab') || 'transcript')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [editingSeg, setEditingSeg] = useState(null)
  const [editText, setEditText] = useState('')
  const [audioTime, setAudioTime] = useState(0)
  const [aiBusy, setAiBusy] = useState(false)
  const [aiError, setAiError] = useState('')
  const [insightsEdit, setInsightsEdit] = useState(false)
  const [insightsForm, setInsightsForm] = useState({})
  const [refForm, setRefForm] = useState({ book: '', chapter: '', verse_start: 1, verse_end: 1, note: '' })
  const [showRefForm, setShowRefForm] = useState(false)
  const [books, setBooks] = useState([])
  const [noteForm, setNoteForm] = useState({ kind: 'note', title: '', content: '' })
  const [bmForm, setBmForm] = useState({ label: 'Important Teaching', comment: '' })
  const audioRef = useRef(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [s, segs, ns, bms, rfs] = await Promise.all([
        api.getSermon(id), api.getSegments(id), api.listSermonNotes(id),
        api.listSermonBookmarks(id), api.listReferences(id),
      ])
      setSermon(s); setSegments(segs); setNotes(ns); setBookmarks(bms); setRefs(rfs)
      api.getInsights(id).then(setInsights).catch(() => setInsights(null))
      api.bibleBooks().then(setBooks).catch(() => {})
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { load() }, [load])

  const seek = (ms) => {
    if (audioRef.current) {
      audioRef.current.currentTime = (ms || 0) / 1000
      audioRef.current.play().catch(() => {})
    }
  }

  // ---- transcript ----
  const filteredSegments = useMemo(() => {
    if (!search.trim()) return segments
    const q = search.toLowerCase()
    return segments.filter((s) => s.text.toLowerCase().includes(q))
  }, [segments, search])

  const fullText = useMemo(() => segments.map((s) => s.text).join(' '), [segments])

  const copyTranscript = () => navigator.clipboard.writeText(fullText)

  const downloadTxt = () => {
    const blob = new Blob([fullText], { type: 'text/plain' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${sermon?.title || 'sermon'}-transcript.txt`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const saveSegmentEdit = async () => {
    await api.updateSegment(editingSeg.id, { text: editText })
    setSegments((ss) => ss.map((s) => (s.id === editingSeg.id ? { ...s, text: editText } : s)))
    setEditingSeg(null)
  }

  const deleteSegment = async (seg) => {
    await api.deleteSegment(seg.id)
    setSegments((ss) => ss.filter((s) => s.id !== seg.id))
  }

  // ---- notes ----
  const addNote = async () => {
    if (!noteForm.content.trim()) return
    const n = await api.createNote(id, noteForm)
    setNotes((ns) => [...ns, n])
    setNoteForm({ kind: 'note', title: '', content: '' })
  }
  const deleteNote = async (nid) => { await api.deleteNote(nid); setNotes((ns) => ns.filter((n) => n.id !== nid)) }

  // ---- bookmarks ----
  const addBookmark = async () => {
    const bm = await api.createBookmark(id, {
      timestamp_ms: Math.round((audioRef.current?.currentTime || 0) * 1000),
      label: bmForm.label, comment: bmForm.comment,
    })
    setBookmarks((bs) => [...bs, bm].sort((a, b) => a.timestamp_ms - b.timestamp_ms))
    setBmForm({ label: 'Important Teaching', comment: '' })
  }
  const deleteBookmark = async (bid) => { await api.deleteBookmark(bid); setBookmarks((bs) => bs.filter((b) => b.id !== bid)) }

  // ---- insights ----
  const generateInsights = async () => {
    setAiBusy(true); setAiError('')
    try {
      const res = await api.generateInsights(id)
      setInsights(res)
    } catch (e) {
      setAiError(e.message)
    } finally {
      setAiBusy(false)
    }
  }

  const startEditInsights = () => {
    setInsightsForm(JSON.parse(JSON.stringify(insights?.payload || {})))
    setInsightsEdit(true)
  }
  const saveInsights = async () => {
    const res = await api.updateInsights(id, insightsForm)
    setInsights(res)
    setInsightsEdit(false)
  }

  // ---- bible refs ----
  const detectRefs = async () => {
    const r = await api.detectReferences(id)
    setRefs(r)
  }
  const addRef = async () => {
    const r = await api.createReference(id, {
      book: refForm.book, chapter: parseInt(refForm.chapter) || 1,
      verse_start: parseInt(refForm.verse_start) || 1,
      verse_end: parseInt(refForm.verse_end) || parseInt(refForm.verse_start) || 1,
      note: refForm.note,
    })
    setRefs((rs) => [...rs, r])
    setShowRefForm(false)
    setRefForm({ book: '', chapter: '', verse_start: 1, verse_end: 1, note: '' })
  }
  const deleteRef = async (rid) => { await api.deleteReference(rid); setRefs((rs) => rs.filter((r) => r.id !== rid)) }

  const toggleArchive = async () => {
    await api.updateSermon(id, { archived: !sermon.archived })
    setSermon({ ...sermon, archived: !sermon.archived })
  }

  if (loading) {
    return <div className="flex h-64 items-center justify-center"><Spinner className="h-10 w-10" /></div>
  }
  if (error || !sermon) {
    return <div className="p-8"><EmptyState icon={FileText} title="Sermon not found" hint={error} /></div>
  }

  const p = insights?.payload || {}
  const arr = (v) => (Array.isArray(v) ? v : [])

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-8">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold text-stone-900 dark:text-white">{sermon.title}</h2>
            {sermon.archived && <Badge tone="amber">Archived</Badge>}
          </div>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            {sermon.preacher || 'Unknown preacher'}{sermon.location ? ` · ${sermon.location}` : ''} · {formatDate(sermon.service_date)} · {sermon.service_type} · {formatDuration(sermon.duration_seconds)}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={toggleArchive}>
            {sermon.archived ? <ArchiveRestore size={15} /> : <Archive size={15} />}
            {sermon.archived ? 'Unarchive' : 'Archive'}
          </Button>
        </div>
      </div>

      {/* Player */}
      {sermon.has_audio && (
        <Card className="p-4">
          <audio
            ref={audioRef}
            src={api.audioUrl(id)}
            controls
            className="w-full"
            onTimeUpdate={(e) => setAudioTime(e.target.currentTime)}
          />
        </Card>
      )}

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-stone-200 dark:border-pine-800">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => { setTab(t.id); setParams({ tab: t.id }) }}
            className={`whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium transition ${
              tab === t.id
                ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                : 'border-transparent text-stone-500 hover:text-stone-800 dark:text-stone-400'
            }`}
          >
            {t.label}
            {t.id === 'transcript' && segments.length > 0 && <span className="ml-1 text-xs">({segments.length})</span>}
            {t.id === 'notes' && notes.length > 0 && <span className="ml-1 text-xs">({notes.length})</span>}
            {t.id === 'bible' && refs.length > 0 && <span className="ml-1 text-xs">({refs.length})</span>}
          </button>
        ))}
      </div>

      {/* TRANSCRIPT TAB */}
      {tab === 'transcript' && (
        <Card className="p-5">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <Input className="pl-9" placeholder="Search transcript…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Button variant="secondary" onClick={copyTranscript} disabled={!fullText}><Copy size={15} /> Copy</Button>
            <Button variant="secondary" onClick={downloadTxt} disabled={!fullText}><Download size={15} /> TXT</Button>
          </div>

          {segments.length === 0 ? (
            <EmptyState icon={FileText} title="No transcription yet" hint="This sermon has no transcript. If you recorded with live transcription enabled, segments will appear here." />
          ) : (
            <div className="max-h-[65vh] space-y-3 overflow-y-auto pr-1">
              {filteredSegments.map((seg) => (
                <div key={seg.id} className="group rounded-xl p-2 transition hover:bg-stone-50 dark:hover:bg-pine-950/60">
                  {editingSeg?.id === seg.id ? (
                    <div className="space-y-2">
                      <Textarea rows={3} value={editText} onChange={(e) => setEditText(e.target.value)} />
                      <div className="flex gap-2">
                        <Button className="!px-3 !py-1 text-xs" onClick={saveSegmentEdit}><Check size={13} /> Save</Button>
                        <Button variant="secondary" className="!px-3 !py-1 text-xs" onClick={() => setEditingSeg(null)}><X size={13} /> Cancel</Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex gap-3">
                      <button
                        onClick={() => seek(seg.start_ms)}
                        className="mt-0.5 shrink-0 font-mono text-xs text-emerald-700 hover:underline dark:text-emerald-400"
                        title="Play from this point"
                      >
                        {fmtMs(seg.start_ms)}
                      </button>
                      <p className="flex-1 text-[15px] leading-relaxed text-stone-800 dark:text-stone-200">
                        {highlight(seg.text, search)}
                      </p>
                      <div className="hidden shrink-0 gap-1 opacity-0 transition group-hover:opacity-100 sm:flex">
                        <button className="rounded p-1 text-stone-400 hover:bg-stone-200 hover:text-stone-700 dark:hover:bg-pine-800"
                          onClick={() => { setEditingSeg(seg); setEditText(seg.text) }} title="Edit">
                          <Pencil size={14} />
                        </button>
                        <button className="rounded p-1 text-stone-400 hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-500/15"
                          onClick={() => deleteSegment(seg)} title="Delete">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* NOTES TAB */}
      {tab === 'notes' && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-1">
            <h3 className="mb-3 font-semibold text-stone-900 dark:text-white">Add Note</h3>
            <div className="space-y-3">
              <div>
                <Label>Type</Label>
                <Select value={noteForm.kind} onChange={(e) => setNoteForm((f) => ({ ...f, kind: e.target.value }))}>
                  <option value="note">Note</option>
                  <option value="reflection">Reflection</option>
                </Select>
              </div>
              <div>
                <Label>Title (optional)</Label>
                <Input value={noteForm.title} onChange={(e) => setNoteForm((f) => ({ ...f, title: e.target.value }))} />
              </div>
              <div>
                <Label>Content</Label>
                <Textarea rows={5} value={noteForm.content} onChange={(e) => setNoteForm((f) => ({ ...f, content: e.target.value }))} placeholder="Write your thoughts…" />
              </div>
              <Button className="w-full" onClick={addNote} disabled={!noteForm.content.trim()}><Plus size={15} /> Save Note</Button>
            </div>
          </Card>
          <Card className="p-5 lg:col-span-2">
            <h3 className="mb-3 font-semibold text-stone-900 dark:text-white">Notes ({notes.length})</h3>
            {notes.length === 0 ? (
              <p className="text-sm text-stone-400">No notes yet for this sermon.</p>
            ) : (
              <ul className="space-y-3">
                {notes.map((n) => (
                  <li key={n.id} className="rounded-xl border border-stone-200 p-4 dark:border-pine-800">
                    <div className="mb-1 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Badge tone={n.kind === 'reflection' ? 'amber' : 'green'}>{n.kind === 'reflection' ? 'Reflection' : 'Note'}</Badge>
                        {n.title && <span className="text-sm font-medium text-stone-900 dark:text-white">{n.title}</span>}
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-stone-400">{formatDateTime(n.updated_at)}</span>
                        <button className="rounded p-1 text-stone-400 hover:text-red-500" onClick={() => deleteNote(n.id)}><Trash2 size={14} /></button>
                      </div>
                    </div>
                    <p className="whitespace-pre-wrap text-sm text-stone-700 dark:text-stone-300">{n.content}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {/* INSIGHTS TAB */}
      {tab === 'insights' && (
        <Card className="p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold text-stone-900 dark:text-white">AI Sermon Insights</h3>
              {insights && <p className="text-xs text-stone-400">Generated by {insights.provider} · {formatDateTime(insights.generated_at)}</p>}
            </div>
            <div className="flex gap-2">
              {insights && !insightsEdit && <Button variant="secondary" onClick={startEditInsights}><Pencil size={15} /> Edit</Button>}
              <Button onClick={generateInsights} disabled={aiBusy}>
                {aiBusy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                {insights ? 'Regenerate' : 'Generate Sermon Insights'}
              </Button>
            </div>
          </div>

          {aiError && <div className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">{aiError}</div>}

          {!insights && !aiBusy && (
            <EmptyState icon={Sparkles} title="No insights yet" hint="Generate AI-powered insights from this sermon's transcription. Requires an OpenAI or Anthropic API key configured on the server." />
          )}

          {insightsEdit ? (
            <div className="space-y-3">
              {Object.entries(insightsForm).map(([key, value]) => (
                <div key={key}>
                  <Label>{key.replace(/_/g, ' ')}</Label>
                  {Array.isArray(value) ? (
                    <Textarea
                      rows={Math.min(8, value.length + 1)}
                      value={value.map((v) => typeof v === 'string' ? v : JSON.stringify(v)).join('\n')}
                      onChange={(e) => setInsightsForm((f) => ({
                        ...f,
                        [key]: e.target.value.split('\n').filter(Boolean).map((line) => {
                          try { return JSON.parse(line) } catch { return line }
                        }),
                      }))}
                    />
                  ) : (
                    <Textarea rows={3} value={value} onChange={(e) => setInsightsForm((f) => ({ ...f, [key]: e.target.value }))} />
                  )}
                </div>
              ))}
              <div className="flex gap-2">
                <Button onClick={saveInsights}>Save</Button>
                <Button variant="secondary" onClick={() => setInsightsEdit(false)}>Cancel</Button>
              </div>
            </div>
          ) : insights && (
            <div className="space-y-5">
              {p.suggested_title && (
                <div className="rounded-xl bg-emerald-50 p-4 dark:bg-emerald-500/10">
                  <div className="text-xs font-semibold uppercase text-emerald-700 dark:text-emerald-400">Suggested Title</div>
                  <div className="text-lg font-semibold text-stone-900 dark:text-white">{p.suggested_title}</div>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                {p.main_topic && <InsightField label="Main Topic" value={p.main_topic} />}
                {p.central_message && <InsightField label="Central Message" value={p.central_message} />}
              </div>
              <InsightList label="Sermon Points" items={arr(p.sermon_points)} />
              <InsightList label="Key Lessons" items={arr(p.key_lessons)} />
              {arr(p.bible_verses_mentioned).length > 0 && (
                <div>
                  <div className="mb-2 text-sm font-semibold text-stone-900 dark:text-white">Bible Verses Mentioned</div>
                  <ul className="space-y-1">
                    {arr(p.bible_verses_mentioned).map((v, i) => (
                      <li key={i} className="text-sm text-stone-700 dark:text-stone-300">
                        <Badge tone="green">{typeof v === 'string' ? v : v.reference}</Badge>
                        {v.note && <span className="ml-2 text-stone-500">{v.note}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {arr(p.related_verses).length > 0 && (
                <div>
                  <div className="mb-2 text-sm font-semibold text-stone-900 dark:text-white">Related Verses (suggested)</div>
                  <ul className="space-y-1">
                    {arr(p.related_verses).map((v, i) => (
                      <li key={i} className="text-sm text-stone-700 dark:text-stone-300">
                        <Badge tone="gray">{typeof v === 'string' ? v : v.reference}</Badge>
                        {v.why && <span className="ml-2 text-stone-500">{v.why}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <InsightList label="Key Quotes" items={arr(p.key_quotes)} quote />
              <InsightList label="Practical Applications" items={arr(p.practical_applications)} />
              <InsightList label="Reflection Questions" items={arr(p.reflection_questions)} />
              {p.summary && (
                <div>
                  <div className="mb-2 text-sm font-semibold text-stone-900 dark:text-white">Summary</div>
                  <p className="text-sm leading-relaxed text-stone-700 dark:text-stone-300">{p.summary}</p>
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {/* BIBLE TAB */}
      {tab === 'bible' && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-2">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold text-stone-900 dark:text-white">References ({refs.length})</h3>
              <div className="flex gap-2">
                <Button variant="secondary" className="!px-3 !py-1.5 text-xs" onClick={detectRefs}>
                  <RefreshCw size={13} /> Detect in transcript
                </Button>
                <Button className="!px-3 !py-1.5 text-xs" onClick={() => setShowRefForm((v) => !v)}><Plus size={13} /> Add</Button>
              </div>
            </div>
            {showRefForm && (
              <div className="mb-4 grid gap-2 rounded-xl bg-stone-50 p-3 dark:bg-pine-950 sm:grid-cols-5">
                <Select value={refForm.book} onChange={(e) => setRefForm((f) => ({ ...f, book: e.target.value }))}>
                  <option value="">Book…</option>
                  {books.map((b) => <option key={b.name} value={b.name}>{b.name}</option>)}
                </Select>
                <Input type="number" min={1} placeholder="Chapter" value={refForm.chapter} onChange={(e) => setRefForm((f) => ({ ...f, chapter: e.target.value }))} />
                <Input type="number" min={1} placeholder="v." value={refForm.verse_start} onChange={(e) => setRefForm((f) => ({ ...f, verse_start: e.target.value }))} />
                <Input type="number" min={1} placeholder="to v." value={refForm.verse_end} onChange={(e) => setRefForm((f) => ({ ...f, verse_end: e.target.value }))} />
                <div className="flex gap-2">
                  <Input placeholder="Note" value={refForm.note} onChange={(e) => setRefForm((f) => ({ ...f, note: e.target.value }))} />
                  <Button className="!px-3" onClick={addRef} disabled={!refForm.book}>+</Button>
                </div>
              </div>
            )}
            {refs.length === 0 ? (
              <p className="text-sm text-stone-400">No Bible references attached. Use "Detect in transcript" to scan for explicit citations.</p>
            ) : (
              <ul className="space-y-2">
                {refs.map((r) => (
                  <li key={r.id} className="flex items-center justify-between rounded-xl border border-stone-200 px-4 py-2.5 dark:border-pine-800">
                    <div>
                      <Link to={`/bible?book=${encodeURIComponent(r.book)}&chapter=${r.chapter}`} className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">
                        {r.book} {r.chapter}:{r.verse_start}{r.verse_end !== r.verse_start ? `-${r.verse_end}` : ''}
                      </Link>
                      {r.detected && <Badge tone="gray" >detected</Badge>}
                      {r.note && <span className="ml-2 text-xs text-stone-500">{r.note.slice(0, 80)}</span>}
                    </div>
                    <button className="rounded p-1 text-stone-400 hover:text-red-500" onClick={() => deleteRef(r.id)}><Trash2 size={14} /></button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <h3 className="mb-3 flex items-center gap-2 font-semibold text-stone-900 dark:text-white">
              <BookmarkPlus size={16} /> Bookmarks ({bookmarks.length})
            </h3>
            {bookmarks.length === 0 ? (
              <p className="text-sm text-stone-400">No bookmarks. Add one to jump to key moments.</p>
            ) : (
              <ul className="space-y-2">
                {bookmarks.map((b) => (
                  <li key={b.id} className="flex items-center gap-2 rounded-xl border border-stone-200 px-3 py-2 dark:border-pine-800">
                    <button onClick={() => seek(b.timestamp_ms)} className="font-mono text-xs text-emerald-700 hover:underline dark:text-emerald-400">
                      {fmtMs(b.timestamp_ms)}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-stone-700 dark:text-stone-200">{b.label}</div>
                      {b.comment && <div className="truncate text-xs text-stone-400">{b.comment}</div>}
                    </div>
                    <button className="rounded p-1 text-stone-400 hover:text-red-500" onClick={() => deleteBookmark(b.id)}><Trash2 size={13} /></button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 space-y-2 border-t border-stone-200 pt-3 dark:border-pine-800">
              <Select value={bmForm.label} onChange={(e) => setBmForm((f) => ({ ...f, label: e.target.value }))}>
                {['Important Teaching', 'Bible Verse Mentioned', 'Powerful Message', 'Personal Reminder', 'Key Sermon Point'].map((l) => <option key={l}>{l}</option>)}
              </Select>
              <Input placeholder="Comment (optional)" value={bmForm.comment} onChange={(e) => setBmForm((f) => ({ ...f, comment: e.target.value }))} />
              <Button variant="secondary" className="w-full" onClick={addBookmark}>
                <BookmarkPlus size={14} /> Bookmark at {fmtMs(audioTime * 1000)}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}

function highlight(text, query) {
  if (!query?.trim()) return text
  const idx = text.toLowerCase().indexOf(query.toLowerCase())
  if (idx === -1) return text
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded bg-amber-200 px-0.5 dark:bg-amber-500/40">{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  )
}

function InsightField({ label, value }) {
  return (
    <div className="rounded-xl border border-stone-200 p-4 dark:border-pine-800">
      <div className="mb-1 text-xs font-semibold uppercase text-stone-400">{label}</div>
      <p className="text-sm text-stone-700 dark:text-stone-300">{value}</p>
    </div>
  )
}

function InsightList({ label, items, quote }) {
  if (!items.length) return null
  return (
    <div>
      <div className="mb-2 text-sm font-semibold text-stone-900 dark:text-white">{label}</div>
      <ul className="list-disc space-y-1 pl-5">
        {items.map((item, i) => (
          <li key={i} className={`text-sm ${quote ? 'italic text-stone-600 dark:text-stone-300' : 'text-stone-700 dark:text-stone-300'}`}>
            {typeof item === 'string' ? item : item.reference || JSON.stringify(item)}
            {item.note ? <span className="ml-1 text-xs text-stone-400">— {item.note}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  )
}
