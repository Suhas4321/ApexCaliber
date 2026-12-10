import { AlertTriangle, CheckCircle2, Dices, Lock, Play, RotateCcw, ShieldAlert, Zap } from 'lucide-react'
import { useState } from 'react'

export function TicTacToeSimulator() {
  const [board, setBoard] = useState<string[][]>([
    ['', '', ''],
    ['', '', ''],
    ['', '', ''],
  ])
  const [turn, setTurn] = useState<'X' | 'O'>('X')
  const [rows, setRows] = useState([0, 0, 0])
  const [cols, setCols] = useState([0, 0, 0])
  const [diag, setDiag] = useState(0)
  const [antiDiag, setAntiDiag] = useState(0)
  const [winner, setWinner] = useState<string | null>(null)

  const handleCellClick = (r: number, c: number) => {
    if (winner || board[r][c] !== '') return
    const sign = turn === 'X' ? 1 : -1
    const nextBoard = board.map((row, ri) => row.map((val, ci) => (ri === r && ci === c ? turn : val)))
    const nextRows = rows.map((v, i) => (i === r ? v + sign : v))
    const nextCols = cols.map((v, i) => (i === c ? v + sign : v))
    const nextDiag = r === c ? diag + sign : diag
    const nextAnti = r + c === 2 ? antiDiag + sign : antiDiag

    setBoard(nextBoard)
    setRows(nextRows)
    setCols(nextCols)
    setDiag(nextDiag)
    setAntiDiag(nextAnti)

    if (
      Math.abs(nextRows[r]) === 3 ||
      Math.abs(nextCols[c]) === 3 ||
      Math.abs(nextDiag) === 3 ||
      Math.abs(nextAnti) === 3
    ) {
      setWinner(`${turn} wins in O(1)!`)
    } else if (nextBoard.flat().every((cell) => cell !== '')) {
      setWinner('Draw — board full')
    } else {
      setTurn(turn === 'X' ? 'O' : 'X')
    }
  }

  const reset = () => {
    setBoard([
      ['', '', ''],
      ['', '', ''],
      ['', '', ''],
    ])
    setTurn('X')
    setRows([0, 0, 0])
    setCols([0, 0, 0])
    setDiag(0)
    setAntiDiag(0)
    setWinner(null)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
        <div className="flex items-center gap-2">
          <Zap size={15} className="text-cyan" />
          <span className="font-plate text-sm font-bold text-chalk">
            O(1) Row / Col / Diagonal Tally Simulator
          </span>
        </div>
        <button
          type="button"
          onClick={reset}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-line bg-panel-2 px-3 py-1 text-xs font-medium text-muted hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
        >
          <RotateCcw size={13} /> Reset
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[190px_1fr] gap-6 items-start">
        <div className="grid grid-cols-3 gap-1.5 w-[180px]" role="grid" aria-label="Tic Tac Toe board">
          {board.map((row, r) =>
            row.map((cell, c) => (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => handleCellClick(r, c)}
                disabled={Boolean(winner) || cell !== ''}
                aria-label={`Row ${r + 1} Col ${c + 1} ${cell || 'empty'}`}
                className="flex h-14 w-14 items-center justify-center rounded-lg border border-line bg-panel-2 font-mono text-lg font-bold text-chalk hover:border-line-strong disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
              >
                <span className={cell === 'X' ? 'text-cyan' : cell === 'O' ? 'text-amber' : ''}>
                  {cell}
                </span>
              </button>
            )),
          )}
        </div>

        <div className="space-y-3 text-xs font-mono">
          <div className="text-chalk font-semibold">
            {winner ? (
              <span className="text-emerald inline-flex items-center gap-1.5">
                <CheckCircle2 size={14} /> {winner}
              </span>
            ) : (
              <span>Next Turn: {turn} (sign = {turn === 'X' ? '+1' : '-1'})</span>
            )}
          </div>
          <div className="divide-y divide-line border-t border-b border-line">
            <div className="flex justify-between py-2">
              <span className="text-muted">rows[]</span>
              <span className="text-chalk">[{rows.join(', ')}]</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted">cols[]</span>
              <span className="text-chalk">[{cols.join(', ')}]</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted">diag / anti_diag</span>
              <span className="text-cyan">
                {diag} / {antiDiag}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function SnakeLadderSimulator() {
  const JUMPS: Record<number, { to: number; kind: 'ladder' | 'snake' }> = {
    4: { to: 25, kind: 'ladder' },
    42: { to: 88, kind: 'ladder' },
    97: { to: 18, kind: 'snake' },
  }
  const SCRIPTED_ROLLS = [3, 6, 4, 5, 2, 6, 3]
  const [pos, setPos] = useState(1)
  const [rollIdx, setRollIdx] = useState(0)
  const [log, setLog] = useState('Player starts at square 1. Click Roll Dice to trace jumps.')

  const rollNext = () => {
    if (pos === 100) return
    const roll = SCRIPTED_ROLLS[rollIdx % SCRIPTED_ROLLS.length]
    setRollIdx((i) => i + 1)
    const raw = pos + roll
    if (raw > 100) {
      setLog(`Rolled ${roll} -> ${raw} overshoots 100! Exact-finish guard keeps player at ${pos}.`)
      return
    }
    const jump = JUMPS[raw]
    if (jump) {
      setPos(jump.to)
      setLog(`Rolled ${roll} -> landed on ${raw} (${jump.kind.toUpperCase()} jump to ${jump.to})!`)
    } else {
      setPos(raw)
      setLog(`Rolled ${roll} -> moved cleanly to square ${raw}.`)
    }
  }

  const testOvershoot = () => {
    setPos(98)
    setLog('Placed at 98. Any roll > 2 will stay at 98 via exact-finish rule.')
  }

  const reset = () => {
    setPos(1)
    setRollIdx(0)
    setLog('Player reset to square 1.')
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
        <div className="flex items-center gap-2">
          <Dices size={15} className="text-cyan" />
          <span className="font-plate text-sm font-bold text-chalk">
            Deterministic Dice &amp; Jump Map Trace
          </span>
        </div>
        <span className="font-mono text-xs text-cyan">Square {pos} / 100</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={rollNext}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-action px-3.5 py-1.5 text-xs font-semibold text-white hover:brightness-110"
        >
          <Play size={13} /> Step Deterministic Roll
        </button>
        <button
          type="button"
          onClick={testOvershoot}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-xs font-medium text-chalk hover:bg-panel-3"
        >
          Jump to Square 98 (Test Exact Finish)
        </button>
        <button
          type="button"
          onClick={reset}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-xs text-muted hover:text-chalk"
        >
          <RotateCcw size={13} /> Reset
        </button>
      </div>

      <p className="font-mono text-xs text-chalk border-t border-line pt-3">{log}</p>
    </div>
  )
}

export function ChessSimulator() {
  const [blocker, setBlocker] = useState(true)
  const [piece, setPiece] = useState<'ROOK' | 'KNIGHT'>('ROOK')
  const valid = piece === 'KNIGHT' ? true : !blocker

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
        <span className="font-plate text-sm font-bold text-chalk">
          Polymorphic Piece Validator &amp; Path-Clear Check
        </span>
        <span className={`font-mono text-xs font-semibold ${valid ? 'text-emerald' : 'text-crimson'}`}>
          {valid ? 'LEGAL MOVE' : 'BLOCKED BY PIECE AT (2, 0)'}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <button
          type="button"
          onClick={() => setPiece('ROOK')}
          className={`min-h-[40px] rounded-lg border px-3 py-1.5 font-semibold ${
            piece === 'ROOK' ? 'border-[var(--study-accent)] bg-panel-2 text-chalk' : 'border-line text-muted'
          }`}
        >
          Rook (0,0) → (4,0)
        </button>
        <button
          type="button"
          onClick={() => setPiece('KNIGHT')}
          className={`min-h-[40px] rounded-lg border px-3 py-1.5 font-semibold ${
            piece === 'KNIGHT' ? 'border-[var(--study-accent)] bg-panel-2 text-chalk' : 'border-line text-muted'
          }`}
        >
          Knight (0,1) → (2,2)
        </button>
        <button
          type="button"
          onClick={() => setBlocker((b) => !b)}
          className="min-h-[40px] rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-amber font-medium"
        >
          {blocker ? 'Remove Blocker at (2,0)' : 'Place Blocker at (2,0)'}
        </button>
      </div>

      <p className="text-xs text-muted leading-relaxed border-t border-line pt-3">
        {piece === 'KNIGHT'
          ? 'Knight.can_move() checks L-shape delta {1, 2} and jumps cleanly regardless of intermediate blockers.'
          : blocker
            ? 'Rook.can_move() checks board.is_path_clear() along column 0 and rejects teleporting over (2, 0).'
            : 'Path along column 0 is clear — Rook slides cleanly and MoveCommand records undo state.'}
      </p>
    </div>
  )
}

export function UberDispatchSimulator() {
  const [rideStatus, setRideStatus] = useState<'REQUESTED' | 'ASSIGNED'>('REQUESTED')
  const [winner, setWinner] = useState<string | null>(null)
  const [surge, setSurge] = useState<100 | 150>(100)
  const [log, setLog] = useState('Ride #402 is REQUESTED. Simulate two drivers tapping Accept at once.')

  const raceAccept = () => {
    if (rideStatus === 'ASSIGNED') {
      setLog(`Blocked late accept: Ride already ASSIGNED to ${winner}.`)
      return
    }
    setRideStatus('ASSIGNED')
    setWinner('Driver A')
    setLog('[ATOMIC CAS] Driver A acquired ride lock (REQUESTED -> ASSIGNED). Driver B received 409 Already Taken.')
  }

  const reset = () => {
    setRideStatus('REQUESTED')
    setWinner(null)
    setLog('Ride #402 reset to REQUESTED.')
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
        <div className="flex items-center gap-2">
          <Lock size={14} className="text-cyan" />
          <span className="font-plate text-sm font-bold text-chalk">
            Atomic Ride Accept Race &amp; Surge Pricing
          </span>
        </div>
        <span className="font-mono text-xs text-cyan">
          Est. 8km Fare: ₹{(8 * 15 * surge) / 100} ({surge / 100}x)
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={raceAccept}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-action px-3.5 py-1.5 font-semibold text-white hover:brightness-110"
        >
          Simulate Concurrent Driver A &amp; B Accept
        </button>
        <button
          type="button"
          onClick={() => setSurge(surge === 100 ? 150 : 100)}
          className="min-h-[40px] rounded-lg border border-line bg-panel-2 px-3 py-1.5 font-medium text-amber"
        >
          Toggle Rain Surge ({surge === 100 ? '1.0x -> 1.5x' : '1.5x -> 1.0x'})
        </button>
        <button
          type="button"
          onClick={reset}
          className="min-h-[40px] rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-muted hover:text-chalk"
        >
          Reset
        </button>
      </div>

      <p className="font-mono text-xs text-chalk border-t border-line pt-3">
        Status: {rideStatus} {winner ? `(${winner})` : ''} · {log}
      </p>
    </div>
  )
}

export function ZerodhaOrderBookSimulator() {
  const [cash, setCash] = useState(1000)
  const [locked, setLocked] = useState(0)
  const [asks, setAsks] = useState([
    { price: 100, qty: 4, seq: 1 },
    { price: 102, qty: 4, seq: 2 },
  ])
  const [log, setLog] = useState('Available Cash: ₹1,000. Submit Limit Buy @ ₹105 for 6 shares.')

  const submitBuy = () => {
    const needed = 105 * 6
    if (cash < needed) {
      setLog(`Rejected: Insufficient free cash (need ₹${needed}, free ₹${cash}). Margin escrow prevents negative balance!`)
      return
    }
    const freeAfterEscrow = cash - needed
    const matchedCost = 4 * 100 + 2 * 102
    const refund = needed - matchedCost
    setCash(freeAfterEscrow + refund)
    setLocked(0)
    setAsks([{ price: 102, qty: 2, seq: 2 }])
    setLog(
      `Escrowed ₹${needed} upfront -> filled 4@₹100 + 2@₹102 (cost ₹${matchedCost}) -> refunded ₹${refund} price-improvement delta!`,
    )
  }

  const reset = () => {
    setCash(1000)
    setLocked(0)
    setAsks([
      { price: 100, qty: 4, seq: 1 },
      { price: 102, qty: 4, seq: 2 },
    ])
    setLog('Order book and cash reset.')
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
        <span className="font-plate text-sm font-bold text-chalk">
          Price-Time Priority Book &amp; Upfront Cash Escrow
        </span>
        <span className="font-mono text-xs text-emerald">Free Cash: ₹{cash} · Locked: ₹{locked}</span>
      </div>

      <div className="text-xs font-mono text-muted">
        Resting Sell Asks (Min-Heap): {asks.map((a) => `${a.qty} @ ₹${a.price} (seq ${a.seq})`).join(' · ')}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={submitBuy}
          className="min-h-[40px] rounded-lg bg-action px-3.5 py-1.5 font-semibold text-white hover:brightness-110"
        >
          Place Limit Buy: 6 shares @ ₹105
        </button>
        <button
          type="button"
          onClick={reset}
          className="min-h-[40px] rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-muted hover:text-chalk"
        >
          Reset
        </button>
      </div>

      <p className="font-mono text-xs text-chalk border-t border-line pt-3">{log}</p>
    </div>
  )
}

export function SwiggyOrderSimulator() {
  const [menuPrice, setMenuPrice] = useState(250)
  const quotedPrice = 250
  const [flatCoupon, setFlatCoupon] = useState(50)
  const stale = menuPrice !== quotedPrice

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
        <span className="font-plate text-sm font-bold text-chalk">
          Stale-Cart Price Check &amp; Stacked Coupon Chain
        </span>
        <span className={`font-mono text-xs font-semibold ${stale ? 'text-amber' : 'text-emerald'}`}>
          {stale ? 'STALE CART DETECTED' : `Payable: ₹${Math.max(0, quotedPrice - flatCoupon)}`}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => setMenuPrice(menuPrice === 250 ? 290 : 250)}
          className="min-h-[40px] rounded-lg border border-line bg-panel-2 px-3 py-1.5 font-medium text-amber"
        >
          {menuPrice === 250 ? 'Simulate Restaurant Raising Price (₹250 -> ₹290)' : 'Restore Menu Price (₹250)'}
        </button>
        <button
          type="button"
          onClick={() => setFlatCoupon(flatCoupon === 50 ? 300 : 50)}
          className="min-h-[40px] rounded-lg border border-line bg-panel-2 px-3 py-1.5 font-medium text-chalk"
        >
          Toggle Coupon ({flatCoupon === 50 ? '₹50 -> ₹300 Floor Test' : '₹50'})
        </button>
      </div>

      <p className="text-xs text-muted border-t border-line pt-3 leading-relaxed">
        {stale
          ? `Checkout aborted safely: Cart snapshot quoted ₹${quotedPrice}, live catalog now charges ₹${menuPrice}. Refresh cart before payment!`
          : `Cart price verified (₹${quotedPrice}). Applying ₹${flatCoupon} discount floors cleanly at ₹${Math.max(0, quotedPrice - flatCoupon)} (never negative).`}
      </p>
    </div>
  )
}

export function RateLimiterQueueSimulator() {
  const [retries, setRetries] = useState(4)
  const maxRetries = 3
  const routedToDlq = retries > maxRetries

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
        <div className="flex items-center gap-2">
          <ShieldAlert size={14} className="text-cyan" />
          <span className="font-plate text-sm font-bold text-chalk">
            Poison-Pill DLQ &amp; Quota Protection
          </span>
        </div>
        <span className={`font-mono text-xs font-semibold ${routedToDlq ? 'text-amber' : 'text-emerald'}`}>
          {routedToDlq ? 'MOVED TO DLQ' : 'PROCESSED CLEANLY'}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => setRetries((r) => (r >= 5 ? 1 : r + 1))}
          className="min-h-[40px] rounded-lg bg-action px-3.5 py-1.5 font-semibold text-white hover:brightness-110"
        >
          Cycle Message Failure Count (Current: {retries} / Max {maxRetries})
        </button>
      </div>

      <p className="text-xs text-muted border-t border-line pt-3 leading-relaxed">
        {routedToDlq ? (
          <span className="inline-flex items-center gap-1.5 text-amber">
            <AlertTriangle size={13} /> Failures ({retries}) &gt; max_retries ({maxRetries}): isolated to Dead-Letter Queue so healthy partition messages keep flowing.
          </span>
        ) : (
          `Failures (${retries}) <= max_retries (${maxRetries}): worker retries cleanly without triggering DLQ.`
        )}
      </p>
    </div>
  )
}
