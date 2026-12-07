import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import AuthLayout from '../components/AuthLayout'
import { Button, Input, Label } from '../components/ui'
import { PasswordInput } from '../components/PasswordInput'

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (form.password !== form.confirm) return setError('Passwords do not match')
    if (form.password.length < 8) return setError('Password must be at least 8 characters')
    setBusy(true)
    try {
      await register(form.name, form.email, form.password)
      navigate('/')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout title="Create your account" subtitle="Start recording and studying sermons">
      <form onSubmit={submit} className="space-y-4">
        {error && <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</div>}
        <div>
          <Label>Full name</Label>
          <Input required value={form.name} onChange={set('name')} placeholder="Your name" />
        </div>
        <div>
          <Label>Email</Label>
          <Input type="email" required value={form.email} onChange={set('email')} placeholder="you@example.com" />
        </div>
        <div>
          <Label>Password</Label>
          <PasswordInput required minLength={8} value={form.password} onChange={set('password')} placeholder="At least 8 characters" />
        </div>
        <div>
          <Label>Confirm password</Label>
          <PasswordInput required value={form.confirm} onChange={set('confirm')} placeholder="Repeat password" />
        </div>
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-stone-500 dark:text-stone-400">
        Already have an account? <Link to="/login" className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">Sign in</Link>
      </p>
    </AuthLayout>
  )
}
