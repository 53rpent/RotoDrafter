import type { Card, CardKind } from '../types.ts'

export function frontTypeLine(typeLine: string): string {
  return typeLine.split('//')[0]?.trim() || typeLine
}

export function category(card: Card): CardKind {
  const typeLine = frontTypeLine(card.typeLine)
  if (/\bLand\b/.test(typeLine)) return 'land'
  if (/\bCreature\b/.test(typeLine)) return 'creature'
  return 'noncreature'
}

export function formatCmc(cmc: number): string {
  if (!Number.isFinite(cmc)) return '0'
  if (Number.isInteger(cmc)) return String(cmc)
  return String(Math.round(cmc * 10) / 10)
}
