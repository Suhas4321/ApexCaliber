/** Keep return destinations on this site, even when they came from a URL or browser storage. */
export function safeReturnPath(value: string | null | undefined): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/home'
  try {
    const base = 'https://apexcaliber.invalid'
    const target = new URL(value, base)
    if (target.origin !== base || /^\/(?:sign-in|sign-up|auth|auth\/callback)(?:\/|$)/.test(target.pathname)) return '/home'
    return `${target.pathname}${target.search}${target.hash}`
  } catch {
    return '/home'
  }
}

export function signInPath(returnTo: string): string {
  return `/sign-in?next=${encodeURIComponent(safeReturnPath(returnTo))}`
}

export const AUTH_RETURN_KEY = 'apex-auth-return'
