import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Ambulance,
  ArrowRight,
  Lock,
  Mail,
  ShieldCheck,
  Stethoscope,
  UserRound,
} from 'lucide-react'
import { authenticate, registerPatient } from '../services/auth'

const ROLE_OPTIONS = [
  { id: 'patient', label: 'Patient', icon: UserRound },
  { id: 'doctor', label: 'Doctor', icon: Stethoscope },
  { id: 'driver', label: 'Driver', icon: Ambulance },
  { id: 'admin', label: 'Admin', icon: ShieldCheck },
]

const SESSION_KEY = 'caresynapse_user'
const TOKEN_KEY = 'caresynapse_token'

export default function AuthPage() {
  const navigate = useNavigate()
  const [mode, setMode] = useState('login')
  const [role, setRole] = useState('patient')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (mode === 'register') {
      setError('Account creation is not available yet. Sign in with a seeded demo account.')
      return
    }

    setSubmitting(true)
    try {
      const { token, user } = mode === 'register'
        ? await registerPatient(form)
        : await authenticate({ ...form, role })
      localStorage.setItem(TOKEN_KEY, token)
      localStorage.setItem(SESSION_KEY, JSON.stringify(user))
      navigate('/home')
    } catch (loginError) {
      setError(loginError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4 py-6 sm:px-8 sm:py-10">
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-5xl overflow-hidden rounded-[36px] bg-cream-soft shadow-sm ring-1 ring-border-soft"
      >
        <div className="grid min-h-[600px] md:grid-cols-12">
          {/* Left Espresso Panel — Minimal Blended Logo Only */}
          <div className="relative flex flex-col items-center justify-center overflow-hidden bg-espresso p-10 text-cream-soft md:col-span-5">
            <motion.div
              animate={{ scale: [1, 1.1, 1], opacity: [0.16, 0.26, 0.16] }}
              transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute h-72 w-72 rounded-full bg-slate-lavender blur-3xl"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex flex-col items-center"
            >
              <img
                src="/caresynapse-logo.jpeg"
                alt="CareSynapse"
                className="h-44 w-44 object-contain mix-blend-lighten brightness-105 contrast-110 sm:h-52 sm:w-52"
              />
              <span
                style={{ fontFamily: '"Cormorant Garamond", Georgia, serif' }}
                className="mt-2 text-3xl italic font-medium tracking-[0.06em] text-cream-soft/95 sm:text-4xl"
              >
                Care<span className="font-semibold text-slate-lavender">Synapse</span>
              </span>
              <span className="mt-2 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.26em] text-cream/45">
                <span className="h-px w-5 bg-cream/25" />
                Clinical Care
                <span className="h-px w-5 bg-cream/25" />
              </span>
            </motion.div>
          </div>

          {/* Right Form Panel */}
          <div className="flex flex-col justify-center p-8 md:col-span-7 sm:p-12">
            {/* Mode Switcher */}
            <div>
              <div className="inline-flex rounded-full bg-card-warm p-1 ring-1 ring-border-soft">
                {['login', 'register'].map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setMode(item)
                      if (item === 'register') setRole('patient')
                      setError('')
                    }}
                    className={`relative rounded-full px-5 py-1.5 text-xs font-medium transition ${
                      mode === item ? 'text-cream-soft' : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {mode === item && (
                      <motion.span
                        layoutId="auth-mode-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-espresso"
                      />
                    )}
                    <span className="relative z-10">
                      {item === 'login' ? 'Sign In' : 'Create Account'}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={mode}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
              >
                <h1 className="font-heading mt-7 text-4xl leading-tight text-ink sm:text-[42px]">
                  {mode === 'login' ? 'Welcome Back' : 'Create Account'}
                </h1>
                <p className="font-subhead mt-2 text-sm text-ink-muted">
                  {mode === 'login'
                    ? 'Enter your credentials and select your role below.'
                    : 'Register once to access your CareSynapse dashboard.'}
                </p>
              </motion.div>
            </AnimatePresence>

            <form onSubmit={handleSubmit} className="mt-7 space-y-4">
              <AnimatePresence>
                {mode === 'register' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.25 }}
                    className="overflow-hidden"
                  >
                    <label className="font-subhead mb-1.5 block text-xs text-ink">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="e.g. Rahima Begum"
                      className="w-full rounded-2xl bg-card px-4 py-3 text-sm text-ink outline-none ring-1 ring-border-soft transition focus:ring-2 focus:ring-slate-lavender"
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              <div>
                <label className="font-subhead mb-1.5 block text-xs text-ink">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-ink-muted" />
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder={mode === 'register' ? 'you@example.com' : `${role}@caresynapse.invalid`}
                    className="w-full rounded-2xl bg-card py-3 pl-10 pr-4 text-sm text-ink outline-none ring-1 ring-border-soft transition focus:ring-2 focus:ring-slate-lavender"
                  />
                </div>
              </div>

              <div>
                <label className="font-subhead mb-1.5 block text-xs text-ink">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-ink-muted" />
                  <input
                    type="password"
                    required
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="••••••••"
                    className="w-full rounded-2xl bg-card py-3 pl-10 pr-4 text-sm text-ink outline-none ring-1 ring-border-soft transition focus:ring-2 focus:ring-slate-lavender"
                  />
                </div>
              </div>

              <p className="text-xs text-ink-muted">
                {mode === 'register'
                  ? 'Patient self-registration only. Staff accounts are managed by an administrator.'
                  : `Simulated demo login: ${role}@caresynapse.invalid · password 123`}
              </p>

              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className="rounded-2xl bg-urgent/10 px-4 py-3 text-xs font-medium text-urgent ring-1 ring-urgent/30"
                  >
                    {error}
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.985 }}
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-espresso py-3.5 text-sm font-medium text-cream-soft shadow-sm transition hover:bg-espresso-soft"
              >
                {submitting
                  ? mode === 'register' ? 'Creating Account…' : 'Signing In…'
                  : mode === 'login'
                  ? `Sign In as ${role.charAt(0).toUpperCase() + role.slice(1)}`
                  : 'Create Patient Account'}
                <ArrowRight className="h-4 w-4" />
              </motion.button>
            </form>

            {/* Bottom Continue-As Role Selector */}
            <div className="mt-8 border-t border-border-soft pt-5">
              <p className="font-subhead mb-3 text-xs uppercase tracking-[0.14em] text-ink-muted">
                Continue As
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(mode === 'register'
                  ? ROLE_OPTIONS.filter((option) => option.id === 'patient')
                  : ROLE_OPTIONS
                ).map((option) => {
                  const Icon = option.icon
                  const active = role === option.id
                  return (
                    <motion.button
                      key={option.id}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      onClick={() => {
                        setRole(option.id)
                        setError('')
                      }}
                      className={`flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-xs transition ${
                        active
                          ? 'bg-slate-lavender font-medium text-white shadow-sm'
                          : 'bg-card text-ink-muted ring-1 ring-border-soft hover:text-ink'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {option.label}
                    </motion.button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
