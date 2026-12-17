import type { Card } from '../types.ts'

export interface NameIndex {
  cards: Card[]
  byKey: Map<string, Card[]>
}

export function normalizeCardName(raw: string): string {
  let text = raw.normalize('NFKD').replace(/\p{M}/gu, '')
  text = text.replace(/[‘’ʼ′`]/g, "'")
  text = text.replace(/\s*\[[^\]]*]\s*/g, ' ')
  text = text.replace(/\s*\([^)]*\)\s*/g, ' ')
  text = text.toLowerCase()
  text = text.replace(/\b(non-foil|nonfoil|foil|etched)\b/g, ' ')
  text = text.replace(/'/g, '')
  text = text.replace(/[-–—]/g, ' ')
  text = text.replace(/\s*\/+\s*/g, ' // ')
  text = text.replace(/[^a-z0-9/ ]+/g, ' ')
  text = text.replace(/\s*\/\/\s*/g, ' // ')
  text = text.replace(/\s+/g, ' ').trim()
  return text
}

export function candidateKeys(raw: string): string[] {
  const left = (raw.split('|')[0] ?? raw).trim()
  const keys = [normalizeCardName(left)]
  const withoutCount = left.replace(/^\s*\d+\s*[x×]?\s+/i, '')
  if (withoutCount !== left) keys.push(normalizeCardName(withoutCount))
  return [...new Set(keys.filter(Boolean))]
}

export function buildNameIndex(cards: Card[]): NameIndex {
  const byKey = new Map<string, Card[]>()
  const add = (key: string, card: Card) => {
    if (!key) return
    const list = byKey.get(key)
    if (!list) {
      byKey.set(key, [card])
      return
    }
    if (!list.some((entry) => entry.id === card.id)) list.push(card)
  }

  for (const card of cards) {
    const full = normalizeCardName(card.name)
    add(full, card)
    for (const face of full.split(' // ')) {
      if (face !== full) add(face, card)
    }
  }

  return { cards, byKey }
}

export function resolveName(index: NameIndex, raw: string): Card[] {
  for (const key of candidateKeys(raw)) {
    const hits = index.byKey.get(key)
    if (!hits?.length) continue
    const exact = hits.filter((card) => normalizeCardName(card.name) === key)
    const chosen = exact.length > 0 ? exact : hits
    const names = new Set(chosen.map((card) => normalizeCardName(card.name)))
    return index.cards.filter((card) => names.has(normalizeCardName(card.name)))
  }
  return []
}
