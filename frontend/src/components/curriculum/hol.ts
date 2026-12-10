/**
 * Pure simulation logic for HolBlockingSimulator (Networking Tier A, 03_NETWORKS § 6).
 *
 * Compares loading N equal resources across three transports under optional packet loss on one stream:
 *  - HTTP/1.1 (separate connections by default, or 1 shared sequential connection to show app-layer HOL);
 *  - HTTP/2   (1 TCP connection, multiplexed streams — TCP HOL stalls all streams after a gap);
 *  - HTTP/3   (1 QUIC connection over UDP, independent streams — loss only delays the affected stream).
 *
 * Timing convention (deterministic, in round trips):
 *  - Handshake = 1 RTT (each TCP connection or the QUIC connection).
 *  - Request + response delivery = 1 RTT per stream when lossless; +1 RTT retransmit if that stream drops a packet.
 */
export type HttpVersion = 'http1' | 'http2' | 'http3'
export type HolConfig = { resources?: string[]; drop_stream?: number }

export type CellKind = 'handshake' | 'send' | 'lost' | 'blocked' | 'retry' | 'done' | 'wait'

export type StreamResult = {
  id: string
  finishRtt: number
  blockedByTcp: boolean
}

export type LaneResult = {
  version: HttpVersion
  label: string
  transport: string
  connections: number
  handshakes: number
  streams: StreamResult[]
  allDoneRtt: number
  cells: Record<string, CellKind[]> // stream id -> state for RTT 1..maxRtt
}

export function simulateHol(
  resources: string[] = ['R1', 'R2', 'R3'],
  dropStreamIndex: number | null = null,
  singleHttp1Conn = false,
): LaneResult[] {
  const n = resources.length

  // HTTP/1.1: separate connections (default) vs 1 shared sequential connection (app-layer HOL).
  const h1Streams: StreamResult[] = []
  let cursor = 1 // handshake finishes at RTT 1
  for (let i = 0; i < n; i++) {
    const lost = dropStreamIndex === i
    if (singleHttp1Conn) {
      const finish = cursor + 1 + (lost ? 1 : 0)
      h1Streams.push({ id: resources[i], finishRtt: finish, blockedByTcp: false })
      cursor = finish
    } else {
      const finish = 2 + (lost ? 1 : 0)
      h1Streams.push({ id: resources[i], finishRtt: finish, blockedByTcp: false })
    }
  }

  // HTTP/2: 1 TCP connection; any lost segment stalls delivery on every concurrent stream until retransmit.
  const hasLoss = dropStreamIndex !== null && dropStreamIndex >= 0 && dropStreamIndex < n
  const h2Streams: StreamResult[] = resources.map((id, i) => ({
    id,
    finishRtt: hasLoss ? 3 : 2,
    blockedByTcp: hasLoss && i !== dropStreamIndex,
  }))

  // HTTP/3 (QUIC): 1 connection, independent streams; only the lost stream waits +1 RTT.
  const h3Streams: StreamResult[] = resources.map((id, i) => ({
    id,
    finishRtt: dropStreamIndex === i ? 3 : 2,
    blockedByTcp: false,
  }))

  const maxRtt = Math.max(
    ...h1Streams.map((s) => s.finishRtt),
    ...h2Streams.map((s) => s.finishRtt),
    ...h3Streams.map((s) => s.finishRtt),
  )

  const buildCells = (
    version: HttpVersion,
    streams: StreamResult[],
  ): Record<string, CellKind[]> => {
    const cells: Record<string, CellKind[]> = {}
    if (version === 'http1' && singleHttp1Conn) {
      let startAfter = 1 // RTT 1 is the single handshake
      streams.forEach((s, i) => {
        const lost = dropStreamIndex === i
        const row: CellKind[] = []
        for (let rtt = 1; rtt <= maxRtt; rtt++) {
          if (rtt === 1) row.push(i === 0 ? 'handshake' : 'wait')
          else if (rtt <= startAfter) row.push('wait')
          else if (lost && rtt === startAfter + 1) row.push('lost')
          else if (lost && rtt === startAfter + 2) row.push('retry')
          else if (!lost && rtt === startAfter + 1) row.push('done')
          else row.push('wait')
        }
        startAfter = s.finishRtt
        cells[s.id] = row
      })
      return cells
    }

    streams.forEach((s, i) => {
      const lost = dropStreamIndex === i
      const row: CellKind[] = []
      for (let rtt = 1; rtt <= maxRtt; rtt++) {
        if (rtt === 1) {
          row.push(version === 'http1' || i === 0 ? 'handshake' : 'wait')
        } else if (rtt === 2) {
          if (lost) row.push('lost')
          else if (s.blockedByTcp) row.push('blocked')
          else row.push('done')
        } else if (rtt === 3 && s.finishRtt === 3) {
          row.push(lost ? 'retry' : 'done')
        } else {
          row.push('wait')
        }
      }
      cells[s.id] = row
    })
    return cells
  }

  return [
    {
      version: 'http1',
      label: singleHttp1Conn ? 'HTTP/1.1 (1 conn)' : 'HTTP/1.1 (separate)',
      transport: singleHttp1Conn ? '1 TCP connection, one file at a time' : `${n} TCP connections, ${n} handshakes`,
      connections: singleHttp1Conn ? 1 : n,
      handshakes: singleHttp1Conn ? 1 : n,
      streams: h1Streams,
      allDoneRtt: Math.max(...h1Streams.map((s) => s.finishRtt)),
      cells: buildCells('http1', h1Streams),
    },
    {
      version: 'http2',
      label: 'HTTP/2 (TCP)',
      transport: `1 TCP connection, ${n} streams`,
      connections: 1,
      handshakes: 1,
      streams: h2Streams,
      allDoneRtt: Math.max(...h2Streams.map((s) => s.finishRtt)),
      cells: buildCells('http2', h2Streams),
    },
    {
      version: 'http3',
      label: 'HTTP/3 (QUIC)',
      transport: `1 QUIC connection over UDP, ${n} streams`,
      connections: 1,
      handshakes: 1,
      streams: h3Streams,
      allDoneRtt: Math.max(...h3Streams.map((s) => s.finishRtt)),
      cells: buildCells('http3', h3Streams),
    },
  ]
}
