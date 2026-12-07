import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import AuthLayout from '../components/AuthLayout'
import { Button, Input, Label } from '../components/ui'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api.forgotPassword({ email })
      setSent(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout title="Reset your password" subtitle="We'll send you an OTP via email">
      {sent ? (
        <div className="space-y-4 text-center">
          <p className="text-sm text-stone-600 dark:text-stone-300">
            If an account exists for <strong>{email}</strong>, check your email for the OTP code.
          </p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div>
            <Label>Email</Label>
            <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </div>
          <Button type="submit" className="w-full" disabled={busy}>{busy ? 'Sending…' : 'Send OTP'}</Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link to="/login" className="text-emerald-700 hover:underline dark:text-emerald-400">Back to sign in</Link>
      </p>
    </AuthLayout>
  )
}
