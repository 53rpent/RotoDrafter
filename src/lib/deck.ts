import type { DeckState } from '../types.ts'

export function emptyDeck(): DeckState {
  return { ids: [], rank: {} }
}

export function addCard(deck: DeckState, id: string): DeckState {
  if (deck.ids.includes(id)) return deck
  let max = 0
  for (const value of Object.values(deck.rank)) {
    if (value > max) max = value
  }
  return {
    ids: [...deck.ids, id],
    rank: { ...deck.rank, [id]: max + 1 },
  }
}

export function removeCard(deck: DeckState, id: string): DeckState {
  if (!deck.ids.includes(id)) return deck
  const rank = { ...deck.rank }
  delete rank[id]
  return { ids: deck.ids.filter((entry) => entry !== id), rank }
}

export function reorderColumn(deck: DeckState, orderedIds: string[]): DeckState {
  const ranks = orderedIds.map((id) => deck.rank[id] ?? 0).sort((a, b) => a - b)
  const rank = { ...deck.rank }
  orderedIds.forEach((id, index) => {
    rank[id] = ranks[index] ?? index
  })
  return { ids: deck.ids, rank }
}
