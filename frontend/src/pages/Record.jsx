import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AudioWaveform, BookmarkPlus, Check, Disc3, Loader2, Mic, Pause, Play,
  Save, Square,
} from 'lucide-react'
import { api } from '../api'
import {
  Badge, Button, Card, Input, Label, Select, Textarea, formatDuration,
} from '../components/ui'

const SERVICE_TYPES = ['Sunday Service', 'Bible Study', 'Midweek Service', 'Prayer Meeting', 'Conference', 'Other']
const BOOKMARK_LABELS = ['Important Teaching', 'Bible Verse Mentioned', 'Powerful Message', 'Personal Reminder', 'Key Sermon Point']
const FLUSH_MS = 20000
const STT_CHUNK_MS = 15000

function fmtMs(ms) {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export default function Record() {
  const [phase, setPhase] = useState('setup') // setup | recording | paused | saving | done
  const [form, setForm] = useState({
    title: '', preacher: '', location: '', service_type: 'Sunday Service',
    service_date: new Date().toISOString().slice(0, 10),
  })
  const [sermonId, setSermonId] = useState(null)
  const [elapsed, setElapsed] = useState(0)
  const [micError, setMicError] = useState('')
  const [devices, setDevices] = useState([])
  const [deviceId, setDeviceId] = useState('')
  const [engine, setEngine] = useState('checking') // checking | server | browser | none
  const [transcriptLines, setTranscriptLines] = useState([]) // {id?, text, live}
  const [interim, setInterim] = useState('')
  const [transcriptStatus, setTranscriptStatus] = useState('idle')
  const [noteText, setNoteText] = useState('')
  const [notes, setNotes] = useState([])
  const [bookmarks, setBookmarks] = useState([])
  const [bmLabel, setBmLabel] = useState(BOOKMARK_LABELS[0])
  const [bmComment, setBmComment] = useState('')
  const [showBmForm, setShowBmForm] = useState(false)
  const [error, setError] = useState('')

  const streamRef = useRef(null)
  const recorderRef = useRef(null)
  const chunksRef = useRef([])
  const sttRecorderRef = useRef(null)
  const sttTimerRef = useRef(null)
  const recognitionRef = useRef(null)
  const audioCtxRef = useRef(null)
  const analyserRef = useRef(null)
  const canvasRef = useRef(null)
  const rafRef = useRef(null)
  const startTimeRef = useRef(0)
  const pausedAccumRef = useRef(0)
  const pauseStartRef = useRef(0)
  const segStartRef = useRef(0)
  const pendingRef = useRef([]) // buffered final transcript segments
  const flushTimerRef = useRef(null)
  const phaseRef = useRef('setup')
  const sermonIdRef = useRef(null)

  phaseRef.current = phase
  sermonIdRef.current = sermonId

  // elapsed accounting: track accumulated paused ms separately
  const getElapsed = useCallback(() => {
    if (!startTimeRef.current) return 0
    const extraPause = phaseRef.current === 'paused' && pauseStartRef.current
      ? performance.now() - pauseStartRef.current : 0
    return Math.max(0, performance.now() - startTimeRef.current - pausedAccumRef.current - extraPause)
  }, [])

  // ---- waveform ----
  const drawWave = useCallback(() => {
    const canvas = canvasRef.current
    const analyser = analyserRef.current
    if (!canvas || !analyser) return
    const ctx = canvas.getContext('2d')
    const data = new Uint8Array(analyser.frequencyBinCount)
    const draw = () => {
      rafRef.current = requestAnimationFrame(draw)
      analyser.getByteFrequencyData(data)
      const { width, height } = canvas
      ctx.clearRect(0, 0, width, height)
      const bars = 48
      const step = Math.floor(data.length / bars)
      const bw = width / bars
      for (let i = 0; i < bars; i++) {
        const v = data[i * step] / 255
        const h = Math.max(3, v * height)
        const x = i * bw + bw * 0.2
        ctx.fillStyle = 'rgb(217, 119, 6)'
        ctx.beginPath()
        ctx.roundRect(x, (height - h) / 2, bw * 0.6, h, 4)
        ctx.fill()
      }
    }
    draw()
  }, [])

  // ---- live timer ----
  useEffect(() => {
    if (phase !== 'recording' && phase !== 'paused') return
    const t = setInterval(() => setElapsed(getElapsed() / 1000), 250)
    return () => clearInterval(t)
  }, [phase, getElapsed])

  // ---- devices & stt status ----
  useEffect(() => {
    navigator.mediaDevices?.enumerateDevices?.().then((ds) => {
      setDevices(ds.filter((d) => d.kind === 'audioinput'))
    }).catch(() => {})
    api.sttStatus().then((s) => setEngine(s.provider !== 'none' ? 'server' : 'browser')).catch(() => setEngine('browser'))
  }, [])

  const refreshDevices = async () => {
    try {
      const ds = await navigator.mediaDevices.enumerateDevices()
      setDevices(ds.filter((d) => d.kind === 'audioinput'))
    } catch { /* ignore */ }
  }

  // ---- transcript helpers ----
  const flushSegments = useCallback(async (final = false) => {
    const sid = sermonIdRef.current
    if (!sid || pendingRef.current.length === 0) return
    const batch = pendingRef.current.splice(0)
    try {
      await api.addSegments(sid, batch)
      setTranscriptStatus('saved')
    } catch {
      pendingRef.current.unshift(...batch) // retry next flush
      setTranscriptStatus('error')
    }
    if (final) setTranscriptStatus('idle')
  }, [])

  const pushFinal = useCallback((text) => {
    const now = getElapsed()
    const entry = {
      start_ms: Math.max(0, Math.round(segStartRef.current)),
      end_ms: Math.max(0, Math.round(now)),
      text: text.trim(),
      source: engine === 'server' ? 'server-stt' : 'webspeech',
    }
    pendingRef.current.push(entry)
    setTranscriptLines((lines) => [...lines, { text: entry.text, startMs: entry.start_ms }])
    segStartRef.current = now
  }, [engine, getElapsed])

  // ---- web speech recognition ----
  const startRecognition = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) { setTranscriptStatus('unsupported'); return }
    const rec = new SR()
    rec.continuous = true
    rec.interimResults = true
    rec.lang = 'en-US'
    rec.onresult = (e) => {
      let interimText = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (r.isFinal) pushFinal(r[0].transcript)
        else interimText += r[0].transcript
      }
      setInterim(interimText)
    }
    rec.onerror = (e) => {
      if (e.error === 'not-allowed') setTranscriptStatus('denied')
      else if (e.error !== 'no-speech' && e.error !== 'aborted') setTranscriptStatus('error')
    }
    rec.onend = () => {
      setInterim('')
      if (phaseRef.current === 'recording') {
        try { rec.start() } catch { /* already started */ }
      }
    }
    recognitionRef.current = rec
    try { rec.start() } catch { /* ignore */ }
    setTranscriptStatus('live')
  }, [pushFinal])

  const stopRecognition = useCallback(() => {
    try { recognitionRef.current?.stop() } catch { /* ignore */ }
    recognitionRef.current = null
    setInterim('')
  }, [])

  // ---- server STT chunk recorder ----
  const startSttChunker = useCallback(() => {
    if (engine !== 'server' || !streamRef.current) return
    const cycle = () => {
      if (phaseRef.current !== 'recording' || !streamRef.current) return
      const rec = new MediaRecorder(streamRef.current)
      const blobParts = []
      rec.ondataavailable = (e) => { if (e.data.size) blobParts.push(e.data) }
      rec.onstop = async () => {
        const blob = new Blob(blobParts, { type: rec.mimeType || 'audio/webm' })
        const sid = sermonIdRef.current
        if (sid && blob.size > 1000) {
          setTranscriptStatus('transcribing')
          try {
            const res = await api.transcribeChunk(sid, blob)
            if (res.text) {
              pushFinal(res.text)
              setTranscriptStatus('live')
            } else {
              setTranscriptStatus('live')
            }
          } catch (err) {
            // fall back to browser STT for this session
            setTranscriptStatus('fallback')
            if (!recognitionRef.current) startRecognition()
          }
        }
        if (phaseRef.current === 'recording') {
          sttTimerRef.current = setTimeout(cycle, 200)
        }
      }
      try {
        rec.start()
        sttTimerRef.current = setTimeout(() => {
          try { rec.state !== 'inactive' && rec.stop() } catch { /* ignore */ }
        }, STT_CHUNK_MS)
        sttRecorderRef.current = rec
      } catch { /* ignore */ }
    }
    cycle()
  }, [engine, pushFinal, startRecognition])

  const stopSttChunker = useCallback(() => {
    clearTimeout(sttTimerRef.current)
    try { sttRecorderRef.current?.state !== 'inactive' && sttRecorderRef.current?.stop() } catch { /* ignore */ }
    sttRecorderRef.current = null
  }, [])

  // ---- cleanup helpers ----
  const stopWaveform = useCallback(() => {
    cancelAnimationFrame(rafRef.current)
    audioCtxRef.current?.close().catch(() => {})
    audioCtxRef.current = null
    analyserRef.current = null
  }, [])

  const teardown = useCallback(() => {
    stopRecognition()
    stopSttChunker()
    clearInterval(flushTimerRef.current)
    try { recorderRef.current?.state !== 'inactive' && recorderRef.current?.stop() } catch { /* ignore */ }
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    stopWaveform()
  }, [stopRecognition, stopSttChunker, stopWaveform])

  useEffect(() => () => teardown(), [teardown])

  useEffect(() => {
    const handler = (e) => {
      if (phaseRef.current === 'recording' || phaseRef.current === 'paused') {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [])

  // ---- start / pause / resume / stop ----
  const start = async () => {
    setError('')
    setMicError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: deviceId ? { deviceId: { exact: deviceId } } : true,
      })
      streamRef.current = stream
      await refreshDevices()

      // create sermon record
      const sermon = await api.createSermon({
        title: form.title || 'Untitled Sermon',
        preacher: form.preacher,
        location: form.location,
        service_type: form.service_type,
        service_date: form.service_date ? new Date(form.service_date).toISOString() : undefined,
      })
      await api.updateSermon(sermon.id, { status: 'recording' })
      setSermonId(sermon.id)

      // main recorder
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus' : 'audio/webm'
      const recorder = new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 128000 })
      recorderRef.current = recorder
      recorder.ondataavailable = (e) => { if (e.data.size) chunksRef.current.push(e.data) }
      recorder.start(1000)

      // waveform
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext
        const ctx = new AudioCtx()
        const src = ctx.createMediaStreamSource(stream)
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 256
        src.connect(analyser)
        audioCtxRef.current = ctx
        analyserRef.current = analyser
        drawWave()
      } catch { /* waveform optional */ }

      // transcription engine
      segStartRef.current = 0
      if (engine === 'server') {
        setTranscriptStatus('connecting')
        startSttChunker()
      } else {
        startRecognition()
      }
      flushTimerRef.current = setInterval(() => flushSegments(), FLUSH_MS)

      startTimeRef.current = performance.now()
      pausedAccumRef.current = 0
      setPhase('recording')
    } catch (err) {
      teardown()
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setMicError('Microphone access was denied. Please allow microphone permission and try again.')
      } else {
        setError(err.message || 'Could not start recording')
      }
    }
  }

  const pause = () => {
    try { recorderRef.current?.pause() } catch { /* ignore */ }
    stopSttChunker()
    stopRecognition()
    pauseStartRef.current = performance.now()
    setPhase('paused')
  }

  const resume = () => {
    try { recorderRef.current?.resume?.() ?? recorderRef.current?.start(1000) } catch { /* ignore */ }
    pausedAccumRef.current += performance.now() - pauseStartRef.current
    pauseStartRef.current = 0
    if (engine === 'server') startSttChunker()
    else startRecognition()
    setPhase('recording')
  }

  const stop = async () => {
    setPhase('saving')
    stopSttChunker()
    stopRecognition()
    clearInterval(flushTimerRef.current)
    stopWaveform()
    const durationSec = getElapsed() / 1000
    const sid = sermonIdRef.current

    await new Promise((resolve) => {
      const rec = recorderRef.current
      if (!rec || rec.state === 'inactive') return resolve()
      rec.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' })
        chunksRef.current = []
        if (sid && blob.size > 0) {
          try { await api.uploadAudio(sid, blob) } catch { /* audio optional */ }
        }
        resolve()
      }
      try { rec.stop() } catch { resolve() }
    })

    // flush remaining transcript
    try { await flushSegments(true) } catch { /* ignore */ }
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null

    if (sid) {
      try {
        await api.updateSermon(sid, { status: 'completed', duration_seconds: durationSec })
        setPhase('done')
      } catch {
        setPhase('done')
      }
    } else {
      setPhase('done')
    }
  }

  const addBookmark = async () => {
    const sid = sermonIdRef.current
    if (!sid) return
    try {
      const bm = await api.createBookmark(sid, {
        timestamp_ms: Math.round(getElapsed()),
        label: bmLabel,
        comment: bmComment,
      })
      setBookmarks((b) => [...b, bm])
      setBmComment('')
      setShowBmForm(false)
    } catch { /* ignore */ }
  }

  const saveNote = async () => {
    const sid = sermonIdRef.current
    if (!sid || !noteText.trim()) return
    try {
      const note = await api.createNote(sid, { kind: 'note', title: '', content: noteText.trim() })
      setNotes((n) => [...n, note])
      setNoteText('')
    } catch { /* ignore */ }
  }

  // load existing notes/bookmarks when sermon created (for resume sessions)
  useEffect(() => {
    if (!sermonId) return
    api.listSermonNotes(sermonId).then(setNotes).catch(() => {})
    api.listSermonBookmarks(sermonId).then(setBookmarks).catch(() => {})
  }, [sermonId])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  // ---------- SETUP ----------
  if (phase === 'setup' || phase === 'done') {
    return (
      <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-8">
        <div>
          <h2 className="text-2xl font-bold text-stone-900 dark:text-white">Record a Sermon</h2>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Capture the preacher's voice and get a live transcription. Works best with your device near the speaker.
          </p>
        </div>

        {phase === 'done' ? (
          <Card className="p-8 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              <Check size={32} />
            </div>
            <h3 className="text-xl font-semibold text-stone-900 dark:text-white">Recording saved</h3>
            <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
              {form.title || 'Untitled Sermon'} · {formatDuration(elapsed)}
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link to={sermonId ? `/sermons/${sermonId}` : '/library'}>
                <Button><Play size={16} /> View Sermon</Button>
              </Link>
              <Button variant="secondary" onClick={() => { setPhase('setup'); setElapsed(0); setTranscriptLines([]); setBookmarks([]); setNotes([]); setSermonId(null); chunksRef.current = []; }}>
                <Disc3 size={16} /> New Recording
              </Button>
            </div>
          </Card>
        ) : (
          <Card className="p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label>Sermon title</Label>
                <Input value={form.title} onChange={set('title')} placeholder="e.g. Walking in Faith" />
              </div>
              <div>
                <Label>Preacher</Label>
                <Input value={form.preacher} onChange={set('preacher')} placeholder="Pastor's name" />
              </div>
              <div>
                <Label>Church / Location</Label>
                <Input value={form.location} onChange={set('location')} placeholder="Where recorded" />
              </div>
              <div>
                <Label>Service type</Label>
                <Select value={form.service_type} onChange={set('service_type')}>
                  {SERVICE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </Select>
              </div>
              <div>
                <Label>Date</Label>
                <Input type="date" value={form.service_date} onChange={set('service_date')} />
              </div>
              <div className="sm:col-span-2">
                <Label>Microphone</Label>
                <div className="flex gap-2">
                  <Select value={deviceId} onChange={(e) => setDeviceId(e.target.value)}>
                    <option value="">System default</option>
                    {devices.map((d, i) => (
                      <option key={d.deviceId} value={d.deviceId}>{d.label || `Microphone ${i + 1}`}</option>
                    ))}
                  </Select>
                  <Button variant="secondary" onClick={refreshDevices} title="Refresh devices">↻</Button>
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-xl bg-pine-50 px-4 py-3 text-xs text-pine-800 dark:bg-pine-950 dark:text-pine-200">
              <strong>Before you start:</strong> your browser will ask for microphone permission.
              While recording, a red indicator shows and the live timer is running.
              Transcription engine:{' '}
              {engine === 'checking' && 'checking…'}
              {engine === 'server' && 'server (Whisper/Deepgram)'}
              {engine === 'browser' && 'browser speech recognition (Chrome/Edge)'}
              {engine === 'none' && 'unavailable'}
            </div>

            {micError && <div className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{micError}</div>}
            {error && <div className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</div>}

            <Button onClick={start} className="mt-6 w-full py-3 text-base" disabled={engine === 'checking'}>
              <Mic size={20} /> Start Recording
            </Button>
          </Card>
        )}
      </div>
    )
  }

  // ---------- RECORDING / PAUSED / SAVING ----------
  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-6">
      {/* Status bar */}
      <Card className="flex flex-wrap items-center gap-4 p-4">
        <div className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium ${
          phase === 'recording' ? 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300'
          : phase === 'paused' ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
          : 'bg-stone-100 text-stone-600 dark:bg-pine-800 dark:text-stone-300'
        }`}>
          <span className={`h-2.5 w-2.5 rounded-full ${phase === 'recording' ? 'animate-pulse bg-red-500' : 'bg-amber-500'}`} />
          {phase === 'recording' ? 'Recording' : phase === 'paused' ? 'Paused' : 'Saving…'}
        </div>
        <div className="font-mono text-2xl font-bold tabular-nums text-stone-900 dark:text-white">
          {formatDuration(elapsed)}
        </div>
        <div className="ml-auto flex items-center gap-2">
          {phase === 'recording' && (
            <>
              <Button variant="secondary" onClick={pause}><Pause size={16} /> Pause</Button>
              <Button variant="danger" onClick={stop}><Square size={16} /> Stop</Button>
            </>
          )}
          {phase === 'paused' && (
            <>
              <Button onClick={resume}><Play size={16} /> Resume</Button>
              <Button variant="danger" onClick={stop}><Square size={16} /> Stop</Button>
            </>
          )}
          {phase === 'saving' && <Loader2 className="animate-spin text-emerald-600" />}
        </div>
      </Card>

      {/* Waveform */}
      <Card className="p-4">
        <div className="mb-2 flex items-center gap-2 text-sm text-stone-500 dark:text-stone-400">
          <AudioWaveform size={16} /> Live audio
        </div>
        <canvas ref={canvasRef} width={960} height={72} className="h-[72px] w-full" />
      </Card>

      <div className="grid gap-4 lg:grid-cols-5">
        {/* Transcript */}
        <Card className="flex min-h-[420px] flex-col lg:col-span-3">
          <div className="flex items-center justify-between border-b border-stone-200 px-5 py-3 dark:border-pine-800">
            <h3 className="font-semibold text-stone-900 dark:text-white">Live Transcription</h3>
            <Badge tone={transcriptStatus === 'live' ? 'green' : transcriptStatus === 'error' || transcriptStatus === 'denied' || transcriptStatus === 'unsupported' ? 'red' : 'amber'}>
              {transcriptStatus === 'live' ? '● Live'
                : transcriptStatus === 'transcribing' ? 'Transcribing…'
                : transcriptStatus === 'connecting' ? 'Connecting…'
                : transcriptStatus === 'fallback' ? 'Fallback mode'
                : transcriptStatus === 'unsupported' ? 'Unsupported browser'
                : transcriptStatus === 'denied' ? 'Mic denied'
                : transcriptStatus === 'error' ? 'Error'
                : 'Paused'}
            </Badge>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-5">
            {transcriptLines.length === 0 && !interim && (
              <p className="text-sm text-stone-400">
                {phase === 'recording'
                  ? 'Listening… recognized speech will appear here.'
                  : 'Transcript paused.'}
              </p>
            )}
            {transcriptLines.map((l, i) => (
              <p key={i} className="text-[15px] leading-relaxed text-stone-800 dark:text-stone-200">
                <span className="mr-2 font-mono text-xs text-stone-400">
                  [{fmtMs(l.startMs ?? 0)}]
                </span>
                {l.text}
              </p>
            ))}
            {interim && (
              <p className="text-[15px] italic leading-relaxed text-stone-400">{interim}</p>
            )}
          </div>
          <div className="border-t border-stone-200 px-5 py-3 text-xs text-stone-400 dark:border-pine-800">
            Transcription is saved automatically every 20 seconds.
            {transcriptStatus === 'fallback' && ' Browser transcription is being used as fallback.'}
          </div>
        </Card>

        {/* Side panel: notes + bookmarks */}
        <div className="space-y-4 lg:col-span-2">
          <Card className="p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-semibold text-stone-900 dark:text-white">Bookmarks</h3>
              <Button variant="secondary" className="!px-3 !py-1.5 text-xs" onClick={() => setShowBmForm((v) => !v)}>
                <BookmarkPlus size={14} /> Mark moment
              </Button>
            </div>
            {showBmForm && (
              <div className="mb-3 space-y-2 rounded-xl bg-stone-50 p-3 dark:bg-pine-950">
                <Select value={bmLabel} onChange={(e) => setBmLabel(e.target.value)}>
                  {BOOKMARK_LABELS.map((l) => <option key={l}>{l}</option>)}
                </Select>
                <Input value={bmComment} onChange={(e) => setBmComment(e.target.value)} placeholder="Optional comment" />
                <Button className="w-full !py-1.5 text-xs" onClick={addBookmark}>Save at {fmtMs(getElapsed())}</Button>
              </div>
            )}
            <ul className="max-h-40 space-y-1.5 overflow-y-auto">
              {bookmarks.length === 0 && <li className="text-xs text-stone-400">No bookmarks yet</li>}
              {bookmarks.map((b) => (
                <li key={b.id} className="flex items-center gap-2 text-xs">
                  <span className="font-mono text-emerald-700 dark:text-emerald-400">{fmtMs(b.timestamp_ms)}</span>
                  <span className="truncate text-stone-600 dark:text-stone-300">{b.label}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-4">
            <h3 className="mb-2 font-semibold text-stone-900 dark:text-white">Live Notes</h3>
            <Textarea
              rows={4}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Jot down thoughts while listening…"
              className="text-sm"
            />
            <Button variant="secondary" className="mt-2 w-full !py-1.5 text-xs" onClick={saveNote} disabled={!noteText.trim()}>
              <Save size={14} /> Save note
            </Button>
            <ul className="mt-3 max-h-48 space-y-2 overflow-y-auto">
              {notes.map((n) => (
                <li key={n.id} className="rounded-lg bg-stone-50 px-3 py-2 text-xs text-stone-600 dark:bg-pine-950 dark:text-stone-300">
                  <div className="whitespace-pre-wrap">{n.content}</div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      {sermonId && (
        <p className="text-center text-xs text-stone-400">
          Sermon ID #{sermonId} · <Link to={`/sermons/${sermonId}`} className="text-emerald-700 hover:underline dark:text-emerald-400">open in library</Link>
        </p>
      )}
    </div>
  )
}
