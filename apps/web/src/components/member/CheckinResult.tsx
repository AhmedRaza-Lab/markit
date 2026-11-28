// What a member sees after a check-in try (spec S7, Figma 18/19/20).
// SuccessScreen = the full mint screen. ProblemSheet = the white bottom sheet for expired, already marked,
// wrong class, code not live and other errors. Both move keyboard focus to their title when they appear.
import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../Button'
import { Icon, type IconName } from '../Icon'
import { StatusBadge, timeOf } from '../StatusBadge'

export type CheckinMethod = 'QR' | 'CODE'
export type Success = { status: 'PRESENT' | 'LATE'; className: string; checkedInAt: string; method: CheckinMethod }
export type Problem = 'expired' | 'already' | 'wrongClass' | 'notLive' | 'notMarkIt' | 'failed'

const METHOD_LABEL: Record<CheckinMethod, string> = { QR: 'QR scan', CODE: 'Class code' }

// Puts focus on the heading when the result appears, so screen readers read it out.
function useFocusTitle() {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => ref.current?.focus(), [])
  return ref
}

export function SuccessScreen({ result, onDone }: { result: Success; onDone: () => void }) {
  const titleRef = useFocusTitle()
  const late = result.status === 'LATE'
  const date = new Date(result.checkedInAt).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })

  return (
    <div className="flex flex-1 flex-col bg-success-subtle px-6 pt-16 pb-6 text-ink">
      <div className="flex flex-1 flex-col items-center gap-4 text-center">
        {/* Big check in a soft halo */}
        <span className={`grid size-28 place-items-center rounded-full ${late ? 'bg-warning/15' : 'bg-success/15'}`}>
          <span className={`grid size-20 place-items-center rounded-full text-white ${late ? 'bg-warning' : 'bg-success'}`}>
            <Icon name={late ? 'clock' : 'check'} className="size-10" />
          </span>
        </span>

        <h1 ref={titleRef} tabIndex={-1} className="mt-2 text-2xl font-bold tracking-[-0.02em] outline-none">
          You're marked <span className={late ? 'text-warning' : 'text-success'}>{late ? 'Late' : 'Present'}</span>
        </h1>
        <p className="text-sm text-muted">{result.className}</p>

        {/* Detail card: only what the API sent us */}
        <dl className="w-full divide-y divide-line rounded-xl border border-line bg-white text-left text-sm">
          <div className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-muted">Time</dt>
            <dd className="font-semibold tabular-nums">
              <time dateTime={result.checkedInAt}>{timeOf(result.checkedInAt)}</time> · {date}
            </dd>
          </div>
          <div className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-muted">Method</dt>
            <dd className="font-semibold">{METHOD_LABEL[result.method]}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="text-muted">Status</dt>
            <dd><StatusBadge status={result.status} /></dd>
          </div>
        </dl>
      </div>

      <div className="mt-8 flex flex-col gap-3">
        <Button onClick={onDone}>Done</Button>
        <Link to="/attendance"
          className="flex h-10 items-center justify-center rounded-[10px] border border-line bg-white text-sm font-semibold hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary max-md:h-11">
          View my history
        </Link>
      </div>
    </div>
  )
}

// Text and look for each problem. `message` is the server's own sentence, used where we have no better words.
function problemCopy(problem: Problem, message: string): { icon: IconName; tone: string; title: string; body: string } {
  switch (problem) {
    case 'expired':
      return { icon: 'alert', tone: 'bg-danger-subtle text-danger', title: 'This QR code has expired',
        body: "Class QR codes change every 30 seconds, so a photo of one won't work. Scan the code on your teacher's screen again." }
    case 'already':
      return { icon: 'check', tone: 'bg-primary-subtle text-primary', title: "You're already marked",
        body: 'No need to scan again. Your attendance for this class is saved.' }
    case 'wrongClass':
      return { icon: 'alert', tone: 'bg-warning-subtle text-warning', title: "You're not in this class",
        body: 'If this is wrong, ask your teacher to mark you.' }
    case 'notLive':
      return { icon: 'info', tone: 'bg-warning-subtle text-warning', title: "That code isn't live",
        body: 'Check the code on the board and try again.' }
    case 'notMarkIt':
      return { icon: 'alert', tone: 'bg-danger-subtle text-danger', title: "This isn't a class QR code",
        body: "Scan the QR code shown on your teacher's screen." }
    default:
      return { icon: 'alert', tone: 'bg-danger-subtle text-danger', title: "Couldn't mark attendance", body: message }
  }
}

type SheetProps = {
  problem: Problem
  message: string
  onRetry: () => void // back to the camera
  onUseCode: () => void // back to the camera with the code field focused
}

export function ProblemSheet({ problem, message, onRetry, onUseCode }: SheetProps) {
  const titleRef = useFocusTitle()
  const copy = problemCopy(problem, message)
  const scanAgain = problem === 'expired' || problem === 'notMarkIt' || problem === 'failed'

  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <span className={`grid size-16 place-items-center rounded-full ${copy.tone}`}>
        <Icon name={copy.icon} className="size-7" />
      </span>
      <h2 ref={titleRef} tabIndex={-1} className="text-xl font-bold tracking-[-0.01em] outline-none">{copy.title}</h2>
      <p className="max-w-[320px] text-sm text-muted">{copy.body}</p>
      <div className="mt-2 flex w-full flex-col gap-3">
        {scanAgain ? (
          <>
            <Button onClick={onRetry}>Scan again</Button>
            <Button variant="secondary" onClick={onUseCode}>Enter class code instead</Button>
          </>
        ) : problem === 'notLive' ? (
          <Button onClick={onUseCode}>Enter the code again</Button>
        ) : (
          <Button onClick={onRetry}>{problem === 'already' ? 'OK, got it' : 'OK'}</Button>
        )}
      </div>
    </div>
  )
}
