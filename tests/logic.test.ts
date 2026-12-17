import assert from 'node:assert/strict'
import { category } from '../src/lib/cardKind.ts'
import { columnIdFor, groupDeck } from '../src/lib/columns.ts'
import { parseCubeId } from '../src/lib/cube.ts'
import { comparePoolCards } from '../src/lib/poolSort.ts'
import { addCard, emptyDeck, removeCard, reorderColumn } from '../src/lib/deck.ts'
import { normalizeCardName, resolveName, buildNameIndex } from '../src/lib/names.ts'
import { buildOwnership } from '../src/lib/ownership.ts'
import { alignRows, chooseSheetTab, parsePlayerColumns, parseSpreadsheetUrl, sheetRowFromRange } from '../src/lib/sheets.ts'
import { deckStats } from '../src/lib/stats.ts'
import type { Card } from '../src/types.ts'

function card(partial: Partial<Card> & Pick<Card, 'id' | 'name'>): Card {
  return {
    cmc: 1,
    typeLine: 'Creature — Human',
    colors: ['W'],
    image: '',
    elo: null,
    ...partial,
  }
}

const bolt = card({ id: 'bolt', name: 'Lightning Bolt', cmc: 1, typeLine: 'Instant', colors: ['R'] })
const arbor = card({ id: 'arbor', name: 'Dryad Arbor', cmc: 0, typeLine: 'Creature Land — Forest Dryad', colors: ['G'] })
const island = card({ id: 'island', name: 'Island', cmc: 0, typeLine: 'Basic Land — Island', colors: ['U'] })
const lotus = card({ id: 'lotus', name: 'Black Lotus', cmc: 0, typeLine: 'Artifact', colors: [] })
const titan = card({ id: 'titan', name: 'Primeval Titan', cmc: 6, typeLine: 'Creature — Giant', colors: ['G'] })
const big = card({ id: 'big', name: 'Griselbrand', cmc: 8, typeLine: 'Legendary Creature — Demon', colors: ['B'] })
const fire = card({ id: 'fire', name: 'Fire // Ice', cmc: 2, typeLine: 'Instant // Instant', colors: ['R', 'U'] })
const saga = card({ id: 'saga', name: "Urza's Saga", cmc: 0, typeLine: 'Enchantment Land — Urza’s Saga', colors: [] })
const vault = card({ id: 'vault', name: "Lim-Dûl's Vault", cmc: 2, typeLine: 'Instant', colors: ['U', 'B'] })
const azcanta = card({
  id: 'azcanta',
  name: 'Search for Azcanta // Azcanta, the Sunken Ruin',
  cmc: 2,
  typeLine: 'Legendary Enchantment // Legendary Land',
  colors: ['U'],
})
const pool = [bolt, arbor, island, lotus, titan, big, fire, saga, vault, azcanta]

assert.equal(normalizeCardName("Urza's Saga"), normalizeCardName('Urzas Saga'))
assert.equal(normalizeCardName('Lim-Dûl’s Vault'), normalizeCardName("Lim-Dul's Vault"))
assert.equal(normalizeCardName('Fire // Ice'), normalizeCardName('Fire/Ice'))
assert.equal(normalizeCardName('Lightning Bolt (LEA)'), 'lightning bolt')

const index = buildNameIndex(pool)
assert.deepEqual(resolveName(index, '2x Lightning Bolt').map((entry) => entry.id), ['bolt'])
assert.deepEqual(resolveName(index, '1 Island').map((entry) => entry.id), ['island'])
assert.deepEqual(resolveName(index, 'Fire').map((entry) => entry.id), ['fire'])
assert.deepEqual(resolveName(index, 'Not a Real Card'), [])

assert.equal(category(arbor), 'land')
assert.equal(category(azcanta), 'noncreature')
assert.equal(category(bolt), 'noncreature')
assert.equal(category(titan), 'creature')

const stats = deckStats([bolt, arbor, island, lotus, titan, azcanta])
assert.deepEqual(stats, { total: 6, creatures: 1, noncreatures: 3, lands: 2 })

assert.equal(columnIdFor(lotus, 'cmc'), '0')
assert.equal(columnIdFor(island, 'cmc'), 'land')
assert.equal(columnIdFor(arbor, 'cmc'), 'land')
assert.equal(columnIdFor(big, 'cmc'), '7')
assert.equal(columnIdFor(azcanta, 'cmc'), '2')

let deck = emptyDeck()
deck = addCard(deck, 'bolt')
deck = addCard(deck, 'bolt')
deck = addCard(deck, 'lotus')
deck = addCard(deck, 'island')
assert.deepEqual(deck.ids, ['bolt', 'lotus', 'island'])
const grouped = groupDeck(pool, deck, 'cmc')
assert.deepEqual(grouped.map((column) => column.label), ['0', '1', 'Lands'])
deck = reorderColumn(deck, ['island'])
deck = removeCard(deck, 'lotus')
assert.equal(deck.ids.includes('lotus'), false)

const rows = [
  ['Rotisserie', 'weekend'],
  ['notes above the table'],
  ['Alex', 'Sam', '', 'Notes'],
  ['Lightning Bolt', 'Island', 'Ignored Card', 'bring sleeves'],
  ['2x Primeval Titan', 'Black Lotus', '', ''],
  ['Fire/Ice', '', 'Still ignored', ''],
]
const parsed = parsePlayerColumns(rows)
assert.deepEqual(parsed.map((column) => column.header), ['Alex', 'Sam', 'Notes'])
assert.deepEqual(parsed[0]?.names, ['Lightning Bolt', '2x Primeval Titan', 'Fire/Ice'])

const ownership = buildOwnership(pool, parsed, { Alex: 'mine', Sam: 'other', Notes: 'ignore' })
assert.equal(ownership.byId.get('bolt')?.flag, 'mine')
assert.equal(ownership.byId.get('titan')?.flag, 'mine')
assert.equal(ownership.byId.get('fire')?.flag, 'mine')
assert.equal(ownership.byId.get('island')?.flag, 'taken')
assert.deepEqual(ownership.byId.get('island')?.owners, ['Sam'])
assert.equal(ownership.byId.get('lotus')?.flag, 'taken')
assert.equal(ownership.byId.get('arbor')?.flag, 'open')
assert.equal(ownership.unmatched.some((entry) => entry.name === 'bring sleeves'), false)

const conflict = buildOwnership(pool, parsed, { Alex: 'mine', Sam: 'other', Notes: 'other' })
assert.equal(conflict.byId.get('bolt')?.flag, 'mine')

const both = [
  { id: 'Alex', header: 'Alex', names: ['Lightning Bolt'] },
  { id: 'Sam', header: 'Sam', names: ['Lightning Bolt'] },
]
const clash = buildOwnership(pool, both, { Alex: 'mine', Sam: 'other' })
assert.equal(clash.byId.get('bolt')?.flag, 'taken')
assert.deepEqual(clash.conflicts, ['Lightning Bolt'])

assert.equal(parsed.some((column) => column.names.includes('Ignored Card')), false)
assert.equal(parsePlayerColumns([['Alex'], ['Lightning Bolt']]).length, 0)
const tabs = [
  { sheetId: 0, title: 'Overview' },
  { sheetId: 4, title: 'Draft' },
  { sheetId: 9, title: 'Picks' },
]
assert.equal(chooseSheetTab(tabs, { gid: 0 })?.title, 'Draft')
assert.equal(chooseSheetTab(tabs, { currentTitle: 'Picks', gid: 0 })?.title, 'Picks')
assert.equal(chooseSheetTab(tabs, { explicitTitle: 'Overview', currentTitle: 'Picks', gid: 0 })?.title, 'Overview')
assert.equal(sheetRowFromRange("'Draft'!A3:H40"), 3)
assert.equal(sheetRowFromRange('Sheet1!A1:B2'), 1)
assert.deepEqual(alignRows([['Alex'], ['Bolt']], 3), [[], [], ['Alex'], ['Bolt']])

assert.equal(parseCubeId('https://cubecobra.com/cube/overview/modovintage'), 'modovintage')
assert.equal(parseCubeId('https://cubecobra.com/cube/list/modovintage/'), 'modovintage')
assert.equal(parseCubeId('https://cubecobra.com/cube/api/cubeJSON/abc-123'), 'abc-123')
assert.equal(parseCubeId('modovintage'), 'modovintage')
assert.equal(parseCubeId('https://example.com/nope'), null)

const sheet = parseSpreadsheetUrl('https://docs.google.com/spreadsheets/d/abc123_XYZ-longidenough1234567890/edit#gid=4')
assert.equal(sheet?.id, 'abc123_XYZ-longidenough1234567890')
assert.equal(sheet?.gid, 4)

const high = card({ id: 'high', name: 'Sol Ring', elo: 1600 })
const mid = card({ id: 'mid', name: 'Birds of Paradise', elo: 1400 })
const low = card({ id: 'low', name: 'Abandon Hope', elo: 1100 })
const missing = card({ id: 'missing', name: 'Aardvark', elo: null })
const ranked = [low, missing, high, mid].sort((a, b) => comparePoolCards(a, b, 'elo'))
assert.deepEqual(ranked.map((entry) => entry.id), ['high', 'mid', 'low', 'missing'])
const named = [mid, high, low].sort((a, b) => comparePoolCards(a, b, 'name'))
assert.deepEqual(named.map((entry) => entry.name), ['Abandon Hope', 'Birds of Paradise', 'Sol Ring'])

console.log('logic tests passed')
