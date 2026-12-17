import { useDroppable } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useCallback, useEffect, useRef, type CSSProperties } from 'react'
import type { DeckColumn } from '../lib/columns.ts'
import { CardFace } from './CardFace.tsx'
import type { Card, PickFlag } from '../types.ts'

interface DeckBoardProps {
  columns: DeckColumn[]
  cardsById: Map<string, Card>
  flagFor: (id: string) => PickFlag
  labelFor: (id: string) => string
  selectedId: string | null
  lastAddedId: string | null
  onSelect: (id: string) => void
  onRemove: (id: string) => void
}

export function DeckBoard({
  columns,
  cardsById,
  flagFor,
  labelFor,
  selectedId,
  lastAddedId,
  onSelect,
  onRemove,
}: DeckBoardProps) {
  const empty = columns.length === 0
  return (
    <section className="board" aria-label="Deck">
      {empty ? (
        <EmptyBoard />
      ) : (
        <div className="columns">
          {columns.map((column) => (
            <DeckColumnView
              key={column.id}
              column={column}
              cardsById={cardsById}
              flagFor={flagFor}
              labelFor={labelFor}
              selectedId={selectedId}
              lastAddedId={lastAddedId}
              onSelect={onSelect}
              onRemove={onRemove}
            />
          ))}
        </div>
      )}
    </section>
  )
}

function EmptyBoard() {
  const { setNodeRef, isOver } = useDroppable({ id: 'deck-board' })
  return (
    <div ref={setNodeRef} className={isOver ? 'empty-board over' : 'empty-board'}>
      <h2>Deck is empty</h2>
      <p>Search the cube and click a card, or drag it here. Cards land in mana value columns, with lands in their own column.</p>
    </div>
  )
}

function DeckColumnView({
  column,
  cardsById,
  flagFor,
  labelFor,
  selectedId,
  lastAddedId,
  onSelect,
  onRemove,
}: {
  column: DeckColumn
  cardsById: Map<string, Card>
  flagFor: (id: string) => PickFlag
  labelFor: (id: string) => string
  selectedId: string | null
  lastAddedId: string | null
  onSelect: (id: string) => void
  onRemove: (id: string) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `column:${column.id}` })
  return (
    <div ref={setNodeRef} className={isOver ? 'column over' : 'column'}>
      <header>
        <span>{column.label}</span>
        <span>{column.cardIds.length}</span>
      </header>
      <SortableContext items={column.cardIds} strategy={verticalListSortingStrategy}>
        <div className="stack">
          {column.cardIds.map((id, index) => {
            const card = cardsById.get(id)
            if (!card) return null
            return (
              <DeckCard
                key={id}
                card={card}
                index={index}
                flag={flagFor(id)}
                label={labelFor(id)}
                selected={selectedId === id}
                justAdded={lastAddedId === id}
                onSelect={onSelect}
                onRemove={onRemove}
              />
            )
          })}
        </div>
      </SortableContext>
    </div>
  )
}

function DeckCard({
  card,
  index,
  flag,
  label,
  selected,
  justAdded,
  onSelect,
  onRemove,
}: {
  card: Card
  index: number
  flag: PickFlag
  label: string
  selected: boolean
  justAdded: boolean
  onSelect: (id: string) => void
  onRemove: (id: string) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: card.id })
  const localRef = useRef<HTMLDivElement | null>(null)
  const setRefs = useCallback(
    (node: HTMLDivElement | null) => {
      localRef.current = node
      setNodeRef(node)
    },
    [setNodeRef],
  )
  useEffect(() => {
    if (justAdded) localRef.current?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [justAdded])

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    '--i': String(index + 1),
  } as CSSProperties

  return (
    <div
      ref={setRefs}
      className={selected ? 'slot is-selected' : 'slot'}
      data-flag={flag}
      data-dragging={isDragging ? 'true' : 'false'}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onSelect(card.id)}
    >
      <CardFace card={card} flag={flag} label={label} />
      <button
        type="button"
        className="remove"
        aria-label={`Remove ${card.name}`}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation()
          onRemove(card.id)
        }}
      >
        ×
      </button>
    </div>
  )
}
