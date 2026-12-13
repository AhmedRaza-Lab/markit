// My QR (plan D2): the student's own code, big and high contrast so a teacher's camera or a USB scanner reads it from 30 cm.
// It replaces the old student scan page. Buttons: Print card (ID-card layout) and Download PNG. The screen is kept awake while open.
import { useEffect } from 'react'
import { myQr } from '../api/endpoints/people'
import { useApi } from '../lib/useApi'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { downloadCardPng } from '../components/members/IdCard'
import { QrDisplay } from '../components/qr/QrDisplay'
import { printCards } from '../components/qr/printCards'
import { useToast } from '../components/Toast'
import { ErrorCard, Skeleton } from '../components/States'

export default function MyQr() {
  const { data, error, reload } = useApi(myQr, [])
  const toast = useToast()

  // Keep the screen on while the QR is shown (not every browser supports this; it is only a nicety).
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }
    nav.wakeLock?.request('screen').then((l) => { lock = l }).catch(() => {})
    return () => { lock?.release().catch(() => {}) }
  }, [])

  const classes = data?.classes.slice(0, 2).join(', ') ?? ''
  return (
    <div className="mx-auto flex max-w-[460px] flex-col gap-5">
      <PageHeader title="My QR" subtitle={['Show this to your teacher or at the kiosk.']} />
      {error ? <ErrorCard title="Couldn't load your QR" reason={error.message} onRetry={reload} /> : (
        <section className="flex flex-col items-center gap-5 rounded-card border border-line bg-white shadow-card p-6 max-md:p-5">
          {data ? <QrDisplay svg={data.svg} size={320} label={`Your QR code for ID ${data.code}`} /> : <Skeleton className="size-72 rounded-panel" />}
          {data && (
            <div className="w-full text-center">
              <p className="font-display text-xl font-semibold tracking-[-0.01em]">{data.name}</p>
              <p className="mt-0.5 text-sm text-muted tabular-nums">{data.code} · {data.orgName}</p>
              {data.classes.length > 0 && <p className="mt-2 text-label text-muted">{data.classes.join(' · ')}</p>}
              {data.version > 1 && <p className="mt-2 text-xs text-muted">Card v{data.version}. Your old card was replaced and no longer works.</p>}
            </div>
          )}
          <p className="flex items-center gap-2 text-label text-muted"><Icon name="info" className="size-4" /> Turn your screen brightness up.</p>
          <div className="flex w-full flex-wrap gap-3">
            <Button variant="secondary" disabled={!data} className="flex-1" onClick={() => data && downloadCardPng({ orgName: data.orgName, name: data.name, code: data.code, classes, qrSvg: data.svg })}>Download PNG</Button>
            <Button disabled={!data} className="flex-1"
              onClick={() => { if (!data) return; try { printCards([{ name: data.name, code: data.code, orgName: data.orgName, classes, svg: data.svg }]) } catch (e) { toast.error((e as Error).message) } }}>Print card</Button>
          </div>
        </section>
      )}
    </div>
  )
}
