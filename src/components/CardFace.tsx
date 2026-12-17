import { useState } from 'react'
import { formatCmc } from '../lib/cardKind.ts'
import type { Card, PickFlag } from '../types.ts'

export function CardFace({ card, flag, label }: { card: Card; flag: PickFlag; label: string }) {
  const [failed, setFailed] = useState(false)
  const title = label ? `${card.name} — ${label}` : card.name
  if (!card.image || failed) {
    return (
      <div className={`text-card flag-${flag}`} title={title}>
        <span>{formatCmc(card.cmc)}</span>
        <strong>{card.name}</strong>
        <em>{card.typeLine}</em>
      </div>
    )
  }
  return (
    <img
      src={card.image}
      alt={card.name}
      title={title}
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  )
}
