import { emptyDeck } from './deck.ts'
import type { ColumnRole, DeckState, Settings } from '../types.ts'

const SETTINGS_KEY = 'rotisserie-settings-v1'

export const defaultSettings: Settings = {
  spreadsheetUrl: '',
  sheetTitle: '',
  columnRoles: {},
  cubeUrl: '',
}

function readRoles(value: unknown): Record<string, ColumnRole> {
  if (!value || typeof value !== 'object') return {}
  const roles: Record<string, ColumnRole> = {}
  for (const [key, role] of Object.entries(value)) {
    if (role === 'mine' || role === 'other' || role === 'ignore') roles[key] = role
  }
  return roles
}

export function roleKey(spreadsheetId: string, sheetTitle: string, columnId: string): string {
  return `${spreadsheetId}::${sheetTitle}::${columnId}`
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return { ...defaultSettings }
    const parsed = JSON.parse(raw) as Partial<Settings>
    return {
      spreadsheetUrl: typeof parsed.spreadsheetUrl === 'string' ? parsed.spreadsheetUrl : '',
      sheetTitle: typeof parsed.sheetTitle === 'string' ? parsed.sheetTitle : '',
      columnRoles: readRoles(parsed.columnRoles),
      cubeUrl: typeof parsed.cubeUrl === 'string' ? parsed.cubeUrl : '',
    }
  } catch {
    return { ...defaultSettings }
  }
}

export function saveSettings(settings: Settings) {
  let clientId = ''
  try {
    const previous = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as { clientId?: unknown }
    if (typeof previous.clientId === 'string') clientId = previous.clientId
  } catch {
    clientId = ''
  }
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(clientId ? { ...settings, clientId } : settings))
}

function deckStorageKey(cubeId: string): string {
  return `rotisserie-deck-v1:${cubeId}`
}

export function loadDeck(cubeId: string, validIds: Set<string>): DeckState {
  try {
    const raw = localStorage.getItem(deckStorageKey(cubeId))
    if (!raw) return emptyDeck()
    const parsed = JSON.parse(raw) as Partial<DeckState>
    const ids = Array.isArray(parsed.ids)
      ? parsed.ids.filter((id): id is string => typeof id === 'string' && validIds.has(id))
      : []
    const rank: Record<string, number> = {}
    ids.forEach((id, index) => {
      const value = parsed.rank?.[id]
      rank[id] = typeof value === 'number' ? value : index + 1
    })
    return { ids, rank }
  } catch {
    return emptyDeck()
  }
}

export function saveDeck(cubeId: string, deck: DeckState) {
  localStorage.setItem(deckStorageKey(cubeId), JSON.stringify(deck))
}
