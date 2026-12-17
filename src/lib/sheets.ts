import type { PlayerColumn, SheetTab } from '../types.ts'

export interface SpreadsheetRef {
  id: string
  gid?: number
}

export interface SpreadsheetInfo {
  title: string
  tabs: SheetTab[]
}

export function chooseSheetTab(
  tabs: SheetTab[],
  options: { explicitTitle?: string; currentTitle?: string; savedTitle?: string; gid?: number },
): SheetTab | undefined {
  if (tabs.length === 0) return undefined
  const match = (title: string | undefined) => {
    const wanted = title?.trim()
    if (!wanted) return undefined
    return tabs.find((tab) => tab.title === wanted)
  }
  const draft = tabs.find((tab) => tab.title.trim().toLowerCase() === 'draft')
  const byGid = options.gid == null ? undefined : tabs.find((tab) => tab.sheetId === options.gid)
  return (
    match(options.explicitTitle) ||
    match(options.currentTitle) ||
    draft ||
    match(options.savedTitle) ||
    byGid ||
    tabs[0]
  )
}

export function parseSpreadsheetUrl(input: string): SpreadsheetRef | null {
  const trimmed = input.trim()
  const fromUrl = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/)
  const id = fromUrl?.[1] ?? (/^[a-zA-Z0-9-_]{30,}$/.test(trimmed) ? trimmed : null)
  if (!id) return null
  const gidMatch = trimmed.match(/[?#&]gid=(\d+)/)
  return { id, gid: gidMatch ? Number(gidMatch[1]) : undefined }
}

const HEADER_ROW = 2

export function sheetRowFromRange(range: string | undefined): number {
  const match = range?.match(/![A-Z]+(\d+)/i)
  const row = match ? Number(match[1]) : 1
  return Number.isFinite(row) && row > 0 ? row : 1
}

export function alignRows(rows: string[][], startRow: number): string[][] {
  const pad = Math.max(0, startRow - 1)
  return [...Array.from({ length: pad }, () => [] as string[]), ...rows]
}

export function parsePlayerColumns(rows: unknown[][]): PlayerColumn[] {
  if (rows.length <= HEADER_ROW) return []
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0)
  if (width === 0) return []

  const textAt = (rowIndex: number, columnIndex: number) => {
    const value = rows[rowIndex]?.[columnIndex]
    if (value == null) return ''
    return String(value).trim()
  }

  const columns: PlayerColumn[] = []
  for (let index = 0; index < width; index += 1) {
    const header = textAt(HEADER_ROW, index)
    if (!header) continue
    const names: string[] = []
    for (let rowIndex = HEADER_ROW + 1; rowIndex < rows.length; rowIndex += 1) {
      const value = textAt(rowIndex, index)
      if (value) names.push(value)
    }
    const duplicate = columns.some((column) => column.id === header || column.header === header)
    columns.push({
      id: duplicate ? `${header}#${index + 1}` : header,
      header,
      names,
    })
  }

  return columns
}

async function sheetsError(response: Response): Promise<Error> {
  let message = `Google Sheets returned ${response.status}.`
  try {
    const body = (await response.json()) as { error?: { message?: string } }
    if (body.error?.message) message = body.error.message
  } catch {
    // The body was not JSON.
  }
  if (response.status === 401) return new Error('Google session expired. Sign in again.')
  if (response.status === 403) {
    return new Error(
      `${message} Enable the Google Sheets API for this Cloud project, and sign in with an account that can view the sheet.`,
    )
  }
  return new Error(message)
}

export async function fetchSpreadsheet(id: string, token: string): Promise<SpreadsheetInfo> {
  const response = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}?fields=properties.title,sheets.properties`,
    { headers: { Authorization: `Bearer ${token}` } },
  )
  if (!response.ok) throw await sheetsError(response)
  const body = (await response.json()) as {
    properties?: { title?: string }
    sheets?: { properties?: { sheetId?: number; title?: string } }[]
  }
  const tabs = (body.sheets ?? [])
    .map((sheet) => ({
      sheetId: sheet.properties?.sheetId ?? 0,
      title: sheet.properties?.title ?? '',
    }))
    .filter((tab) => tab.title)
  return { title: body.properties?.title || 'Spreadsheet', tabs }
}

export async function fetchSheetRows(id: string, title: string, token: string): Promise<string[][]> {
  const range = `'${title.replaceAll("'", "''")}'`
  const response = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}/values/${encodeURIComponent(range)}`,
    { headers: { Authorization: `Bearer ${token}` } },
  )
  if (!response.ok) throw await sheetsError(response)
  const body = (await response.json()) as { range?: string; values?: unknown[][] }
  const rows = (body.values ?? []).map((row) => row.map((cell) => (cell == null ? '' : String(cell))))
  return alignRows(rows, sheetRowFromRange(body.range))
}
