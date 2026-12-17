import { category } from './cardKind.ts'
import type { Card } from '../types.ts'

export function cardMatches(card: Card, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  if (card.name.toLowerCase().includes(q)) return true
  if (card.typeLine.toLowerCase().includes(q)) return true
  if (q === 'land' && category(card) === 'land') return true
  if (q === 'creature' && category(card) === 'creature') return true
  if (/^\d+(\.\d+)?$/.test(q) && card.cmc === Number(q)) return true
  if (/^[wubrgc]+$/.test(q)) {
    const wanted = q.toUpperCase().split('')
    const colors = card.colors.filter((color) => 'WUBRG'.includes(color))
    if (wanted.every((color) => color === 'C')) return colors.length === 0
    if (wanted.includes('C')) return false
    return wanted.every((color) => colors.includes(color))
  }
  return false
}
