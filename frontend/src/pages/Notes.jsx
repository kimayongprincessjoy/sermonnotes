import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { NotebookPen, Plus, Search, Trash2 } from 'lucide-react'
import { api } from '../api'
import { Badge, Button, Card, EmptyState, Input, Modal, Select, Spinner, Textarea, formatDateTime } from '../components/ui'

export default function Notes() {
  const [notes, setNotes] = useState([])
  const [sermons, setSermons] = useState({})
  const [kind, setKind] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [showNew, setShowNew] = useState(false)
  const [form, setForm] = useState({ sermon_id: '', kind: 'note', title: '', content: '' })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [ns, ss] = await Promise.all([api.listNotes({ kind }), api.listSermons()])
      setNotes(ns)
      setSermons(Object.fromEntries(ss.map((s) => [s.id, s])))
    } finally {
      setLoading(false)
    }
  }, [kind])

  useEffect(() => { load() }, [load])

  const filtered = notes.filter((n) =>
    !search || n.content.toLowerCase().includes(search.toLowerCase()) || (n.title || '').toLowerCase().includes(search.toLowerCase())
  )

  const create = async () => {
    if (!form.sermon_id || !form.content.trim()) return
    await api.createNote(form.sermon_id, form)
    setShowNew(false)
    setForm({ sermon_id: '', kind: 'note', title: '', content: '' })
    load()
  }

  const remove = async (id) => { await api.deleteNote(id); load() }

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-stone-900 dark:text-white">My Notes</h2>
          <p className="text-sm text-stone-500 dark:text-stone-400">Notes and reflections across all sermons</p>
        </div>
        <Button onClick={() => setShowNew(true)}><Plus size={16} /> New Note</Button>
      </div>

      <Card className="flex gap-3 p-3">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <Input className="pl-9" placeholder="Search notes…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={kind} onChange={(e) => setKind(e.target.value)} className="w-40">
          <option value="">All types</option>
          <option value="note">Notes</option>
          <option value="reflection">Reflections</option>
        </Select>
      </Card>

      {loading ? (
        <div className="flex h-48 items-center justify-center"><Spinner className="h-10 w-10" /></div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={NotebookPen} title="No notes yet" hint="Write notes while recording or add them from a sermon's page." />
      ) : (
        <div className="space-y-3">
          {filtered.map((n) => {
            const s = sermons[n.sermon_id]
            return (
              <Card key={n.id} className="p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge tone={n.kind === 'reflection' ? 'amber' : 'green'}>{n.kind}</Badge>
                    {n.title && <span className="font-medium text-stone-900 dark:text-white">{n.title}</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-stone-400">{formatDateTime(n.updated_at)}</span>
                    <button className="rounded p-1 text-stone-400 hover:text-red-500" onClick={() => remove(n.id)}><Trash2 size={14} /></button>
                  </div>
                </div>
                <p className="whitespace-pre-wrap text-sm text-stone-700 dark:text-stone-300">{n.content}</p>
                {s && (
                  <Link to={`/sermons/${s.id}`} className="mt-2 inline-block text-xs text-emerald-700 hover:underline dark:text-emerald-400">
                    {s.title}
                  </Link>
                )}
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={showNew} onClose={() => setShowNew(false)} title="New Note">
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-300">Sermon</label>
            <Select value={form.sermon_id} onChange={(e) => setForm((f) => ({ ...f, sermon_id: e.target.value }))}>
              <option value="">Select a sermon…</option>
              {Object.values(sermons).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-300">Type</label>
            <Select value={form.kind} onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value }))}>
              <option value="note">Note</option>
              <option value="reflection">Reflection</option>
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-300">Title</label>
            <Input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-300">Content</label>
            <Textarea rows={5} value={form.content} onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setShowNew(false)}>Cancel</Button>
            <Button onClick={create} disabled={!form.sermon_id || !form.content.trim()}>Save</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
