import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import AuthLayout from '../components/AuthLayout'
import { Button, Input, Label } from '../components/ui'
import { PasswordInput } from '../components/PasswordInput'

export default function ResetPassword() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (password !== confirm) return setError('Passwords do not match')
    if (password.length < 8) return setError('Password must be at least 8 characters')
    setBusy(true)
    try {
      await api.resetPassword({ email, otp, new_password: password })
      navigate('/login')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout title="Reset password with OTP">
      <form onSubmit={submit} className="space-y-4">
        {error && <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</div>}
        <div>
          <Label>Email</Label>
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </div>
        <div>
          <Label>OTP from email</Label>
          <Input type="text" required maxLength={10} value={otp} onChange={(e) => setOtp(e.target.value.toUpperCase())} placeholder="ABC123XYZ" />
        </div>
        <div>
          <Label>New password</Label>
          <PasswordInput required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div>
          <Label>Confirm password</Label>
          <PasswordInput required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        <Button type="submit" className="w-full" disabled={busy}>{busy ? 'Resetting…' : 'Reset password'}</Button>
      </form>
      <p className="mt-6 text-center text-sm">
        <Link to="/login" className="text-emerald-700 hover:underline dark:text-emerald-400">Back to sign in</Link>
      </p>
    </AuthLayout>
  )
}
