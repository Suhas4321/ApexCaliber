/**
 * Pure RFC 9293 Figure 5 TCP state transition table for TcpLifecycleSimulator (net-m2-tcp-lifecycle).
 * Covers the 3-way handshake, 4-way close (client-first or server-first), and passive-close leak
 * when the server application never calls close().
 */

export type TcpState =
  | 'CLOSED'
  | 'LISTEN'
  | 'SYN_SENT'
  | 'SYN_RECEIVED'
  | 'ESTABLISHED'
  | 'FIN_WAIT_1'
  | 'FIN_WAIT_2'
  | 'CLOSE_WAIT'
  | 'LAST_ACK'
  | 'TIME_WAIT'

export type CloseFirst = 'client' | 'server'
export type TcpSegmentLabel = 'SYN' | 'SYN-ACK' | 'ACK' | 'FIN'

export type TcpLifecycleConfig = {
  close_first?: CloseFirst
  never_close?: boolean
}

export type TcpLifecycleOptions = {
  closeFirst: CloseFirst
  neverClose: boolean
}

export type TcpSegmentStep = {
  from: 'client' | 'server'
  to: 'client' | 'server'
  segment: TcpSegmentLabel
  phase: 'open' | 'close'
  client: TcpState
  server: TcpState
  note: string
}

export type TcpLifecycleRun = {
  initial: { client: TcpState; server: TcpState }
  steps: TcpSegmentStep[]
  stuckCloseWait: boolean
}

const OPEN_STEPS: TcpSegmentStep[] = [
  {
    from: 'client',
    to: 'server',
    segment: 'SYN',
    phase: 'open',
    client: 'SYN_SENT',
    server: 'SYN_RECEIVED',
    note: 'Client sends SYN; server receives it and prepares SYN-ACK.',
  },
  {
    from: 'server',
    to: 'client',
    segment: 'SYN-ACK',
    phase: 'open',
    client: 'ESTABLISHED',
    server: 'SYN_RECEIVED',
    note: 'Server sends SYN-ACK; client receives it and enters ESTABLISHED.',
  },
  {
    from: 'client',
    to: 'server',
    segment: 'ACK',
    phase: 'open',
    client: 'ESTABLISHED',
    server: 'ESTABLISHED',
    note: 'Client ACKs SYN-ACK; both sides are now ESTABLISHED.',
  },
]

const CLOSE_CLIENT_FIRST: TcpSegmentStep[] = [
  {
    from: 'client',
    to: 'server',
    segment: 'FIN',
    phase: 'close',
    client: 'FIN_WAIT_1',
    server: 'CLOSE_WAIT',
    note: 'Client closes first and sends FIN; server receives FIN into CLOSE_WAIT.',
  },
  {
    from: 'server',
    to: 'client',
    segment: 'ACK',
    phase: 'close',
    client: 'FIN_WAIT_2',
    server: 'CLOSE_WAIT',
    note: 'Server kernel ACKs FIN; client waits in FIN_WAIT_2 for server FIN.',
  },
  {
    from: 'server',
    to: 'client',
    segment: 'FIN',
    phase: 'close',
    client: 'FIN_WAIT_2',
    server: 'LAST_ACK',
    note: 'Server app calls close() and sends its own FIN.',
  },
  {
    from: 'client',
    to: 'server',
    segment: 'ACK',
    phase: 'close',
    client: 'TIME_WAIT',
    server: 'CLOSED',
    note: 'Client ACKs and holds TIME_WAIT for 2 x MSL (60 s on Linux); server is CLOSED.',
  },
]

const CLOSE_SERVER_FIRST: TcpSegmentStep[] = [
  {
    from: 'server',
    to: 'client',
    segment: 'FIN',
    phase: 'close',
    client: 'CLOSE_WAIT',
    server: 'FIN_WAIT_1',
    note: 'Server closes first and sends FIN; client enters CLOSE_WAIT.',
  },
  {
    from: 'client',
    to: 'server',
    segment: 'ACK',
    phase: 'close',
    client: 'CLOSE_WAIT',
    server: 'FIN_WAIT_2',
    note: 'Client ACKs FIN; server waits in FIN_WAIT_2.',
  },
  {
    from: 'client',
    to: 'server',
    segment: 'FIN',
    phase: 'close',
    client: 'LAST_ACK',
    server: 'FIN_WAIT_2',
    note: 'Client calls close() and sends its own FIN.',
  },
  {
    from: 'server',
    to: 'client',
    segment: 'ACK',
    phase: 'close',
    client: 'CLOSED',
    server: 'TIME_WAIT',
    note: 'Server ACKs and holds TIME_WAIT for 2 x MSL; TIME_WAIT lands on the server.',
  },
]

export function simulateTcpLifecycle(opts: TcpLifecycleOptions): TcpLifecycleRun {
  const initial = { client: 'CLOSED' as TcpState, server: 'LISTEN' as TcpState }

  if (opts.neverClose) {
    return {
      initial,
      steps: [...OPEN_STEPS, ...CLOSE_CLIENT_FIRST.slice(0, 2)],
      stuckCloseWait: true,
    }
  }

  const closeSteps = opts.closeFirst === 'server' ? CLOSE_SERVER_FIRST : CLOSE_CLIENT_FIRST
  return {
    initial,
    steps: [...OPEN_STEPS, ...closeSteps],
    stuckCloseWait: false,
  }
}
