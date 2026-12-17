import { useDraggable } from '@dnd-kit/core'
import type { KeyboardEvent, RefObject } from 'react'
import { formatCmc } from '../lib/cardKind.ts'
import type { Card, PickFlag, PoolFilter, PoolSort } from '../types.ts'

export interface PoolEntry {
  card: Card
  flag: PickFlag
  label: string
  inDeck: boolean
}

interface PicklistProps {
  query: string
  onQuery: (value: string) => void
  filter: PoolFilter
  onFilter: (filter: PoolFilter) => void
  poolSort: PoolSort
  onPoolSort: (sort: PoolSort) => void
  counts: Record<PoolFilter, number>
  sheetLoaded: boolean
  entries: PoolEntry[]
  onAdd: (id: string) => void
  searchRef: RefObject<HTMLInputElement | null>
  onSearchKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void
}

const FILTERS: { id: PoolFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'mine', label: 'Mine' },
  { id: 'taken', label: 'Taken' },
]

export function Picklist({
  query,
  onQuery,
  filter,
  onFilter,
  poolSort,
  onPoolSort,
  counts,
  sheetLoaded,
  entries,
  onAdd,
  searchRef,
  onSearchKeyDown,
}: PicklistProps) {
  return (
    <aside className="picklist">
      <div className="pick-head">
        <input
          ref={searchRef}
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          onKeyDown={onSearchKeyDown}
          placeholder="Search name, type, or mana value"
          aria-label="Search cube"
          spellCheck={false}
        />
        <label className="pool-sort">
          Sort
          <select
            value={poolSort}
            onChange={(event) => onPoolSort(event.target.value as PoolSort)}
            aria-label="Sort pick list"
          >
            <option value="name">Name</option>
            <option value="elo">ELO</option>
          </select>
        </label>
        <div className="filters" role="group" aria-label="Pick status">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={filter === item.id}
              disabled={!sheetLoaded && item.id !== 'all'}
              onClick={() => onFilter(item.id)}
            >
              {item.label}
              <span>{counts[item.id]}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="results" role="list">
        {entries.length === 0 ? (
          <p className="results-empty">No cards match.</p>
        ) : (
          entries.map((entry) => (
            <PoolRow key={entry.card.id} entry={entry} onAdd={onAdd} showElo={poolSort === 'elo'} />
          ))
        )}
      </div>
    </aside>
  )
}

function PoolRow({ entry, onAdd, showElo }: { entry: PoolEntry; onAdd: (id: string) => void; showElo: boolean }) {
  const { card, flag, label, inDeck } = entry
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `pool:${card.id}`,
    data: { source: 'pool', cardId: card.id },
  })
  return (
    <div
      ref={setNodeRef}
      className={['pool-row', showElo ? 'has-elo' : '', isDragging ? 'dragging' : ''].filter(Boolean).join(' ')}
      data-flag={flag}
      {...attributes}
      {...listeners}
      role="listitem"
      onClick={() => onAdd(card.id)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') onAdd(card.id)
      }}
    >
      <span className="pool-cmc">{formatCmc(card.cmc)}</span>
      {showElo ? (
        <span className="pool-elo" title="Cube ELO">
          {card.elo == null ? '—' : Math.round(card.elo)}
        </span>
      ) : null}
      <span className="pool-copy">
        <span className="pool-name">{card.name}</span>
        <span className="pool-type">{card.typeLine}</span>
      </span>
      <span className="pool-side">
        <span className="pips">
          {card.colors.filter((color) => 'WUBRG'.includes(color)).map((color) => (
            <i key={color} className={`pip pip-${color}`}>
              {color}
            </i>
          ))}
        </span>
        {inDeck ? <em className="added">Added</em> : null}
        {label ? <em className={`who who-${flag}`}>{label}</em> : null}
      </span>
    </div>
  )
}
