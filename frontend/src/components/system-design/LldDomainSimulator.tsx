import BookMyShowSimulator from './lld/BookMyShowSimulator'
import ElevatorSimulator from './lld/ElevatorSimulator'
import {
  ChessSimulator,
  RateLimiterQueueSimulator,
  SnakeLadderSimulator,
  SwiggyOrderSimulator,
  TicTacToeSimulator,
  UberDispatchSimulator,
  ZerodhaOrderBookSimulator,
} from './lld/ExtendedLldSimulators'
import NotificationRouterSimulator from './lld/NotificationRouterSimulator'
import ParkingLotSimulator from './lld/ParkingLotSimulator'
import SplitwiseSimulator from './lld/SplitwiseSimulator'

interface Props {
  problemId: string
  problemTitle: string
}

export default function LldDomainSimulator({ problemId }: Props) {
  return (
    <div className="border-t border-b border-line py-5 space-y-4 select-none">
      {problemId === 'lld-01-parking-lot' && <ParkingLotSimulator />}
      {problemId === 'lld-02-splitwise' && <SplitwiseSimulator />}
      {problemId === 'lld-03-bookmyshow' && <BookMyShowSimulator />}
      {problemId === 'lld-04-elevator' && <ElevatorSimulator />}
      {problemId === 'lld-05-notification-router' && <NotificationRouterSimulator />}
      {problemId === 'lld-06-tic-tac-toe' && <TicTacToeSimulator />}
      {problemId === 'lld-07-snake-and-ladder' && <SnakeLadderSimulator />}
      {problemId === 'lld-08-chess' && <ChessSimulator />}
      {problemId === 'lld-09-uber' && <UberDispatchSimulator />}
      {problemId === 'lld-10-zerodha' && <ZerodhaOrderBookSimulator />}
      {problemId === 'lld-11-swiggy' && <SwiggyOrderSimulator />}
      {problemId === 'lld-12-rate-limiter-queue' && <RateLimiterQueueSimulator />}
    </div>
  )
}
