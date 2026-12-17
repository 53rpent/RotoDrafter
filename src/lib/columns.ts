import { category } from './cardKind.ts'
import type { Card, DeckState, SortMode } from '../types.ts'

export interface DeckColumn {
  id: string
  label: string
  cardIds: string[]
}

const COLOR_LABELS: Record<string, string> = {
  W: 'White',
  U: 'Blue',
  B: 'Black',
  R: 'Red',
  G: 'Green',
  M: 'Multicolor',
  C: 'Colorless',
  land: 'Lands',
}

export function columnIdFor(card: Card, mode: SortMode): string {
  const kind = category(card)
  if (mode === 'cmc') {
    if (kind === 'land') return 'land'
    const value = Math.floor(card.cmc)
    if (!Number.isFinite(value) || value <= 0) return '0'
    if (value >= 7) return '7'
    return String(value)
  }
  if (mode === 'color') {
    if (kind === 'land') return 'land'
    const colors = card.colors.filter((color) => 'WUBRG'.includes(color))
    if (colors.length > 1) return 'M'
    if (colors.length === 1) return colors[0] ?? 'C'
    return 'C'
  }
  if (mode === 'type') {
    if (kind === 'land') return 'Land'
    const typeLine = card.typeLine.split('//')[0] ?? card.typeLine
    if (/\bCreature\b/.test(typeLine)) return 'Creature'
    if (/\bInstant\b/.test(typeLine)) return 'Instant'
    if (/\bSorcery\b/.test(typeLine)) return 'Sorcery'
    if (/\bPlaneswalker\b/.test(typeLine)) return 'Planeswalker'
    if (/\bBattle\b/.test(typeLine)) return 'Battle'
    if (/\bEnchantment\b/.test(typeLine)) return 'Enchantment'
    if (/\bArtifact\b/.test(typeLine)) return 'Artifact'
    return 'Other'
  }
  const letter = card.name.trim()[0]?.toUpperCase() ?? '#'
  return /[A-Z]/.test(letter) ? letter : '#'
}

function columnLabel(id: string, mode: SortMode): string {
  if (mode === 'cmc') {
    if (id === 'land') return 'Lands'
    if (id === '7') return '7+'
    return id
  }
  if (mode === 'color') return COLOR_LABELS[id] ?? id
  return id
}

function preferredOrder(mode: SortMode): string[] {
  if (mode === 'cmc') return ['0', '1', '2', '3', '4', '5', '6', '7', 'land']
  if (mode === 'color') return ['W', 'U', 'B', 'R', 'G', 'M', 'C', 'land']
  if (mode === 'type') {
    return ['Creature', 'Instant', 'Sorcery', 'Artifact', 'Enchantment', 'Planeswalker', 'Battle', 'Land', 'Other']
  }
  return []
}

export function groupDeck(cards: Card[], deck: DeckState, mode: SortMode): DeckColumn[] {
  const byId = new Map(cards.map((card) => [card.id, card]))
  const groups = new Map<string, string[]>()
  for (const id of deck.ids) {
    const card = byId.get(id)
    if (!card) continue
    const key = columnIdFor(card, mode)
    const list = groups.get(key)
    if (list) list.push(id)
    else groups.set(key, [id])
  }
  for (const list of groups.values()) {
    list.sort((a, b) => (deck.rank[a] ?? 0) - (deck.rank[b] ?? 0) || a.localeCompare(b))
  }

  const preferred = preferredOrder(mode)
  const rank = new Map(preferred.map((id, index) => [id, index]))
  const keys = [...groups.keys()].sort((a, b) => {
    if (mode === 'name') {
      if (a === '#') return 1
      if (b === '#') return -1
      return a.localeCompare(b)
    }
    return (rank.get(a) ?? 99) - (rank.get(b) ?? 99) || a.localeCompare(b)
  })

  return keys
    .filter((id) => (groups.get(id)?.length ?? 0) > 0)
    .map((id) => ({
      id,
      label: columnLabel(id, mode),
      cardIds: groups.get(id) ?? [],
    }))
}
