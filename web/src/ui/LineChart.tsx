import { useEffect, useRef, useState } from 'react'
import { formatDate, formatNumber, formatShortDate } from '../app/format'

export interface Point { date: string; value: number; detail: string }

const HEIGHT = 240
const PAD = { top: 12, right: 20, bottom: 28, left: 48 }

function niceTicks(min: number, max: number): number[] {
  const span = max - min || Math.max(1, Math.abs(max) * 0.1)
  const rough = span / 3
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough)!
  const start = Math.max(0, Math.floor(min / step) * step)
  const ticks = [start]
  while (ticks.at(-1)! < max) ticks.push(Number((ticks.at(-1)! + step).toFixed(6)))
  if (ticks.length < 2) ticks.push(start + step)
  return ticks
}

/** One series over time. Tap, hover or use the arrow keys to read a point. */
export function LineChart({ points, label, unit }: { points: Point[]; label: string; unit: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [active, setActive] = useState<number | null>(null)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])
  useEffect(() => setActive(null), [points])

  const times = points.map((p) => Date.parse(p.date))
  const [t0, t1] = [times[0]!, times.at(-1)!]
  const values = points.map((p) => p.value)
  const ticks = niceTicks(Math.min(...values), Math.max(...values))
  const [lo, hi] = [ticks[0]!, ticks.at(-1)!]
  const x = (t: number) => t1 === t0
    ? (PAD.left + width - PAD.right) / 2
    : PAD.left + ((t - t0) / (t1 - t0)) * (width - PAD.left - PAD.right)
  const y = (v: number) => HEIGHT - PAD.bottom - ((v - lo) / (hi - lo)) * (HEIGHT - PAD.top - PAD.bottom)
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(times[i]!)},${y(p.value)}`).join('')
  const dates = t1 === t0 ? [t0] : [t0, (t0 + t1) / 2, t1]

  function nearest(clientX: number) {
    const px = clientX - box.current!.getBoundingClientRect().left
    let best = 0
    times.forEach((t, i) => { if (Math.abs(x(t) - px) < Math.abs(x(times[best]!) - px)) best = i })
    setActive(best)
  }
  const latest = points.length - 1
  const shown = active === null ? undefined : points[active]
  const withUnit = (v: number) => `${formatNumber(v)} ${unit}`

  return (
    <div ref={box} className="relative" style={{ height: HEIGHT }}>
      {width > 0 && (
        <svg width={width} height={HEIGHT} tabIndex={0} role="img"
          aria-label={`${label} over ${points.length} sessions, latest ${withUnit(points[latest]!.value)}. Use the arrow keys to read each one.`}
          className="block touch-pan-y rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-ink"
          onPointerMove={(e) => nearest(e.clientX)} onPointerDown={(e) => nearest(e.clientX)}
          onPointerLeave={(e) => { if (e.pointerType === 'mouse') setActive(null) }} onBlur={() => setActive(null)}
          onKeyDown={(e) => {
            const by = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
            if (!by) return
            e.preventDefault()
            setActive(Math.min(latest, Math.max(0, (active ?? latest + (by < 0 ? 1 : 0)) + by)))
          }}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--line)" />
              <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" fontSize="13" fill="var(--muted)">{formatNumber(t)}</text>
            </g>
          ))}
          {dates.map((t, i) => (
            <text key={i} x={x(t)} y={HEIGHT - 6} fontSize="13" fill="var(--muted)"
              textAnchor={dates.length === 1 || i === 1 ? 'middle' : i === 0 ? 'start' : 'end'}>{formatShortDate(t)}</text>
          ))}
          {active !== null && (
            <line x1={x(times[active]!)} x2={x(times[active]!)} y1={PAD.top} y2={HEIGHT - PAD.bottom} stroke="var(--line-strong)" />
          )}
          <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={x(times[active ?? latest]!)} cy={y(points[active ?? latest]!.value)} r="5"
            fill="var(--accent)" stroke="var(--solid)" strokeWidth="2" />
        </svg>
      )}
      {shown && active !== null && (
        <div role="status" className="pointer-events-none absolute top-0 w-44 rounded-2xl border border-line bg-solid px-3 py-2 text-[15px] shadow-md"
          style={{ left: Math.max(0, x(times[active]!) > width / 2 ? x(times[active]!) - 188 : Math.min(x(times[active]!) + 12, width - 176)) }}>
          <strong className="block">{withUnit(shown.value)}</strong>
          <span className="block text-muted">{formatDate(shown.date)}</span>
          <span className="block text-muted tabular-nums">{shown.detail}</span>
        </div>
      )}
    </div>
  )
}
