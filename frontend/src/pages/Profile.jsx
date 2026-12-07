import { useState } from 'react'
import { useAuth } from '../auth'
import { api } from '../api'
import { Button, Card, Input, Label } from '../components/ui'
import { PasswordInput } from '../components/PasswordInput'

export default function Profile() {
  const { user, refresh } = useAuth()
  const [name, setName] = useState(user?.name || '')
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' })
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const saveName = async () => {
    setErr(''); setMsg('')
    try {
      await api.updateProfile({ name })
      await refresh()
      setMsg('Profile updated')
    } catch (e) { setErr(e.message) }
  }

  const changePw = async () => {
    setErr(''); setMsg('')
    if (pw.next !== pw.confirm) return setErr('Passwords do not match')
    try {
      await api.changePassword({ current_password: pw.current, new_password: pw.next })
      setPw({ current: '', next: '', confirm: '' })
      setMsg('Password changed')
    } catch (e) { setErr(e.message) }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 md:p-8">
      <h2 className="text-2xl font-bold text-stone-900 dark:text-white">Profile</h2>

      <Card className="p-6">
        <h3 className="mb-4 font-semibold text-stone-900 dark:text-white">Account</h3>
        <div className="space-y-4">
          <div>
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <Label>Email</Label>
            <Input value={user?.email || ''} disabled />
          </div>
          <Button onClick={saveName}>Save profile</Button>
        </div>
      </Card>

      <Card className="p-6">
        <h3 className="mb-4 font-semibold text-stone-900 dark:text-white">Change Password</h3>
        <div className="space-y-4">
          <div>
            <Label>Current password</Label>
            <PasswordInput value={pw.current} onChange={(e) => setPw((p) => ({ ...p, current: e.target.value }))} />
          </div>
          <div>
            <Label>New password</Label>
            <PasswordInput value={pw.next} onChange={(e) => setPw((p) => ({ ...p, next: e.target.value }))} />
          </div>
          <div>
            <Label>Confirm new password</Label>
            <PasswordInput value={pw.confirm} onChange={(e) => setPw((p) => ({ ...p, confirm: e.target.value }))} />
          </div>
          <Button onClick={changePw} disabled={!pw.current || !pw.next}>Change password</Button>
        </div>
      </Card>

      {msg && <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">{msg}</div>}
      {err && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{err}</div>}
    </div>
  )
}
