import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { arrayMove } from '@dnd-kit/sortable'
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { DeckBoard } from './components/DeckBoard.tsx'
import { CardFace } from './components/CardFace.tsx'
import { Picklist, type PoolEntry } from './components/Picklist.tsx'
import { SheetPanel } from './components/SheetPanel.tsx'
import { groupDeck } from './lib/columns.ts'
import { fetchCube } from './lib/cube.ts'
import { addCard, removeCard, reorderColumn } from './lib/deck.ts'
import { requestSheetToken, type GoogleSession } from './lib/google.ts'
import { buildOwnership } from './lib/ownership.ts'
import { comparePoolCards } from './lib/poolSort.ts'
import { cardMatches } from './lib/search.ts'
import { chooseSheetTab, fetchSheetRows, fetchSpreadsheet, parsePlayerColumns, parseSpreadsheetUrl } from './lib/sheets.ts'
import { deckStats } from './lib/stats.ts'
import { loadDeck, loadSettings, roleKey, saveDeck, saveSettings } from './lib/storage.ts'
import type { Card, ColumnRole, Cube, DeckState, PickFlag, PoolFilter, PoolSort, SheetSnapshot, SortMode } from './types.ts'

const collisionDetection: CollisionDetection = (args) => {
  const hits = pointerWithin(args)
  const cardHit = hits.find((hit) => {
    const id = String(hit.id)
    return id !== 'deck-board' && !id.startsWith('column:')
  })
  return cardHit ? [cardHit] : hits
}

const SORTS: { id: SortMode; label: string }[] = [
  { id: 'cmc', label: 'Mana value' },
  { id: 'color', label: 'Color' },
  { id: 'type', label: 'Type' },
  { id: 'name', label: 'Name' },
]

export default function App() {
  const [settings, setSettings] = useState(loadSettings)
  const [cube, setCube] = useState<Cube | null>(null)
  const [cubeLoading, setCubeLoading] = useState(false)
  const [cubeError, setCubeError] = useState<string | null>(null)
  const [deck, setDeck] = useState<DeckState>({ ids: [], rank: {} })
  const [sheet, setSheet] = useState<SheetSnapshot | null>(null)
  const [sheetLoading, setSheetLoading] = useState(false)
  const [sheetError, setSheetError] = useState<string | null>(null)
  const [signedIn, setSignedIn] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<PoolFilter>('all')
  const [poolSort, setPoolSort] = useState<PoolSort>('name')
  const [sortMode, setSortMode] = useState<SortMode>('cmc')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [lastAddedId, setLastAddedId] = useState<string | null>(null)
  const [activeCardId, setActiveCardId] = useState<string | null>(null)
  const sessionRef = useRef<GoogleSession | null>(null)
  const requestId = useRef(0)
  const searchRef = useRef<HTMLInputElement>(null)
  const suppressClick = useRef(false)

  useEffect(() => {
    saveSettings(settings)
  }, [settings])

  const loadCube = useCallback(async (url: string, signal?: AbortSignal) => {
    const request = ++requestId.current
    setCubeLoading(true)
    setCubeError(null)
    try {
      const next = await fetchCube(url, signal)
      if (request !== requestId.current) return
      setCube(next)
      setDeck(loadDeck(next.id, new Set(next.cards.map((card) => card.id))))
      setSelectedId(null)
      setSettings((current) => ({ ...current, cubeUrl: url }))
      setCubeLoading(false)
    } catch (error) {
      if (signal?.aborted || request !== requestId.current) return
      setCubeError(error instanceof Error ? error.message : 'Could not load that cube.')
      setCubeLoading(false)
    }
  }, [])

  useEffect(() => {
    const url = loadSettings().cubeUrl
    if (!url) return
    const controller = new AbortController()
    const handle = window.setTimeout(() => {
      void loadCube(url, controller.signal)
    }, 0)
    return () => {
      window.clearTimeout(handle)
      controller.abort()
    }
  }, [loadCube])

  useEffect(() => {
    if (!cube) return
    saveDeck(cube.id, deck)
  }, [cube, deck])

  useEffect(() => {
    if (!lastAddedId) return
    const timer = window.setTimeout(() => setLastAddedId(null), 500)
    return () => window.clearTimeout(timer)
  }, [lastAddedId])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target
      const typing =
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if (event.key === '/' && !typing) {
        event.preventDefault()
        searchRef.current?.focus()
        searchRef.current?.select()
        return
      }
      if ((event.key === 'Delete' || event.key === 'Backspace') && !typing && selectedId) {
        event.preventDefault()
        setDeck((current) => removeCard(current, selectedId))
        setSelectedId(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedId])

  const columns = useMemo(() => (sheet ? parsePlayerColumns(sheet.rows) : []), [sheet])

  const roles = useMemo(() => {
    const resolved: Record<string, ColumnRole> = {}
    if (!sheet) return resolved
    for (const column of columns) {
      resolved[column.id] =
        settings.columnRoles[roleKey(sheet.spreadsheetId, sheet.sheetTitle, column.id)] ?? 'other'
    }
    return resolved
  }, [sheet, columns, settings.columnRoles])

  const ownership = useMemo(() => {
    if (!cube || !sheet) return null
    return buildOwnership(cube.cards, columns, roles)
  }, [cube, sheet, columns, roles])

  const cardsById = useMemo(() => new Map(cube?.cards.map((card) => [card.id, card]) ?? []), [cube])
  const deckCards = useMemo(
    () => deck.ids.map((id) => cardsById.get(id)).filter((card): card is Card => Boolean(card)),
    [deck.ids, cardsById],
  )
  const stats = useMemo(() => deckStats(deckCards), [deckCards])
  const deckColumns = useMemo(
    () => (cube ? groupDeck(cube.cards, deck, sortMode) : []),
    [cube, deck, sortMode],
  )
  const deckIdSet = useMemo(() => new Set(deck.ids), [deck.ids])

  const pool = useMemo(() => {
    const counts: Record<PoolFilter, number> = { all: 0, open: 0, mine: 0, taken: 0 }
    if (!cube) return { entries: [] as PoolEntry[], counts }
    const entries: PoolEntry[] = []
    for (const card of cube.cards) {
      if (!cardMatches(card, query)) continue
      counts.all += 1
      const owned = ownership?.byId.get(card.id)
      const flag: PickFlag = owned?.flag ?? (ownership ? 'open' : 'unknown')
      if (flag === 'mine') counts.mine += 1
      else if (flag === 'taken') counts.taken += 1
      else counts.open += 1
      const label = !ownership
        ? ''
        : flag === 'mine'
          ? 'You'
          : flag === 'taken'
            ? owned?.owners.join(', ') || 'Taken'
            : 'Open'
      entries.push({ card, flag, label, inDeck: deckIdSet.has(card.id) })
    }
    entries.sort((a, b) => comparePoolCards(a.card, b.card, poolSort))
    const visible =
      filter === 'all'
        ? entries
        : entries.filter((entry) => entry.flag === filter || (filter === 'open' && entry.flag === 'unknown'))
    return { entries: visible, counts }
  }, [cube, query, ownership, deckIdSet, filter, poolSort])

  const summary = useMemo(() => {
    if (!ownership || !cube) return null
    let mine = 0
    let taken = 0
    let open = 0
    for (const card of cube.cards) {
      const flag = ownership.byId.get(card.id)?.flag ?? 'open'
      if (flag === 'mine') mine += 1
      else if (flag === 'taken') taken += 1
      else open += 1
    }
    return { mine, taken, open }
  }, [ownership, cube])

  const mineChosen = useMemo(() => Object.values(roles).includes('mine'), [roles])

  const flagFor = useCallback(
    (id: string): PickFlag => ownership?.byId.get(id)?.flag ?? (ownership ? 'open' : 'unknown'),
    [ownership],
  )
  const labelFor = useCallback(
    (id: string) => {
      if (!ownership) return ''
      const entry = ownership.byId.get(id)
      if (!entry || entry.flag === 'open') return 'Not picked yet'
      if (entry.flag === 'mine') return 'Your pick'
      return entry.owners.length ? `Picked by ${entry.owners.join(', ')}` : 'Picked by someone else'
    },
    [ownership],
  )

  const addToDeck = useCallback((id: string) => {
    setDeck((current) => addCard(current, id))
    setSelectedId(id)
    setLastAddedId(id)
  }, [])

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  const onDragStart = (event: DragStartEvent) => {
    suppressClick.current = true
    const data = event.active.data.current as { cardId?: string } | undefined
    const id = data?.cardId ?? String(event.active.id)
    setActiveCardId(id.startsWith('pool:') ? id.slice(5) : id)
  }

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    setActiveCardId(null)
    queueMicrotask(() => {
      suppressClick.current = false
    })
    const data = active.data.current as { source?: string; cardId?: string } | undefined
    if (data?.source === 'pool' && data.cardId) {
      if (over) addToDeck(data.cardId)
      return
    }
    if (!over) return
    const activeId = String(active.id)
    const overId = String(over.id)
    if (activeId === overId || overId === 'deck-board' || overId.startsWith('column:')) return
    const column = deckColumns.find((entry) => entry.cardIds.includes(activeId))
    if (!column || !column.cardIds.includes(overId)) return
    const oldIndex = column.cardIds.indexOf(activeId)
    const newIndex = column.cardIds.indexOf(overId)
    if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return
    const ordered = arrayMove(column.cardIds, oldIndex, newIndex)
    setDeck((current) => reorderColumn(current, ordered))
  }

  const ensureSession = useCallback(async () => {
    const current = sessionRef.current
    if (current && current.expiresAt > Date.now() + 30_000) return current
    const next = await requestSheetToken()
    sessionRef.current = next
    setSignedIn(true)
    return next
  }, [])

  const loadSheet = useCallback(
    async (title?: string) => {
      setSheetLoading(true)
      setSheetError(null)
      try {
        const session = await ensureSession()
        const ref = parseSpreadsheetUrl(settings.spreadsheetUrl)
        if (!ref) throw new Error('Paste a Google Sheets link.')
        const info = await fetchSpreadsheet(ref.id, session.accessToken)
        const sameSpreadsheet = sheet?.spreadsheetId === ref.id
        const tab = chooseSheetTab(info.tabs, {
          explicitTitle: title,
          currentTitle: sameSpreadsheet ? sheet.sheetTitle : undefined,
          savedTitle: settings.sheetTitle,
          gid: ref.gid,
        })
        if (!tab) throw new Error('That spreadsheet has no tabs.')
        const rows = await fetchSheetRows(ref.id, tab.title, session.accessToken)
        setSheet({
          spreadsheetId: ref.id,
          spreadsheetTitle: info.title,
          sheetTitle: tab.title,
          tabs: info.tabs,
          rows,
        })
        setSettings((current) => ({ ...current, sheetTitle: tab.title }))
        setSheetLoading(false)
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not load the sheet.'
        if (/session expired|canceled|timed out/i.test(message)) {
          sessionRef.current = null
          setSignedIn(false)
        }
        setSheetError(message)
        setSheetLoading(false)
      }
    },
    [ensureSession, settings.spreadsheetUrl, settings.sheetTitle, sheet],
  )

  const signIn = async () => {
    setSheetError(null)
    setSheetLoading(true)
    try {
      const session = await requestSheetToken()
      sessionRef.current = session
      setSignedIn(true)
      setSheetLoading(false)
    } catch (error) {
      sessionRef.current = null
      setSignedIn(false)
      setSheetError(error instanceof Error ? error.message : 'Google sign-in failed.')
      setSheetLoading(false)
    }
  }

  const setRole = (columnId: string, role: ColumnRole) => {
    if (!sheet) return
    const key = roleKey(sheet.spreadsheetId, sheet.sheetTitle, columnId)
    setSettings((current) => ({
      ...current,
      columnRoles: { ...current.columnRoles, [key]: role },
    }))
  }

  const reloadSheet = () => {
    if (!settings.spreadsheetUrl.trim()) {
      setPanelOpen(true)
      return
    }
    void loadSheet()
  }

  const activeCard = activeCardId ? cardsById.get(activeCardId) : undefined
  const onSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return
    const next = pool.entries.find((entry) => !entry.inDeck)
    if (next) addToDeck(next.card.id)
  }

  return (
    <div className="app">
      <header className="top">
        <div className="title-card">RotoDrafter</div>
        <form
          className="cube-form"
          onSubmit={(event) => {
            event.preventDefault()
            void loadCube(settings.cubeUrl)
          }}
        >
          <input
            value={settings.cubeUrl}
            onChange={(event) => setSettings((current) => ({ ...current, cubeUrl: event.target.value }))}
            placeholder="CubeCobra link"
            aria-label="CubeCobra link"
            spellCheck={false}
          />
          <button type="submit" className="primary" disabled={cubeLoading}>
            {cubeLoading ? 'Loading…' : 'Load cube'}
          </button>
        </form>
        <div className="cube-title">
          <strong>{cube ? cube.name : 'No cube loaded'}</strong>
          {cube ? <span>{cube.cards.length} cards</span> : null}
        </div>
        <label className="sort">
          Sort
          <select value={sortMode} onChange={(event) => setSortMode(event.target.value as SortMode)} aria-label="Sort deck">
            {SORTS.map((sort) => (
              <option key={sort.id} value={sort.id}>
                {sort.label}
              </option>
            ))}
          </select>
        </label>
        <div className="top-actions">
          <button type="button" onClick={() => setPanelOpen(true)}>
            Pick data
          </button>
          {settings.spreadsheetUrl.trim() ? (
            <button type="button" className="primary" onClick={reloadSheet} disabled={sheetLoading}>
              {sheetLoading ? 'Reloading…' : 'Reload picks'}
            </button>
          ) : null}
        </div>
      </header>

      <section className="stats" aria-label="Deck statistics">
        <Stat label="Cards" value={stats.total} title="Cards in the deck" />
        <Stat label="Creatures" value={stats.creatures} title="Non-land creatures" />
        <Stat label="Noncreatures" value={stats.noncreatures} title="Cards that are neither creatures nor lands" />
        <Stat label="Lands" value={stats.lands} title="Front face is a land, including creature lands" />
        <div className="legend" aria-hidden="true">
          <span className="key mine">You</span>
          <span className="key open">Open</span>
          <span className="key taken">Taken</span>
        </div>
        <div className="stat-note">
          {summary ? (
            <span>
              Cube: {summary.mine} yours · {summary.open} open · {summary.taken} taken
            </span>
          ) : (
            <span>Load a sheet to color picks.</span>
          )}
          {sheet && !mineChosen ? <span className="note-warn">Choose your column in Pick data.</span> : null}
          {ownership && ownership.unmatched.length > 0 ? (
            <span>{ownership.unmatched.length} sheet names are not in the cube.</span>
          ) : null}
        </div>
        <button
          type="button"
          className="ghost"
          disabled={deck.ids.length === 0}
          onClick={() => {
            if (window.confirm('Remove every card from the deck?')) {
              setDeck({ ids: [], rank: {} })
              setSelectedId(null)
            }
          }}
        >
          Clear deck
        </button>
      </section>

      {cubeError ? <p className="banner error page-banner">{cubeError}</p> : null}

      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          setActiveCardId(null)
          queueMicrotask(() => {
            suppressClick.current = false
          })
        }}
      >
        <div className="body">
          <Picklist
            query={query}
            onQuery={setQuery}
            filter={filter}
            onFilter={setFilter}
            poolSort={poolSort}
            onPoolSort={setPoolSort}
            counts={pool.counts}
            sheetLoaded={Boolean(ownership)}
            entries={pool.entries}
            onAdd={(id) => {
              if (suppressClick.current) return
              addToDeck(id)
            }}
            searchRef={searchRef}
            onSearchKeyDown={onSearchKeyDown}
          />
          <DeckBoard
            columns={deckColumns}
            cardsById={cardsById}
            flagFor={flagFor}
            labelFor={labelFor}
            selectedId={selectedId}
            lastAddedId={lastAddedId}
            onSelect={setSelectedId}
            onRemove={(id) => {
              setDeck((current) => removeCard(current, id))
              setSelectedId((current) => (current === id ? null : current))
            }}
          />
        </div>
        <DragOverlay dropAnimation={null}>
          {activeCard ? (
            <div className="drag-preview" data-flag={flagFor(activeCard.id)}>
              <CardFace card={activeCard} flag={flagFor(activeCard.id)} label={labelFor(activeCard.id)} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <SheetPanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        spreadsheetUrl={settings.spreadsheetUrl}
        onSpreadsheetUrl={(value) => setSettings((current) => ({ ...current, spreadsheetUrl: value }))}
        signedIn={signedIn}
        sheet={sheet}
        columns={columns}
        roles={roles}
        onRole={setRole}
        unmatched={ownership?.unmatched ?? []}
        conflicts={ownership?.conflicts ?? []}
        loading={sheetLoading}
        error={sheetError}
        onSignIn={() => void signIn()}
        onLoad={() => void loadSheet()}
        onTab={(title) => void loadSheet(title)}
      />
    </div>
  )
}

function Stat({ label, value, title }: { label: string; value: number; title: string }) {
  return (
    <div className="stat" title={title}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
