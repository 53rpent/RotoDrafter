import type { Card, Cube } from '../types.ts'

interface CubeRow {
  name?: string
  cmc?: number | string
  type_line?: string
  colors?: string[]
  cardID?: string
  details?: {
    name?: string
    cmc?: number | string
    type?: string
    colors?: string[]
    image_normal?: string
    image_small?: string
    scryfall_id?: string
    elo?: number | string
  }
}

export function parseCubeId(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  if (/^[\w-]+$/.test(trimmed)) return trimmed

  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    return null
  }

  const parts = url.pathname.split('/').filter(Boolean).map((part) => decodeURIComponent(part))
  const apiIndex = parts.indexOf('cubeJSON')
  if (apiIndex >= 0 && parts[apiIndex + 1]) return parts[apiIndex + 1] ?? null

  const cubeIndex = parts.indexOf('cube')
  if (cubeIndex < 0) return null
  const rest = parts.slice(cubeIndex + 1)
  if (rest[0] === 'api') return null
  const pages = new Set(['overview', 'list', 'playtest', 'analysis', 'blog', 'compare', 'decks'])
  if (rest.length >= 2 && pages.has(rest[0] ?? '')) return rest[1] ?? null
  if (rest.length === 1) return rest[0] ?? null
  return null
}

function asElo(value: number | string | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function asNumber(value: number | string | undefined): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : 0
  }
  return 0
}

function asCard(row: CubeRow, index: number): Card | null {
  const details = row.details
  const name = row.name || details?.name
  if (!name) return null
  return {
    id: row.cardID || details?.scryfall_id || `${name}#${index}`,
    name,
    cmc: asNumber(details?.cmc ?? row.cmc),
    typeLine: row.type_line || details?.type || '',
    colors: details?.colors ?? row.colors ?? [],
    image: details?.image_normal || details?.image_small || '',
    elo: asElo(details?.elo),
  }
}

export async function fetchCube(input: string, signal?: AbortSignal): Promise<Cube> {
  const id = parseCubeId(input)
  if (!id) throw new Error('Paste a CubeCobra cube link or cube id.')
  const response = await fetch(`https://cubecobra.com/cube/api/cubeJSON/${encodeURIComponent(id)}`, { signal })
  if (!response.ok) {
    throw new Error(`CubeCobra could not load that cube (${response.status}).`)
  }
  const body = (await response.json()) as {
    id?: string
    name?: string
    shortId?: string
    cards?: { mainboard?: CubeRow[] }
  }
  const rows = body.cards?.mainboard ?? []
  const cards = rows.map(asCard).filter((card): card is Card => card !== null)
  if (cards.length === 0) throw new Error('That cube has no mainboard cards.')
  return {
    id: body.id || id,
    name: body.name || id,
    shortId: body.shortId || id,
    cards,
  }
}
