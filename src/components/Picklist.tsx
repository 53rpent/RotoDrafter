import { useDraggable } from '@dnd-kit/core'
import type { KeyboardEvent, RefObject } from 'react'
import { formatCmc } from '../lib/cardKind.ts'
import type { Card, PickFlag, PoolFilter } from '../types.ts'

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
          entries.map((entry) => <PoolRow key={entry.card.id} entry={entry} onAdd={onAdd} />)
        )}
      </div>
    </aside>
  )
}

function PoolRow({ entry, onAdd }: { entry: PoolEntry; onAdd: (id: string) => void }) {
  const { card, flag, label, inDeck } = entry
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `pool:${card.id}`,
    data: { source: 'pool', cardId: card.id },
  })
  return (
    <div
      ref={setNodeRef}
      className={isDragging ? 'pool-row dragging' : 'pool-row'}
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
