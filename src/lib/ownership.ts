import { buildNameIndex, resolveName } from './names.ts'
import type { Card, ColumnRole, PlayerColumn } from '../types.ts'

export interface OwnershipEntry {
  flag: 'mine' | 'taken' | 'open'
  owners: string[]
}

export interface UnmatchedPick {
  column: string
  name: string
}

export interface Ownership {
  byId: Map<string, OwnershipEntry>
  unmatched: UnmatchedPick[]
  conflicts: string[]
}

interface Assignment {
  header: string
  role: 'mine' | 'other'
}

export function buildOwnership(
  cards: Card[],
  columns: PlayerColumn[],
  roles: Record<string, ColumnRole>,
): Ownership {
  const index = buildNameIndex(cards)
  const assignments = new Map<string, Assignment[]>()
  const unmatched: UnmatchedPick[] = []
  const seenUnmatched = new Set<string>()

  const addAssignment = (cardId: string, assignment: Assignment) => {
    const list = assignments.get(cardId)
    if (!list) {
      assignments.set(cardId, [assignment])
      return
    }
    if (!list.some((entry) => entry.header === assignment.header && entry.role === assignment.role)) {
      list.push(assignment)
    }
  }

  for (const column of columns) {
    const role = roles[column.id] ?? 'other'
    if (role === 'ignore') continue
    for (const name of column.names) {
      const matched = resolveName(index, name)
      if (matched.length === 0) {
        const key = `${column.header}::${name}`
        if (!seenUnmatched.has(key)) {
          seenUnmatched.add(key)
          unmatched.push({ column: column.header, name })
        }
        continue
      }
      for (const card of matched) addAssignment(card.id, { header: column.header, role })
    }
  }

  const byId = new Map<string, OwnershipEntry>()
  const conflicts: string[] = []
  for (const card of cards) {
    const hits = assignments.get(card.id) ?? []
    const mine = hits.some((hit) => hit.role === 'mine')
    const takenBy = [...new Set(hits.filter((hit) => hit.role === 'other').map((hit) => hit.header))]
    if (mine && takenBy.length > 0) {
      conflicts.push(card.name)
      byId.set(card.id, { flag: 'taken', owners: takenBy })
    } else if (mine) {
      byId.set(card.id, { flag: 'mine', owners: ['You'] })
    } else if (takenBy.length > 0) {
      byId.set(card.id, { flag: 'taken', owners: takenBy })
    } else {
      byId.set(card.id, { flag: 'open', owners: [] })
    }
  }

  return { byId, unmatched, conflicts: [...new Set(conflicts)] }
}
