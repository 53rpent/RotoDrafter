import { category } from './cardKind.ts'
import type { Card } from '../types.ts'

export interface DeckStats {
  total: number
  creatures: number
  noncreatures: number
  lands: number
}

export function deckStats(cards: Card[]): DeckStats {
  const stats: DeckStats = { total: cards.length, creatures: 0, noncreatures: 0, lands: 0 }
  for (const card of cards) {
    const kind = category(card)
    if (kind === 'land') stats.lands += 1
    else if (kind === 'creature') stats.creatures += 1
    else stats.noncreatures += 1
  }
  return stats
}
