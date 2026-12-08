import { useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase, useAuth } from '../lib/auth'
import { AUTH_RETURN_KEY, safeReturnPath, signInPath } from '../lib/authNavigation'

export default function AuthCallbackPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { refreshSession } = useAuth()
  const exchanged = useRef(false)
  useEffect(() => {
    if (exchanged.current) return
    exchanged.current = true
    let requested = '/home'
    try {
      requested = localStorage.getItem(AUTH_RETURN_KEY) || '/home'
      localStorage.removeItem(AUTH_RETURN_KEY)
    } catch { /* continue at home */ }
    const next = safeReturnPath(requested)
    if (!supabase) { navigate('/', { replace: true }); return }
    const oauthError = params.get('error')
    if (oauthError) {
      const reason = oauthError === 'access_denied' ? 'google_denied' : 'link'
      navigate(`${signInPath(next)}&error=${encodeURIComponent(reason)}`, { replace: true })
      return
    }
    const code = params.get('code')
    if (!code) { navigate(`${signInPath(next)}&error=link`, { replace: true }); return }
    void supabase.auth.exchangeCodeForSession(code).then(async ({ error }) => {
      if (error) {
        navigate(`${signInPath(next)}&error=link`, { replace: true })
        return
      }
      await refreshSession().catch(() => null)
      navigate(next, { replace: true })
    }).catch(() => navigate(`${signInPath(next)}&error=link`, { replace: true }))
  }, [navigate, params, refreshSession])
  return <div className="shell py-16 text-muted" role="status">Finishing sign-in…</div>
}
