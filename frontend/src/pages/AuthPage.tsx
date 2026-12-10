import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { BandsShaderBackground } from '../components/BandsShaderBackground'
import SignOutButton from '../components/SignOutButton'
import { AuthForm, type AuthMode } from '../components/ui/premium-auth'
import { useAuth } from '../lib/auth'
import { safeReturnPath } from '../lib/authNavigation'

interface AuthPageProps {
  initialMode?: AuthMode
}

export default function AuthPage({ initialMode }: AuthPageProps) {
  const { session, loading } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const next = safeReturnPath(params.get('next'))

  const handleSuccess = () => {
    navigate(next, { replace: true })
  }

  return (
    <div
      data-zone="night"
      className="relative min-h-screen w-full overflow-x-hidden bg-[#070908] text-[#f4f6f5] flex items-center justify-center px-5 py-20 sm:px-8"
    >
      {/* Live Achilles WebGL Bands Shader */}
      <BandsShaderBackground
        className="fixed inset-0 h-full w-full"
        speed={0.25}
        scale={3.6}
        spacing={1.0}
        radius={0.42}
        mask={false}
      />

      {/* 13% Film Grain Overlay */}
      <div
        className="achilles-grain-overlay pointer-events-none fixed inset-0 z-10"
        aria-hidden="true"
        style={{ opacity: 0.13 }}
      />

      {/* Subtle Ambient Vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10 bg-[radial-gradient(circle_at_50%_45%,transparent_0%,rgba(7,9,8,0.52)_75%,rgba(7,9,8,0.88)_100%)]"
      />

      {/* Discreet Floating Home Link */}
      <Link
        to="/"
        className="fixed top-5 left-5 sm:top-7 sm:left-7 z-30 inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-black/35 px-3.5 py-1.5 text-xs text-[#9ca3af] backdrop-blur-md hover:border-white/[0.16] hover:text-[#f4f6f5] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/40"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Home</span>
      </Link>

      {/* Center-Aligned Liquid Glass Auth Card */}
      <div className="relative z-20 flex w-full max-w-[420px] justify-center">
        {loading ? (
          <div className="w-full rounded-2xl bg-gradient-to-b from-[#161b19]/50 to-[#0a0c0b]/70 backdrop-blur-2xl border border-white/[0.08] p-8 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16),inset_0_0_24px_rgba(0,255,136,0.03),0_32px_64px_-12px_rgba(0,0,0,0.85)] flex flex-col items-center justify-center min-h-[380px] text-center">
            <div className="size-7 rounded-full border-2 border-[#00FF88] border-t-transparent animate-spin mb-4" />
            <p className="text-xs font-mono text-[#9ca3af]">Checking session…</p>
          </div>
        ) : session ? (
          <div className="w-full rounded-2xl bg-gradient-to-b from-[#161b19]/50 to-[#0a0c0b]/70 backdrop-blur-2xl border border-white/[0.08] p-6 sm:p-8 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16),inset_0_0_24px_rgba(0,255,136,0.03),0_32px_64px_-12px_rgba(0,0,0,0.85)] space-y-6 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full border border-[#00FF88]/40 bg-[#00FF88]/10 text-[#00FF88]">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-plate text-2xl font-semibold text-[#f4f6f5]">Welcome back</h1>
              <p className="mt-1.5 text-sm text-[#9ca3af]">
                Signed in as <span className="font-mono text-[#00FF88]">{session.user.email || session.user.name}</span>
              </p>
            </div>
            <div className="space-y-3 pt-1">
              <Link
                to={next}
                className="w-full bg-[#00FF88] hover:bg-[#00e077] text-[#080808] font-semibold py-3 px-5 rounded-xl shadow-[0_0_24px_rgba(0,255,136,0.22)] transition-all inline-flex items-center justify-center gap-2 text-sm"
              >
                <span>Continue to Workspace</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <SignOutButton className="flex w-full min-h-11 items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-black/40 px-4 py-2.5 text-xs text-[#9ca3af] hover:text-[#f4f6f5] hover:bg-white/[0.04] transition-colors" />
            </div>
          </div>
        ) : (
          <AuthForm key={initialMode ?? 'default'} initialMode={initialMode} onSuccess={handleSuccess} />
        )}
      </div>
    </div>
  )
}
