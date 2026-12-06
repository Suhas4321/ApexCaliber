'use client'

import * as React from 'react'
import { useState, useCallback } from 'react'
import { cn } from '@/lib/utils'
import {
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  AlertTriangle,
  KeyRound,
  Loader2,
  CheckCircle2,
} from 'lucide-react'
import { supabase, useAuth } from '@/lib/auth'
import { AUTH_RETURN_KEY, safeReturnPath } from '@/lib/authNavigation'

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  google_denied: 'Google sign-in was canceled or denied. Try again or use your local account below.',
  google_state: 'Google sign-in expired or switched between localhost and 127.0.0.1. Please try again.',
  google_unconfigured: 'Google sign-in is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to backend/.env.',
  google_exchange: 'Could not complete Google sign-in. Verify your GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and Authorized Redirect URI.',
  google_email: 'Google did not provide a verified email address for this account.',
  max_accounts: 'Maximum limit of 10 local accounts reached on this computer.',
  link: 'Could not verify the sign-in callback link. Check your Redirect URL settings and try again.',
}

function initialOAuthError(): FormErrors {
  if (typeof window === 'undefined') return {}
  const code = new URLSearchParams(window.location.search).get('error')
  if (!code) return {}
  return {
    general: OAUTH_ERROR_MESSAGES[code] ?? 'Sign-in could not be completed. Please try again.',
  }
}

export type AuthMode = 'login' | 'signup' | 'reset'
type RegistrationStep = 'details' | 'verification' | 'complete'

interface AuthFormProps {
  onSuccess?: (userData: { email: string; name?: string }) => void
  onClose?: () => void
  initialMode?: AuthMode
  className?: string
  needsSetup?: boolean
}

interface FormData {
  name: string
  email: string
  password: string
  confirmPassword: string
  phone: string
  agreeToTerms: boolean
  rememberMe: boolean
  verificationCode: string
}

type FormErrors = Partial<Record<keyof FormData, string>> & {
  general?: string
}

interface PasswordStrength {
  score: number
  feedback: string[]
  requirements: {
    length: boolean
    uppercase: boolean
    lowercase: boolean
    number: boolean
    special: boolean
  }
}

const calculatePasswordStrength = (password: string): PasswordStrength => {
  const requirements = {
    length: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /\d/.test(password),
    special: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password),
  }

  const score = Object.values(requirements).filter(Boolean).length
  const feedback: string[] = []

  if (!requirements.length) feedback.push('At least 8 characters')
  if (!requirements.uppercase) feedback.push('One uppercase letter')
  if (!requirements.lowercase) feedback.push('One lowercase letter')
  if (!requirements.number) feedback.push('One number')
  if (!requirements.special) feedback.push('One special character')

  return { score, feedback, requirements }
}

const PasswordStrengthIndicator: React.FC<{ password: string }> = ({ password }) => {
  const strength = calculatePasswordStrength(password)

  const getStrengthColor = (score: number) => {
    if (score <= 1) return 'text-red-500'
    if (score <= 2) return 'text-orange-500'
    if (score <= 3) return 'text-yellow-500'
    if (score <= 4) return 'text-emerald-400'
    return 'text-[#00FF88]'
  }

  const getStrengthText = (score: number) => {
    if (score <= 1) return 'Very Weak'
    if (score <= 2) return 'Weak'
    if (score <= 3) return 'Fair'
    if (score <= 4) return 'Good'
    return 'Strong'
  }

  if (!password) return null

  return (
    <div className="mt-2.5 space-y-2 animate-in fade-in-50 slide-in-from-bottom-1">
      <div className="flex items-center gap-2">
        <div className="flex-1 bg-black/60 rounded-full h-1.5 overflow-hidden border border-white/[0.06]">
          <div
            className={`h-full ${getStrengthColor(strength.score)} bg-current rounded-full transition-all duration-300`}
            style={{ width: `${(strength.score / 5) * 100}%` }}
          />
        </div>
        <span className="text-xs font-mono text-[#9ca3af] min-w-[65px] text-right font-medium">
          {getStrengthText(strength.score)}
        </span>
      </div>
      {strength.feedback.length > 0 && (
        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
          {strength.feedback.map((item, index) => (
            <div
              key={index}
              className="flex items-center gap-1.5 text-[11px] text-amber-400/90 font-mono"
            >
              <AlertTriangle className="h-3 w-3 shrink-0 text-amber-400" />
              <span className="truncate">{item}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function AuthForm({
  onSuccess,
  onClose: _onClose,
  initialMode,
  className,
  needsSetup: propNeedsSetup,
}: AuthFormProps) {
  const auth = useAuth()
  const isHosted = Boolean(supabase)
  const isSetupRequired = propNeedsSetup ?? auth.needsSetup

  const [authMode, setAuthMode] = useState<AuthMode>(
    initialMode ?? (isSetupRequired ? 'signup' : 'login'),
  )
  const [registrationStep, setRegistrationStep] = useState<RegistrationStep>('details')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [formData, setFormData] = useState<FormData>(() => {
    let savedEmail = ''
    let rememberMe = false
    try {
      savedEmail = localStorage.getItem('userEmail') ?? ''
      rememberMe = localStorage.getItem('rememberMe') === 'true'
    } catch {
      // Ignore storage access errors
    }
    return {
      name: '',
      email: savedEmail,
      password: '',
      confirmPassword: '',
      phone: '',
      agreeToTerms: false,
      rememberMe,
      verificationCode: '',
    }
  })
  const [errors, setErrors] = useState<FormErrors>(initialOAuthError)
  const [fieldTouched, setFieldTouched] = useState<Record<string, boolean>>({})

  const validateField = useCallback((field: keyof FormData, value: string | boolean) => {
    let error = ''
    switch (field) {
      case 'name':
        if (typeof value === 'string' && authMode === 'signup' && !value.trim()) {
          error = isHosted ? 'Name is required' : 'Username is required'
        } else if (typeof value === 'string' && authMode === 'signup' && !isHosted) {
          const normalized = value.trim().toLowerCase()
          if (!/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(normalized)) {
            error = 'Use 3–32 lowercase letters, numbers, dots, dashes, or underscores'
          }
        }
        break
      case 'email':
        if (!value || (typeof value === 'string' && !value.trim())) {
          error = isHosted ? 'Email is required' : 'Email or username is required'
        } else if (typeof value === 'string' && isHosted && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          error = 'Please enter a valid email address'
        }
        break
      case 'password':
        if (!value) {
          error = 'Password is required'
        } else if (typeof value === 'string') {
          const minLen = !isHosted && authMode === 'signup' ? 12 : 8
          if (value.length < minLen) {
            error = `Password must be at least ${minLen} characters`
          } else if (authMode === 'signup') {
            const strength = calculatePasswordStrength(value)
            if (strength.score < 3) {
              error = 'Password strength must be at least fair'
            }
          }
        }
        break
      case 'confirmPassword':
        if (authMode === 'signup' && value !== formData.password) {
          error = 'Passwords do not match'
        }
        break
      case 'agreeToTerms':
        if (authMode === 'signup' && !value) {
          error = 'You must agree to the terms to continue'
        }
        break
      case 'verificationCode':
        if (registrationStep === 'verification' && typeof value === 'string' && value.trim().length < 6) {
          error = 'Please enter the 6-digit verification code'
        }
        break
    }
    return error
  }, [formData.password, authMode, isHosted, registrationStep])

  const handleInputChange = useCallback((field: keyof FormData, value: string | boolean) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    if (fieldTouched[field]) {
      const error = validateField(field, value)
      setErrors((prev) => ({ ...prev, [field]: error || undefined }))
    }
  }, [fieldTouched, validateField])

  const handleFieldBlur = useCallback((field: keyof FormData) => {
    setFieldTouched((prev) => ({ ...prev, [field]: true }))
    const value = formData[field]
    const error = validateField(field, value)
    setErrors((prev) => ({ ...prev, [field]: error || undefined }))
  }, [formData, validateField])

  const validateForm = useCallback(() => {
    const newErrors: FormErrors = {}
    const fieldsToValidate: (keyof FormData)[] = []
    if (authMode === 'login' || authMode === 'reset') {
      fieldsToValidate.push('email')
    }
    if (authMode !== 'reset') {
      fieldsToValidate.push('password')
    }
    if (authMode === 'signup') {
      fieldsToValidate.push('name', 'confirmPassword', 'agreeToTerms')
      if (isHosted) {
        fieldsToValidate.push('email')
      }
    }
    if (registrationStep === 'verification') {
      fieldsToValidate.push('verificationCode')
    }
    fieldsToValidate.forEach((field) => {
      const error = validateField(field, formData[field])
      if (error) newErrors[field] = error
    })
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }, [authMode, formData, isHosted, registrationStep, validateField])

  const switchMode = (nextMode: AuthMode) => {
    setAuthMode(nextMode)
    setRegistrationStep('details')
    setErrors({})
    setSuccessMessage('')
  }

  // Real backend auth integration
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validateForm()) return
    setIsLoading(true)
    setErrors({})
    setSuccessMessage('')

    try {
      if (formData.rememberMe) {
        localStorage.setItem('userEmail', formData.email)
        localStorage.setItem('rememberMe', 'true')
      } else {
        localStorage.removeItem('userEmail')
        localStorage.removeItem('rememberMe')
      }
    } catch {
      // Ignore storage access errors in private browsing
    }

    try {
      if (!isHosted) {
        if (authMode === 'signup') {
          const username = (formData.name || formData.email.split('@')[0] || '').trim().toLowerCase()
          const endpoint = isSetupRequired ? '/api/local-auth/setup' : '/api/local-auth/register'
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password: formData.password }),
          })
          if (!res.ok) {
            const body = (await res.json().catch(() => ({}))) as { detail?: string }
            if (res.status === 409) void auth.refreshSession()
            throw new Error(typeof body.detail === 'string' ? body.detail : 'Account creation failed. Please try again.')
          }
          await auth.refreshSession()
          onSuccess?.({ email: formData.email || username, name: username })
        } else if (authMode === 'login') {
          const rawUser = formData.email.trim()
          const username = (rawUser.includes('@') ? rawUser.split('@')[0] : rawUser).toLowerCase()
          const res = await fetch('/api/local-auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password: formData.password }),
          })
          if (!res.ok) {
            const body = (await res.json().catch(() => ({}))) as { detail?: string }
            if (res.status === 409) void auth.refreshSession()
            throw new Error(typeof body.detail === 'string' ? body.detail : 'Incorrect username or password.')
          }
          await auth.refreshSession()
          onSuccess?.({ email: formData.email || username, name: username })
        } else if (authMode === 'reset') {
          setSuccessMessage('Reset local credentials directly via the backend CLI or re-initialize the database.')
        }
      } else {
        if (authMode === 'login') {
          const { data, error } = await supabase!.auth.signInWithPassword({
            email: formData.email.trim(),
            password: formData.password,
          })
          if (error) throw error
          await auth.refreshSession()
          onSuccess?.({
            email: data.user?.email || formData.email,
            name: data.user?.user_metadata?.name || formData.name,
          })
        } else if (authMode === 'signup') {
          const { data, error } = await supabase!.auth.signUp({
            email: formData.email.trim(),
            password: formData.password,
            options: {
              data: { name: formData.name.trim() },
              emailRedirectTo: `${window.location.origin}/auth/callback`,
            },
          })
          if (error) throw error
          if (data.session) {
            await auth.refreshSession()
            onSuccess?.({ email: formData.email, name: formData.name })
          } else {
            setRegistrationStep('verification')
            setSuccessMessage('Verification email sent. Check your inbox to finish creating your account.')
          }
        } else if (authMode === 'reset') {
          const { error } = await supabase!.auth.resetPasswordForEmail(formData.email.trim(), {
            redirectTo: `${window.location.origin}/sign-in`,
          })
          if (error) throw error
          setSuccessMessage('Password reset instructions sent to your email.')
        }
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Authentication failed. Please try again.'
      setErrors({ general: message })
    } finally {
      setIsLoading(false)
    }
  }

  const inputBaseClass =
    'w-full min-h-11 rounded-xl bg-black/45 border pl-10 pr-4 py-2.5 text-sm text-[#f4f6f5] placeholder:text-[#666666] outline-none transition-all duration-150 [&:-webkit-autofill]:[box-shadow:0_0_0_1000px_rgba(9,12,11,0.94)_inset] [&:-webkit-autofill]:[-webkit-text-fill-color:#f4f6f5] [&:-webkit-autofill]:caret-[#f4f6f5]'
  const inputNormalClass =
    'border-white/[0.08] hover:border-white/[0.14] focus:border-[#00FF88]/50 focus:bg-black/60 focus:ring-2 focus:ring-[#00FF88]/15'
  const inputErrorClass =
    'border-rose-500/70 focus:border-rose-400 focus:bg-black/60 focus:ring-2 focus:ring-rose-500/20'

  return (
    <div
      className={cn(
        'w-full max-w-[420px] rounded-2xl bg-gradient-to-b from-[#161b19]/50 to-[#0a0c0b]/70 backdrop-blur-2xl border border-white/[0.08] p-6 sm:p-8 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16),inset_0_0_24px_rgba(0,255,136,0.03),0_32px_64px_-12px_rgba(0,0,0,0.85)] transition-all duration-300',
        className,
      )}
    >
      {/* Full-Width Segmented Tab Switcher */}
      {authMode !== 'reset' && (
        <div
          role="tablist"
          aria-label="Authentication mode"
          className="grid grid-cols-2 bg-black/40 border border-white/[0.06] p-1 rounded-xl mb-6"
        >
          <button
            type="button"
            role="tab"
            aria-selected={authMode === 'login'}
            onClick={() => switchMode('login')}
            className={cn(
              'py-2 text-xs font-medium rounded-lg border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/40',
              authMode === 'login'
                ? 'bg-white/[0.08] text-[#f4f6f5] border-white/[0.1] shadow-sm'
                : 'text-[#888888] hover:text-[#f4f6f5] border-transparent',
            )}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authMode === 'signup'}
            onClick={() => switchMode('signup')}
            className={cn(
              'py-2 text-xs font-medium rounded-lg border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/40',
              authMode === 'signup'
                ? 'bg-white/[0.08] text-[#f4f6f5] border-white/[0.1] shadow-sm'
                : 'text-[#888888] hover:text-[#f4f6f5] border-transparent',
            )}
          >
            Create Account
          </button>
        </div>
      )}

      {/* Clean Card Header */}
      <div className="mb-6">
        <h1 className="font-plate text-2xl font-semibold tracking-tight text-[#f4f6f5]">
          {authMode === 'login' && 'Welcome back'}
          {authMode === 'signup' && 'Create your account'}
          {authMode === 'reset' && 'Reset your password'}
        </h1>
        <p className="mt-1.5 text-sm text-[#9ca3af] leading-relaxed">
          {authMode === 'login' && 'Enter your credentials to open your workspace.'}
          {authMode === 'signup' && 'Start tracing runtime state and verifying code.'}
          {authMode === 'reset' && 'Enter your email or username to recover access.'}
        </p>
      </div>

      {authMode !== 'reset' && (
        <div className="mb-5 space-y-3">
          <button
            type="button"
            disabled={isLoading}
            onClick={async () => {
              setErrors({})
              setSuccessMessage('')
              const returnNext = safeReturnPath(new URLSearchParams(window.location.search).get('next'))
              if (isHosted && supabase) {
                setIsLoading(true)
                try {
                  try {
                    localStorage.setItem(AUTH_RETURN_KEY, returnNext)
                  } catch { /* ignore storage errors */ }
                  const { error } = await supabase.auth.signInWithOAuth({
                    provider: 'google',
                    options: { redirectTo: `${window.location.origin}/auth/callback` },
                  })
                  if (error) throw error
                } catch (err) {
                  setIsLoading(false)
                  setErrors({ general: err instanceof Error ? err.message : 'Google sign-in failed. Try again.' })
                }
              } else if (auth.googleEnabled) {
                window.location.assign(`/api/local-auth/google/login?next=${encodeURIComponent(returnNext)}`)
              } else {
                setErrors({
                  general: `Google sign-in isn't enabled on this local server yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to backend/.env (authorized redirect URI: ${window.location.origin}/api/local-auth/google/callback), or use your local account below.`,
                })
              }
            }}
            className="flex w-full min-h-[44px] items-center justify-center gap-2.5 rounded-xl border border-white/[0.12] bg-white/[0.06] px-4 py-2.5 text-sm font-medium text-[#f4f6f5] transition-colors hover:bg-white/[0.1] active:scale-[0.99] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/50"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.31-2.04 3.02l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.48 0-.72-.06-1.41-.19-2.08H12z"
              />
              <path
                fill="#34A853"
                d="M12 22c2.7 0 4.97-.9 6.63-2.42l-3.3-2.56c-.92.62-2.09.98-3.33.98-2.56 0-4.73-1.73-5.51-4.05H3.08v2.64A10 10 0 0 0 12 22z"
              />
              <path
                fill="#4A90E2"
                d="M6.49 13.95A6 6 0 0 1 6.18 12c0-.68.12-1.34.31-1.95V7.41H3.08A10 10 0 0 0 2 12c0 1.61.39 3.14 1.08 4.59l3.41-2.64z"
              />
              <path
                fill="#FBBC05"
                d="M12 5.99c1.47 0 2.79.51 3.83 1.5l2.87-2.87C16.96 2.99 14.7 2 12 2A10 10 0 0 0 3.08 7.41l3.41 2.64C7.27 7.72 9.44 5.99 12 5.99z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>
          <div className="flex items-center gap-3 text-[11px] font-mono uppercase tracking-wider text-[#6b7280]">
            <span className="h-px flex-1 bg-white/[0.08]" />
            <span>or</span>
            <span className="h-px flex-1 bg-white/[0.08]" />
          </div>
        </div>
      )}

      {/* General Error Banner */}
      {errors.general && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-300 animate-in fade-in-50"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
          <span className="leading-snug">{errors.general}</span>
        </div>
      )}

      {/* Success Banner */}
      {successMessage && (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#00FF88]/30 bg-[#00FF88]/10 p-3.5 text-xs text-emerald-200 animate-in fade-in-50"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#00FF88] mt-0.5" />
          <span className="leading-snug">{successMessage}</span>
        </div>
      )}

      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        {/* Name / Username (Signup) */}
        {authMode === 'signup' && (
          <div className="space-y-1.5">
            <label htmlFor="auth-name" className="block text-xs font-medium text-[#d1d5db]">
              {isHosted ? 'Full name' : 'Username'}
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#666666]">
                <User className="h-4 w-4" />
              </div>
              <input
                id="auth-name"
                name="name"
                type="text"
                autoComplete={isHosted ? 'name' : 'username'}
                placeholder={isHosted ? 'Ada Lovelace' : 'yourname'}
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                onBlur={() => handleFieldBlur('name')}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'auth-name-error' : undefined}
                className={cn(inputBaseClass, errors.name ? inputErrorClass : inputNormalClass)}
              />
            </div>
            {errors.name && (
              <p id="auth-name-error" className="text-[11px] text-rose-400 font-mono mt-1">
                {errors.name}
              </p>
            )}
          </div>
        )}

        {/* Email / Username Identifier */}
        {(authMode === 'login' || authMode === 'reset' || isHosted) && (
          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="block text-xs font-medium text-[#d1d5db]">
              {isHosted ? 'Email address' : 'Username or email'}
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#666666]">
                <Mail className="h-4 w-4" />
              </div>
              <input
                id="auth-email"
                name="email"
                type={isHosted ? 'email' : 'text'}
                autoComplete="username"
                placeholder={isHosted ? 'you@example.com' : 'yourname'}
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                onBlur={() => handleFieldBlur('email')}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'auth-email-error' : undefined}
                className={cn(inputBaseClass, errors.email ? inputErrorClass : inputNormalClass)}
              />
            </div>
            {errors.email && (
              <p id="auth-email-error" className="text-[11px] text-rose-400 font-mono mt-1">
                {errors.email}
              </p>
            )}
          </div>
        )}

        {/* Password */}
        {authMode !== 'reset' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#d1d5db]">
                Password
              </label>
              {authMode === 'login' && (
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  className="text-xs text-[#9ca3af] hover:text-[#00FF88] transition-colors duration-150 focus-visible:outline-none focus-visible:text-[#00FF88]"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#666666]">
                <Lock className="h-4 w-4" />
              </div>
              <input
                id="auth-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                placeholder="••••••••••••"
                value={formData.password}
                onChange={(e) => handleInputChange('password', e.target.value)}
                onBlur={() => handleFieldBlur('password')}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'auth-password-error' : undefined}
                className={cn(inputBaseClass, 'pr-11', errors.password ? inputErrorClass : inputNormalClass)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-[#888888] hover:text-[#f4f6f5] transition-colors focus-visible:outline-none focus-visible:text-[#00FF88]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p id="auth-password-error" className="text-[11px] text-rose-400 font-mono mt-1">
                {errors.password}
              </p>
            )}

            {authMode === 'signup' && <PasswordStrengthIndicator password={formData.password} />}
          </div>
        )}

        {/* Confirm Password */}
        {authMode === 'signup' && (
          <div className="space-y-1.5">
            <label htmlFor="auth-confirm-password" className="block text-xs font-medium text-[#d1d5db]">
              Confirm password
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#666666]">
                <Lock className="h-4 w-4" />
              </div>
              <input
                id="auth-confirm-password"
                name="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="••••••••••••"
                value={formData.confirmPassword}
                onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
                onBlur={() => handleFieldBlur('confirmPassword')}
                aria-invalid={Boolean(errors.confirmPassword)}
                aria-describedby={errors.confirmPassword ? 'auth-confirm-error' : undefined}
                className={cn(inputBaseClass, 'pr-11', errors.confirmPassword ? inputErrorClass : inputNormalClass)}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-[#888888] hover:text-[#f4f6f5] transition-colors focus-visible:outline-none focus-visible:text-[#00FF88]"
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.confirmPassword && (
              <p id="auth-confirm-error" className="text-[11px] text-rose-400 font-mono mt-1">
                {errors.confirmPassword}
              </p>
            )}
          </div>
        )}

        {/* Verification Code */}
        {registrationStep === 'verification' && (
          <div className="space-y-1.5 animate-in fade-in-50">
            <label htmlFor="auth-verification-code" className="block text-xs font-medium text-[#d1d5db]">
              Verification code
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#666666]">
                <KeyRound className="h-4 w-4" />
              </div>
              <input
                id="auth-verification-code"
                name="verificationCode"
                type="text"
                maxLength={6}
                placeholder="123456"
                value={formData.verificationCode}
                onChange={(e) => handleInputChange('verificationCode', e.target.value)}
                onBlur={() => handleFieldBlur('verificationCode')}
                className={cn(inputBaseClass, 'font-mono text-base tracking-widest', inputNormalClass)}
              />
            </div>
            {errors.verificationCode && (
              <p className="text-[11px] text-rose-400 font-mono mt-1">{errors.verificationCode}</p>
            )}
          </div>
        )}

        {/* Remember Me / Terms */}
        {authMode === 'login' && (
          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-[#9ca3af] hover:text-[#f4f6f5] transition-colors">
              <input
                type="checkbox"
                checked={formData.rememberMe}
                onChange={(e) => handleInputChange('rememberMe', e.target.checked)}
                className="h-4 w-4 rounded border-white/20 bg-black/50 accent-[#00FF88] focus:ring-2 focus:ring-[#00FF88]/30"
              />
              <span>Remember me</span>
            </label>
          </div>
        )}

        {authMode === 'signup' && (
          <div className="space-y-1 pt-1">
            <label className="flex items-start gap-2.5 cursor-pointer select-none text-xs text-[#9ca3af] hover:text-[#f4f6f5] transition-colors">
              <input
                type="checkbox"
                checked={formData.agreeToTerms}
                onChange={(e) => handleInputChange('agreeToTerms', e.target.checked)}
                className="h-4 w-4 rounded border-white/20 bg-black/50 accent-[#00FF88] mt-0.5 focus:ring-2 focus:ring-[#00FF88]/30"
              />
              <span className="leading-relaxed">
                I agree to the workspace terms and privacy policy.
              </span>
            </label>
            {errors.agreeToTerms && (
              <p className="text-[11px] text-rose-400 font-mono pl-6">{errors.agreeToTerms}</p>
            )}
          </div>
        )}

        {/* Primary Emerald CTA */}
        <button
          type="submit"
          disabled={isLoading}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00FF88] hover:bg-[#00e077] text-[#080808] font-semibold py-3 px-5 text-sm shadow-[0_0_24px_rgba(0,255,136,0.22)] transition-all duration-150 active:scale-[0.99] disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/60"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-[#080808]" />
              <span>Authenticating…</span>
            </>
          ) : (
            <span>
              {authMode === 'login' && 'Continue to Workspace →'}
              {authMode === 'signup' && 'Create Account →'}
              {authMode === 'reset' && 'Send Recovery Instructions →'}
            </span>
          )}
        </button>

        {/* Back to Sign In link from Reset */}
        {authMode === 'reset' && (
          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="text-xs text-[#888888] hover:text-[#f4f6f5] transition-colors"
            >
              ← Back to Sign In
            </button>
          </div>
        )}
      </form>
    </div>
  )
}

export default AuthForm
