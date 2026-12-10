/**
 * Pure calculation logic for UrlJourneySimulator (Networking Tier A, net-m5-type-a-url).
 * Models hops when opening a URL: DNS lookup, TCP handshake, TLS handshake, HTTP request,
 * reverse proxy, app, response. Tracks round trips and illustrative TTFB latency.
 */

export type UrlJourneyConfig = {
  default_rtt_ms?: number
}

export type UrlJourneyOptions = {
  rttMs: 20 | 150
  secondVisit: boolean
  http3: boolean
}

export type JourneyHop = {
  id: 'dns' | 'tcp' | 'tls' | 'request' | 'proxy' | 'app' | 'response'
  label: string
  rtts: number
  ms: number
  skipped: boolean
  status: string
}

export type UrlJourneyRun = {
  totalRtts: number
  networkTtfbMs: number
  hops: JourneyHop[]
}

export function simulateUrlJourney(opts: UrlJourneyOptions): UrlJourneyRun {
  const { rttMs, secondVisit, http3 } = opts

  const dnsRtts = secondVisit ? 0 : 1
  const tcpRtts = secondVisit ? 0 : http3 ? 0 : 1
  const tlsRtts = secondVisit ? 0 : 1
  const httpRoundTripRtts = 1

  const hops: JourneyHop[] = [
    {
      id: 'dns',
      label: 'DNS lookup',
      rtts: dnsRtts,
      ms: dnsRtts * rttMs,
      skipped: secondVisit,
      status: secondVisit ? 'Skipped (cached)' : '1 RTT (name -> IP)',
    },
    {
      id: 'tcp',
      label: 'TCP handshake',
      rtts: tcpRtts,
      ms: tcpRtts * rttMs,
      skipped: secondVisit || http3,
      status: secondVisit ? 'Skipped (reused)' : http3 ? 'Skipped (QUIC over UDP)' : '1 RTT (SYN/SYN-ACK)',
    },
    {
      id: 'tls',
      label: http3 ? 'QUIC + TLS handshake' : 'TLS handshake',
      rtts: tlsRtts,
      ms: tlsRtts * rttMs,
      skipped: secondVisit,
      status: secondVisit
        ? 'Skipped (reused)'
        : http3
          ? '1 RTT (transport + TLS 1.3 combined)'
          : '1 RTT (TLS 1.3 keys)',
    },
    {
      id: 'request',
      label: 'HTTP request',
      rtts: 0.5,
      ms: 0.5 * rttMs,
      skipped: false,
      status: '0.5 RTT out to edge',
    },
    {
      id: 'proxy',
      label: 'Reverse proxy',
      rtts: 0,
      ms: 0,
      skipped: false,
      status: 'Edge hop (forwards inside VPC)',
    },
    {
      id: 'app',
      label: 'App server',
      rtts: 0,
      ms: 0,
      skipped: false,
      status: 'Runs your route/DB query',
    },
    {
      id: 'response',
      label: 'HTTP response',
      rtts: 0.5,
      ms: 0.5 * rttMs,
      skipped: false,
      status: '0.5 RTT back (first byte arrives)',
    },
  ]

  const totalRtts = dnsRtts + tcpRtts + tlsRtts + httpRoundTripRtts
  return {
    totalRtts,
    networkTtfbMs: totalRtts * rttMs,
    hops,
  }
}
