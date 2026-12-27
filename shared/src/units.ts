import type { Unit } from './types'

const LB_PER_KG = 2.2046226218

export function toKg(value: number, unit: Unit): number {
  return unit === 'kg' ? value : value / LB_PER_KG
}

/** Converts stored kilograms to a tidy number in the user's unit. */
export function fromKg(kg: number, unit: Unit): number {
  const value = unit === 'kg' ? kg : kg * LB_PER_KG
  // Snap to real plate increments so 135 lb survives the round trip through kg.
  const quarter = Math.round(value * 4) / 4
  if (Math.abs(quarter - value) < 0.005) return quarter
  return Math.round(value * 10) / 10
}

/** Parses what someone typed. Accepts a decimal comma. Null if not a number. */
export function parseNumber(text: string): number | null {
  const cleaned = text.trim().replace(',', '.')
  if (!/^(\d+\.?\d*|\.\d+)$/.test(cleaned)) return null
  return Number(cleaned)
}
