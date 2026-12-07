import { useEffect, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../auth'
import { Button, Card, Input, Label, Select } from '../components/ui'

export default function Settings() {
  const { user, logout } = useAuth()
  const [settings, setSettings] = useState({ theme: 'light', ai_provider: 'auto' })
  const [msg, setMsg] = useState('')

  useEffect(() => {
    api.getSettings().then(setSettings).catch(() => {})
  }, [])

  const save = async () => {
    setMsg('')
    try {
      const s = await api.updateSettings(settings)
      setSettings(s)
      setMsg('Settings saved')
    } catch (e) {
      setMsg(e.message)
    }
  }

  const deleteAccount = async () => {
    if (!confirm('Are you sure? This will permanently delete your account and all your data. This cannot be undone.')) return
    try {
      await api.deleteAccount()
      logout()
    } catch (e) {
      setMsg(e.message)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 md:p-8">
      <h2 className="text-2xl font-bold text-pine-950 dark:text-white">Settings</h2>

      <Card className="p-6">
        <h3 className="mb-4 font-semibold text-pine-950 dark:text-white">Appearance</h3>
        <div>
          <Label>Theme</Label>
          <Select value={settings.theme} onChange={(e) => setSettings((s) => ({ ...s, theme: e.target.value }))}>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </Select>
          <p className="mt-1 text-xs text-stone-400">You can also toggle dark mode from the header.</p>
        </div>
      </Card>

      <Card className="p-6">
        <h3 className="mb-4 font-semibold text-pine-950 dark:text-white">AI Sermon Insights</h3>
        <div>
          <Label>Provider preference</Label>
          <Select value={settings.ai_provider} onChange={(e) => setSettings((s) => ({ ...s, ai_provider: e.target.value }))}>
            <option value="auto">Auto (use whichever key is configured)</option>
            <option value="openai">OpenAI</option>
            <option value="anthropic">Anthropic Claude</option>
            <option value="none">Disabled</option>
          </Select>
          <p className="mt-2 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
            Set <code className="rounded bg-stone-100 px-1 dark:bg-pine-800">OPENAI_API_KEY</code> or{' '}
            <code className="rounded bg-stone-100 px-1 dark:bg-pine-800">ANTHROPIC_API_KEY</code> in{' '}
            <code className="rounded bg-stone-100 px-1 dark:bg-pine-800">backend/.env</code> and restart the server.
            The AI preference here is stored per user; env vars control which providers are actually available.
          </p>
        </div>
      </Card>

      <Card className="p-6">
        <h3 className="mb-4 font-semibold text-pine-950 dark:text-white">Transcription</h3>
        <p className="text-sm text-stone-600 dark:text-stone-300">
          Live transcription automatically uses the best available engine:
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-stone-600 dark:text-stone-300">
          <li><strong>Server STT</strong> — set <code className="rounded bg-stone-100 px-1 dark:bg-pine-800">OPENAI_API_KEY</code> or <code className="rounded bg-stone-100 px-1 dark:bg-pine-800">DEEPGRAM_API_KEY</code> for Whisper/Deepgram transcription.</li>
          <li><strong>Browser fallback</strong> — Chrome and Edge support built-in speech recognition with no API key.</li>
        </ul>
      </Card>

      <Card className="p-6">
        <h3 className="mb-4 font-semibold text-pine-950 dark:text-white">Data & Account</h3>
        <p className="text-sm text-stone-600 dark:text-stone-300 mb-4">
          Your data is stored locally on the server. For production, we recommend using a managed database and object storage for audio files.
        </p>
        <div className="flex flex-wrap gap-3">
          <a href="/privacy" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">Privacy Policy</a>
          <a href="/terms" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">Terms of Service</a>
        </div>
        <div className="mt-6 border-t border-stone-200 pt-4 dark:border-pine-800">
          <Button variant="danger" onClick={deleteAccount}>Delete Account</Button>
          <p className="mt-2 text-xs text-stone-400">This will permanently delete all your sermons, recordings, notes, and settings.</p>
        </div>
      </Card>

      <div className="flex items-center gap-3">
        <Button onClick={save}>Save settings</Button>
        {msg && <span className="text-sm text-emerald-700 dark:text-emerald-400">{msg}</span>}
      </div>
    </div>
  )
}
