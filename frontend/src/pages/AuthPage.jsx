import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { User, Mail, Lock, Eye, EyeOff, Sun, Moon } from 'lucide-react'
import { useAuth } from '../auth'
import { Button } from '../components/ui'
import Logo from '../components/Logo'

export default function AuthPage() {
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const [isLogin, setIsLogin] = useState(true)
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('sn_theme')
    if (saved) return saved === 'dark'
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('sn_theme', dark ? 'dark' : 'light')
  }, [dark])

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }))
    if (fieldErrors[k]) setFieldErrors((e) => ({ ...e, [k]: '' }))
  }

  const switchMode = () => {
    setIsLogin(!isLogin)
    setError('')
    setFieldErrors({})
    setForm({ name: '', email: '', password: '', confirm: '' })
  }

  const validateEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

  const validate = () => {
    const errors = {}
    if (isLogin) {
      if (!form.email) errors.email = 'Email is required'
      else if (!validateEmail(form.email)) errors.email = 'Invalid email format'
      if (!form.password) errors.password = 'Password is required'
    } else {
      if (!form.name.trim()) errors.name = 'Full name is required'
      if (!form.email) errors.email = 'Email is required'
      else if (!validateEmail(form.email)) errors.email = 'Invalid email format'
      if (!form.password) errors.password = 'Password is required'
      else if (form.password.length < 8) errors.password = 'Password must be at least 8 characters'
      if (!form.confirm) errors.confirm = 'Please confirm your password'
      else if (form.password !== form.confirm) errors.confirm = 'Passwords do not match'
    }
    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!validate()) return
    setBusy(true)
    try {
      if (isLogin) {
        await login(form.email, form.password)
      } else {
        await register(form.name, form.email, form.password)
      }
      navigate('/')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const inputClass = (hasError) =>
    `w-full h-12 px-4 pl-11 rounded-xl border text-sm transition-all duration-200 focus:outline-none focus:border-[#F5B800] focus:shadow-[0_0_0_3px_rgba(245,184,0,0.15)] ${
      dark
        ? `bg-[#1F1F1F] text-white placeholder-[#777] ${hasError ? 'border-[#EF4444]' : 'border-white/10 hover:border-white/20'}`
        : `bg-white text-stone-900 placeholder-stone-400 ${hasError ? 'border-[#EF4444]' : 'border-stone-300 hover:border-stone-400'}`
    }`

  const labelClass = `block text-sm font-medium mb-2 ${dark ? 'text-[#B3B3B3]' : 'text-stone-700'}`

  return (
    <div className={`min-h-screen flex items-center justify-center p-4 relative overflow-hidden ${dark ? 'bg-[#050505]' : 'bg-[#FAFAFC]'}`}>
      {/* Radial gold glow */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full bg-[radial-gradient(circle,rgba(245,184,0,0.10)_0%,transparent_70%)]" />
      </div>

      <div className="relative w-full max-w-md">
        {/* Subtle gold glow behind card */}
        <div className="absolute inset-0 -z-10 rounded-[20px] bg-[#F5B800]/5 blur-[80px]" />
        <div className={`rounded-[20px] border shadow-2xl overflow-hidden p-8 ${dark ? 'border-white/10 bg-[#141414]' : 'border-stone-200 bg-white'}`}>
          {/* Header with logo and theme toggle */}
          <div className="flex justify-between items-center mb-6">
            <div className="flex-1" />
            <Logo variant="full" className="h-16 w-auto" />
            <div className="flex-1 flex justify-end">
              <button
                onClick={() => setDark((d) => !d)}
                className={`rounded-lg p-2 transition-colors ${dark ? 'text-stone-300 hover:bg-pine-800' : 'text-stone-600 hover:bg-stone-100'}`}
                title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {dark ? <Sun size={18} /> : <Moon size={18} />}
              </button>
            </div>
          </div>

          <div className="mb-6">
            <h1 className={`text-[28px] font-bold mb-2 ${dark ? 'text-white' : 'text-stone-900'}`}>
              {isLogin ? 'Welcome back' : 'Create account'}
            </h1>
            <p className={`text-[14px] ${dark ? 'text-[#B3B3B3]' : 'text-stone-600'}`}>
              {isLogin ? 'Log in to continue your sermon notes.' : 'Join us to start taking sermon notes.'}
            </p>
          </div>

              <form onSubmit={submit} className="space-y-4" noValidate>
                {/* Error banner */}
                {error && (
                  <div className={`rounded-xl border px-4 py-3 text-sm ${dark ? 'bg-red-500/10 border-red-500/20 text-red-400' : 'bg-red-50 border-red-200 text-red-600'}`}>
                    {error}
                  </div>
                )}

                {/* Name - only for signup */}
                {!isLogin && (
                  <div>
                    <label htmlFor="name" className={labelClass}>Full Name</label>
                    <div className="relative">
                      <User className={`absolute left-4 top-1/2 -translate-y-1/2 ${dark ? 'text-[#8A8A8A]' : 'text-stone-400'}`} size={18} />
                      <input
                        id="name"
                        type="text"
                        required={!isLogin}
                        value={form.name}
                        onChange={set('name')}
                        placeholder="John Doe"
                        className={inputClass(!!fieldErrors.name)}
                        aria-invalid={!!fieldErrors.name}
                        aria-describedby={fieldErrors.name ? 'name-error' : undefined}
                      />
                    </div>
                    {fieldErrors.name && (
                      <p id="name-error" className="mt-1 text-xs text-red-500">{fieldErrors.name}</p>
                    )}
                  </div>
                )}

                {/* Email */}
                <div>
                  <label htmlFor="email" className={labelClass}>Email</label>
                  <div className="relative">
                    <Mail className={`absolute left-4 top-1/2 -translate-y-1/2 ${dark ? 'text-[#8A8A8A]' : 'text-stone-400'}`} size={18} />
                    <input
                      id="email"
                      type="email"
                      required
                      value={form.email}
                      onChange={set('email')}
                      placeholder="you@example.com"
                      className={inputClass(!!fieldErrors.email)}
                      aria-invalid={!!fieldErrors.email}
                      aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                    />
                  </div>
                  {fieldErrors.email && (
                    <p id="email-error" className="mt-1 text-xs text-red-500">{fieldErrors.email}</p>
                  )}
                </div>

                {/* Password */}
                <div>
                  <label htmlFor="password" className={labelClass}>Password</label>
                  <div className="relative">
                    <Lock className={`absolute left-4 top-1/2 -translate-y-1/2 ${dark ? 'text-[#8A8A8A]' : 'text-stone-400'}`} size={18} />
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={form.password}
                      onChange={set('password')}
                      placeholder="••••••••"
                      className={`${inputClass(!!fieldErrors.password)} pr-11 tracking-widest`}
                      aria-invalid={!!fieldErrors.password}
                      aria-describedby={fieldErrors.password ? 'password-error' : undefined}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className={`absolute right-4 top-1/2 -translate-y-1/2 transition-colors ${dark ? 'text-[#8A8A8A] hover:text-[#F5B800]' : 'text-stone-400 hover:text-[#F5B800]'}`}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p id="password-error" className="mt-1 text-xs text-red-500">{fieldErrors.password}</p>
                  )}
                </div>

                {/* Confirm Password - only for signup */}
                {!isLogin && (
                  <div>
                    <label htmlFor="confirm" className={labelClass}>Confirm Password</label>
                    <div className="relative">
                      <Lock className={`absolute left-4 top-1/2 -translate-y-1/2 ${dark ? 'text-[#8A8A8A]' : 'text-stone-400'}`} size={18} />
                      <input
                        id="confirm"
                        type={showConfirm ? 'text' : 'password'}
                        required={!isLogin}
                        value={form.confirm}
                        onChange={set('confirm')}
                        placeholder="••••••••"
                        className={`${inputClass(!!fieldErrors.confirm)} pr-11 tracking-widest`}
                        aria-invalid={!!fieldErrors.confirm}
                        aria-describedby={fieldErrors.confirm ? 'confirm-error' : undefined}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm(!showConfirm)}
                        className={`absolute right-4 top-1/2 -translate-y-1/2 transition-colors ${dark ? 'text-[#8A8A8A] hover:text-[#F5B800]' : 'text-stone-400 hover:text-[#F5B800]'}`}
                        aria-label={showConfirm ? 'Hide password' : 'Show password'}
                      >
                        {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    {fieldErrors.confirm && (
                      <p id="confirm-error" className="mt-1 text-xs text-red-500">{fieldErrors.confirm}</p>
                    )}
                  </div>
                )}

                {/* Remember me + Forgot password - only for login */}
                {isLogin && (
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 cursor-pointer group">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className={`w-4 h-4 rounded-[5px] border appearance-none checked:bg-[#F5B800] checked:border-[#F5B800] [&:checked]:bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMTExIiBzdHJva2Utd2lkdGg9IjMiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHBvbHlsaW5lIHBvaW50cz0iMjAgNiA5IDE3IDQgMTIiLz48L3N2Zz4=')] [&:checked]:bg-center [&:checked]:bg-no-repeat ${dark ? 'border-white/20 bg-[#1F1F1F]' : 'border-stone-300 bg-white'}`}
                      />
                      <span className={`text-sm transition-colors ${dark ? 'text-[#B3B3B3] group-hover:text-white' : 'text-stone-600 group-hover:text-stone-900'}`}>Remember me</span>
                    </label>
                    <Link to="/forgot-password" className="text-sm text-[#F5B800] hover:text-[#FFC933] transition-colors">
                      Forgot password?
                    </Link>
                  </div>
                )}

                {/* Submit button */}
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-12 rounded-xl bg-gradient-to-r from-[#F5B800] to-[#FFC933] text-[#111] font-semibold text-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-[#F5B800]/30 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none flex items-center justify-center gap-2"
                >
                  {busy ? (
                    <>
                      <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      {isLogin ? 'Signing in…' : 'Creating account…'}
                    </>
                  ) : isLogin ? 'Login' : 'Sign Up'}
                </button>

                {/* Divider */}
                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <div className={`w-full border-t ${dark ? 'border-white/10' : 'border-stone-200'}`} />
                  </div>
                  <div className="relative flex justify-center text-sm">
                    <span className={`px-3 ${dark ? 'bg-[#141414] text-[#B3B3B3]' : 'bg-white text-stone-500'}`}>or</span>
                  </div>
                </div>

                {/* Google button */}
                <button
                  type="button"
                  onClick={() => alert('Google login coming soon!')}
                  className={`w-full h-12 rounded-xl border text-sm font-medium flex items-center justify-center gap-2 transition-all duration-150 ${dark ? 'border-white/10 bg-[#1F1F1F] text-white hover:bg-[#262626] hover:border-white/20' : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50 hover:border-stone-400'}`}
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                    <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                  </svg>
                  Continue with Google
                </button>
              </form>

              {/* Footer */}
              <p className={`mt-6 text-center text-sm ${dark ? 'text-[#B3B3B3]' : 'text-stone-600'}`}>
                {isLogin ? "Don't have an account? " : "Already have an account? "}
                <button onClick={switchMode} className="text-[#F5B800] hover:text-[#FFC933] font-semibold hover:underline transition-colors">
                  {isLogin ? 'Sign Up' : 'Login'}
                </button>
              </p>
        </div>
      </div>
    </div>
  )
}
