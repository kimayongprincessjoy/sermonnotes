import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Heart, Plus, Trash2 } from 'lucide-react'
import { api } from '../api'
import { Badge, Button, Card, EmptyState, Input, Modal, Select, Spinner, Textarea, formatDateTime } from '../components/ui'

export default function Reflections() {
  const [notes, setNotes] = useState([])
  const [sermons, setSermons] = useState({})
  const [loading, setLoading] = useState(true)
  const [showNew, setShowNew] = useState(false)
  const [form, setForm] = useState({ sermon_id: '', title: '', content: '' })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [ns, ss] = await Promise.all([api.listNotes({ kind: 'reflection' }), api.listSermons()])
      setNotes(ns)
      setSermons(Object.fromEntries(ss.map((s) => [s.id, s])))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const create = async () => {
    if (!form.sermon_id || !form.content.trim()) return
    await api.createNote(form.sermon_id, { kind: 'reflection', title: form.title, content: form.content })
    setShowNew(false)
    setForm({ sermon_id: '', title: '', content: '' })
    load()
  }

  const remove = async (id) => { await api.deleteNote(id); load() }

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-stone-900 dark:text-white">My Reflections</h2>
          <p className="text-sm text-stone-500 dark:text-stone-400">What you learned and how to apply the message in daily life</p>
        </div>
        <Button onClick={() => setShowNew(true)}><Plus size={16} /> New Reflection</Button>
      </div>

      {loading ? (
        <div className="flex h-48 items-center justify-center"><Spinner className="h-10 w-10" /></div>
      ) : notes.length === 0 ? (
        <EmptyState icon={Heart} title="No reflections yet" hint="After a sermon, write down what God is speaking to you and how you'll apply it." />
      ) : (
        <div className="space-y-4">
          {notes.map((n) => {
            const s = sermons[n.sermon_id]
            return (
              <Card key={n.id} className="border-l-4 border-l-amber-400 p-5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div>
                    <Badge tone="amber">Reflection</Badge>
                    {n.title && <span className="ml-2 font-medium text-stone-900 dark:text-white">{n.title}</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-stone-400">{formatDateTime(n.updated_at)}</span>
                    <button className="rounded p-1 text-stone-400 hover:text-red-500" onClick={() => remove(n.id)}><Trash2 size={14} /></button>
                  </div>
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-stone-700 dark:text-stone-300">{n.content}</p>
                {s && (
                  <Link to={`/sermons/${s.id}`} className="mt-3 inline-block text-xs text-emerald-700 hover:underline dark:text-emerald-400">
                    ← {s.title}
                  </Link>
                )}
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={showNew} onClose={() => setShowNew(false)} title="New Reflection">
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-300">Sermon</label>
            <Select value={form.sermon_id} onChange={(e) => setForm((f) => ({ ...f, sermon_id: e.target.value }))}>
              <option value="">Select a sermon…</option>
              {Object.values(sermons).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-300">Title</label>
            <Input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="e.g. Applying forgiveness this week" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-300">What did you learn? How will you apply it?</label>
            <Textarea rows={6} value={form.content} onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))} />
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
