import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Archive, ArchiveRestore, Disc3, Pencil, Search, Trash2 } from 'lucide-react'
import { api } from '../api'
import {
  Badge, Button, Card, EmptyState, Input, Modal, Select, Spinner,
  formatDate, formatDuration,
} from '../components/ui'

const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
]

export default function Library() {
  const [sermons, setSermons] = useState([])
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState({ q: '', preacher: '', service_type: '', sort: 'newest', archived: 'false' })
  const [editing, setEditing] = useState(null)
  const [editForm, setEditForm] = useState({})
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setSermons(await api.listSermons(filters))
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => { load() }, [load])

  const setF = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }))

  const saveEdit = async () => {
    setBusy(true)
    try {
      await api.updateSermon(editing.id, editForm)
      setEditing(null)
      load()
    } finally {
      setBusy(false)
    }
  }

  const toggleArchive = async (s) => {
    await api.updateSermon(s.id, { archived: !s.archived })
    load()
  }

  const doDelete = async () => {
    setBusy(true)
    try {
      await api.deleteSermon(deleting.id)
      setDeleting(null)
      load()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-stone-900 dark:text-white">Sermon Library</h2>
          <p className="text-sm text-stone-500 dark:text-stone-400">{sermons.length} sermon{sermons.length === 1 ? '' : 's'}</p>
        </div>
        <Link to="/record"><Button><Disc3 size={16} /> Record Sermon</Button></Link>
      </div>

      {/* Filters */}
      <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative sm:col-span-2">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <Input className="pl-9" placeholder="Search title, preacher, location…" value={filters.q} onChange={setF('q')} />
        </div>
        <Input placeholder="Preacher" value={filters.preacher} onChange={setF('preacher')} />
        <Select value={filters.service_type} onChange={setF('service_type')}>
          <option value="">All service types</option>
          {['Sunday Service', 'Bible Study', 'Midweek Service', 'Prayer Meeting', 'Conference', 'Other'].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </Select>
        <div className="flex gap-2">
          <Select value={filters.sort} onChange={setF('sort')}>
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
          <Select value={filters.archived} onChange={setF('archived')} className="w-32">
            <option value="false">Active</option>
            <option value="true">Archived</option>
            <option value="all">All</option>
          </Select>
        </div>
      </Card>

      {loading ? (
        <div className="flex h-48 items-center justify-center"><Spinner className="h-10 w-10" /></div>
      ) : sermons.length === 0 ? (
        <EmptyState icon={Disc3} title="No sermons found" hint="Try adjusting your filters, or record a new sermon." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {sermons.map((s) => (
            <Card key={s.id} className={`flex flex-col p-5 ${s.archived ? 'opacity-70' : ''}`}>
              <div className="mb-2 flex items-start justify-between gap-2">
                <Link to={`/sermons/${s.id}`} className="font-semibold text-stone-900 hover:text-emerald-700 dark:text-white dark:hover:text-emerald-300">
                  {s.title}
                </Link>
                {s.archived && <Badge tone="amber">Archived</Badge>}
              </div>
              <div className="mb-3 space-y-1 text-sm text-stone-500 dark:text-stone-400">
                <div>{s.preacher || 'Unknown preacher'}{s.location ? ` · ${s.location}` : ''}</div>
                <div>{formatDate(s.service_date)} · {s.service_type} · {formatDuration(s.duration_seconds)}</div>
                <div className="flex gap-2 pt-1">
                  <Badge tone={s.has_audio ? 'green' : 'gray'}>{s.has_audio ? 'Audio' : 'No audio'}</Badge>
                  <Badge tone={s.segment_count > 0 ? 'green' : 'gray'}>{s.segment_count} segments</Badge>
                </div>
              </div>
              <div className="mt-auto flex gap-2 border-t border-stone-100 pt-3 dark:border-pine-800">
                <Link to={`/sermons/${s.id}`} className="flex-1"><Button variant="secondary" className="w-full !py-1.5 text-xs">View</Button></Link>
                <Button variant="ghost" className="!px-2" title="Edit" onClick={() => { setEditing(s); setEditForm({ title: s.title, preacher: s.preacher, location: s.location, service_type: s.service_type }); }}>
                  <Pencil size={15} />
                </Button>
                <Button variant="ghost" className="!px-2" title={s.archived ? 'Unarchive' : 'Archive'} onClick={() => toggleArchive(s)}>
                  {s.archived ? <ArchiveRestore size={15} /> : <Archive size={15} />}
                </Button>
                <Button variant="ghost" className="!px-2 text-red-500" title="Delete" onClick={() => setDeleting(s)}>
                  <Trash2 size={15} />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Edit modal */}
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit Sermon">
        <div className="space-y-3">
          <div><label className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-300">Title</label>
            <Input value={editForm.title || ''} onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-300">Preacher</label>
              <Input value={editForm.preacher || ''} onChange={(e) => setEditForm((f) => ({ ...f, preacher: e.target.value }))} /></div>
            <div><label className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-300">Location</label>
              <Input value={editForm.location || ''} onChange={(e) => setEditForm((f) => ({ ...f, location: e.target.value }))} /></div>
          </div>
          <div><label className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-300">Service type</label>
            <Select value={editForm.service_type || ''} onChange={(e) => setEditForm((f) => ({ ...f, service_type: e.target.value }))}>
              {['Sunday Service', 'Bible Study', 'Midweek Service', 'Prayer Meeting', 'Conference', 'Other'].map((t) => <option key={t}>{t}</option>)}
            </Select></div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={saveEdit} disabled={busy}>Save</Button>
          </div>
        </div>
      </Modal>

      {/* Delete confirm */}
      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Delete Sermon?">
        <p className="text-sm text-stone-600 dark:text-stone-300">
          This will permanently delete <strong>{deleting?.title}</strong>, its audio, transcription, notes, and bookmarks. This cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleting(null)}>Cancel</Button>
          <Button variant="danger" onClick={doDelete} disabled={busy}>Delete</Button>
        </div>
      </Modal>
    </div>
  )
}
