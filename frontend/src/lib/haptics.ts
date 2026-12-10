// Haptic feedback for touch devices.
//
// Android (Chrome, Samsung Internet, Firefox): the standard Vibration API.
// iOS Safari has no Vibration API. Toggling an <input type="checkbox" switch>
// fires the system "selection" haptic (Safari 17.4+), so iOS gets one light tap
// per call. It only fires inside a user gesture, so on iOS the tap on press is
// reliable and later result pulses may be silent. iOS users can turn it off
// with Settings > Sounds & Haptics > System Haptics.
//
// Desktop (fine pointer) never buzzes. Callers never need to check support.

export type HapticKind = 'tap' | 'success' | 'error'

// Short on purpose: confirmation, not alarm. Success = two light pulses,
// error = two firmer pulses with a longer gap, so they differ without looking.
const PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 8,
  success: [12, 60, 12],
  error: [30, 90, 30],
}

const isTouch = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true

function iosSwitchTap() {
  const label = document.createElement('label')
  label.setAttribute('aria-hidden', 'true')
  label.style.display = 'none'
  const input = document.createElement('input')
  input.type = 'checkbox'
  input.setAttribute('switch', '')
  input.tabIndex = -1
  label.appendChild(input)
  document.body.appendChild(label)
  label.click()
  label.remove()
}

export function haptic(kind: HapticKind) {
  if (!isTouch()) return
  try {
    if (typeof navigator.vibrate === 'function') navigator.vibrate(PATTERNS[kind])
    else iosSwitchTap()
  } catch {
    // Haptics are a nicety; never let them break the action that called them.
  }
}
