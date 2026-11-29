// Demo only: card tokens to try in the scanner while mocks are on (the real backend has no such route).
import type { DemoCard } from '../contracts'
import { get, qs } from '../client'

export const demoCards = (sessionId: number) => get<DemoCard[]>(`/demo/cards${qs({ sessionId })}`)
