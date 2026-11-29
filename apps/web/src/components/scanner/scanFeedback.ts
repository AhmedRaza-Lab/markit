// Sound and vibration for every scan, so a teacher can look at the student instead of the screen.
// Beeps are made with the browser's AudioContext (no sound files). Green = one high beep, orange = two, red = one low buzz.
// The mute choice is remembered on this device.
import type { ScanResponse } from '../../api/contracts'

export type Tone = 'good' | 'late' | 'info' | 'bad'
export const toneOf = (r: ScanResponse): Tone =>
  r.result === 'ACCEPTED' ? (r.status === 'PRESENT' ? 'good' : r.status === 'LATE' ? 'late' : 'bad') : r.result === 'DUPLICATE' ? 'info' : 'bad'

const KEY = 'markit.scan.muted'
export const isMuted = () => localStorage.getItem(KEY) === '1'
export const setMuted = (m: boolean) => localStorage.setItem(KEY, m ? '1' : '0')

let ctx: AudioContext | null = null
function beep(freq: number, at: number, len: number, wave: OscillatorType = 'sine') {
  ctx ??= new AudioContext()
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.type = wave; o.frequency.value = freq
  g.gain.setValueAtTime(0.0001, ctx.currentTime + at); g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + len)
  o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + at); o.stop(ctx.currentTime + at + len + 0.02)
}

export function feedback(tone: Tone) {
  if (isMuted()) return
  try {
    if (tone === 'good') beep(1040, 0, 0.12)
    else if (tone === 'late') { beep(780, 0, 0.1); beep(780, 0.16, 0.1) }
    else if (tone === 'info') beep(660, 0, 0.14, 'triangle')
    else beep(180, 0, 0.35, 'sawtooth')
    navigator.vibrate?.(tone === 'bad' ? [120, 60, 120] : 60)
  } catch { /* audio can be blocked until the first tap; that is fine */ }
}
