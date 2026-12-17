import type { Card, PoolSort } from '../types.ts'

export function comparePoolCards(a: Card, b: Card, sort: PoolSort): number {
  if (sort === 'elo') {
    if (a.elo == null && b.elo != null) return 1
    if (a.elo != null && b.elo == null) return -1
    if (a.elo != null && b.elo != null && a.elo !== b.elo) return b.elo - a.elo
  }
  return a.name.localeCompare(b.name)
}
