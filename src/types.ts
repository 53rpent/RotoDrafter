export interface Card {
  id: string
  name: string
  cmc: number
  typeLine: string
  colors: string[]
  image: string
  elo: number | null
}

export interface Cube {
  id: string
  name: string
  shortId: string
  cards: Card[]
}

export type PickFlag = 'mine' | 'taken' | 'open' | 'unknown'
export type ColumnRole = 'mine' | 'other' | 'ignore'
export type SortMode = 'cmc' | 'color' | 'type' | 'name'
export type PoolFilter = 'all' | 'mine' | 'taken' | 'open'
export type PoolSort = 'name' | 'elo'
export type CardKind = 'land' | 'creature' | 'noncreature'

export interface PlayerColumn {
  id: string
  header: string
  names: string[]
}

export interface SheetTab {
  sheetId: number
  title: string
}

export interface SheetSnapshot {
  spreadsheetId: string
  spreadsheetTitle: string
  sheetTitle: string
  tabs: SheetTab[]
  rows: string[][]
}

export interface Settings {
  spreadsheetUrl: string
  sheetTitle: string
  columnRoles: Record<string, ColumnRole>
  cubeUrl: string
}

export interface DeckState {
  ids: string[]
  rank: Record<string, number>
}
