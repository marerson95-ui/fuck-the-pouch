import { useRef, useState } from 'react'

export interface Datum {
  label: string
  value: number | null
  tip?: string
  color?: string
}

export interface RefLine {
  value: number
  label: string
  kind: 'baseline' | 'target'
}

const W = 340
const PAD = { l: 30, r: 8, t: 12, b: 22 }

function niceMax(v: number): number {
  if (v <= 0) return 1
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  const n = v / p
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10
  return step * p
}

function useHover() {
  const ref = useRef<SVGSVGElement>(null)
  const [idx, setIdx] = useState<number | null>(null)
  const handler = (n: number, x0: number, x1: number) => (e: React.PointerEvent) => {
    const svg = ref.current
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * W
    const i = Math.round(((x - x0) / (x1 - x0)) * (n - 1))
    setIdx(Math.max(0, Math.min(n - 1, i)))
  }
  return { ref, idx, setIdx, handler }
}

function Tooltip({ x, text }: { x: number; text: string }) {
  const left = Math.max(4, Math.min(W - 4, x))
  const pct = (left / W) * 100
  return (
    <div className="chart-tip" style={{ left: `${pct}%`, transform: `translateX(${pct > 70 ? '-100%' : pct < 30 ? '0' : '-50%'})` }}>
      {text}
    </div>
  )
}

/** Säulendiagramm mit optionalen Referenzlinien (Ausgangswert / Ziel) */
export function BarChart({ data, refs = [], steps, height = 170, color = 'var(--series-1)', unit = '' }: { data: Datum[]; refs?: RefLine[]; steps?: number[]; height?: number; color?: string; unit?: string }) {
  const { ref, idx, setIdx, handler } = useHover()
  const vals = data.map((d) => d.value ?? 0)
  const max = niceMax(Math.max(1, ...vals, ...refs.map((r) => r.value), ...(steps ?? [])))
  const ih = height - PAD.t - PAD.b
  const iw = W - PAD.l - PAD.r
  const n = data.length
  const slot = iw / Math.max(1, n)
  const bw = Math.max(2, Math.min(22, slot - 2))
  const y = (v: number) => PAD.t + ih - (v / max) * ih
  const x0 = PAD.l + slot / 2
  const x1 = PAD.l + slot * (n - 0.5)
  const labelEvery = Math.ceil(n / 7)
  return (
    <div className="chart">
      <svg ref={ref} viewBox={`0 0 ${W} ${height}`} role="img" onPointerMove={handler(n, x0, x1)} onPointerDown={handler(n, x0, x1)} onPointerLeave={() => setIdx(null)}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(max * f)} y2={y(max * f)} className="grid" />
            <text x={PAD.l - 6} y={y(max * f) + 3} className="axis" textAnchor="end">
              {Math.round(max * f)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const v = d.value ?? 0
          const cx = PAD.l + slot * (i + 0.5)
          const h = Math.max(v > 0 ? 2 : 0, (v / max) * ih)
          const r = Math.min(4, bw / 2, h)
          const top = PAD.t + ih - h
          const xL = cx - bw / 2
          // oben abgerundet, unten bündig an der Basislinie
          const path = h > 0 ? `M${xL},${PAD.t + ih} V${top + r} Q${xL},${top} ${xL + r},${top} H${xL + bw - r} Q${xL + bw},${top} ${xL + bw},${top + r} V${PAD.t + ih} Z` : ''
          return (
            <g key={i}>
              {path && <path d={path} fill={d.color ?? color} opacity={idx === null || idx === i ? 1 : 0.45} />}
              {i % labelEvery === 0 && (
                <text x={cx} y={height - 6} className="axis" textAnchor="middle">
                  {d.label}
                </text>
              )}
            </g>
          )
        })}
        {refs.map((r) => (
          <g key={r.kind}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(r.value)} y2={y(r.value)} className={`ref ref-${r.kind}`} />
            <text x={W - PAD.r} y={y(r.value) - 4} className="ref-label" textAnchor="end">
              {r.label}
            </text>
          </g>
        ))}
        {steps && steps.length === n && (
          <path
            className="ref ref-target"
            fill="none"
            d={steps.map((v, i) => `${i === 0 ? 'M' : 'L'}${PAD.l + slot * i},${y(v)} H${PAD.l + slot * (i + 1)}`).join(' ')}
          />
        )}
        <line x1={PAD.l} x2={W - PAD.r} y1={PAD.t + ih} y2={PAD.t + ih} className="baseline" />
      </svg>
      {idx !== null && data[idx] && <Tooltip x={PAD.l + slot * (idx + 0.5)} text={data[idx].tip ?? `${data[idx].label}: ${data[idx].value ?? '–'}${unit}`} />}
    </div>
  )
}

/** Liniendiagramm (eine Reihe), Lücken bei fehlenden Werten, Fadenkreuz beim Berühren */
export function LineChart({ data, height = 160, color = 'var(--series-1)', minY, maxY, area = false, unit = '' }: { data: Datum[]; height?: number; color?: string; minY?: number; maxY?: number; area?: boolean; unit?: string }) {
  const { ref, idx, setIdx, handler } = useHover()
  const vals = data.map((d) => d.value).filter((v): v is number => v !== null)
  const lo = minY ?? Math.min(0, ...vals)
  const hi = maxY ?? niceMax(Math.max(1, ...vals))
  const ih = height - PAD.t - PAD.b
  const iw = W - PAD.l - PAD.r
  const n = data.length
  const x = (i: number) => PAD.l + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw)
  const y = (v: number) => PAD.t + ih - ((v - lo) / (hi - lo || 1)) * ih
  const segs: string[] = []
  let cur = ''
  data.forEach((d, i) => {
    if (d.value === null) {
      if (cur) segs.push(cur)
      cur = ''
    } else cur += `${cur ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`
  })
  if (cur) segs.push(cur)
  const areaPath = area && vals.length > 1 && data.every((d) => d.value !== null) ? `${segs[0]} L${x(n - 1)},${y(lo)} L${x(0)},${y(lo)} Z` : null
  const labelEvery = Math.ceil(n / 6)
  const hov = idx !== null ? data[idx] : null
  return (
    <div className="chart">
      <svg ref={ref} viewBox={`0 0 ${W} ${height}`} role="img" onPointerMove={handler(n, x(0), x(n - 1))} onPointerDown={handler(n, x(0), x(n - 1))} onPointerLeave={() => setIdx(null)}>
        {[0, 0.5, 1].map((f) => {
          const v = lo + (hi - lo) * f
          return (
            <g key={f}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} className="grid" />
              <text x={PAD.l - 6} y={y(v) + 3} className="axis" textAnchor="end">
                {Math.round(v)}
              </text>
            </g>
          )
        })}
        {areaPath && <path d={areaPath} fill={color} opacity={0.12} />}
        {segs.map((s, i) => (
          <path key={i} d={s} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {data.map((d, i) =>
          d.value !== null && (n <= 31 || i === idx) ? <circle key={i} cx={x(i)} cy={y(d.value)} r={idx === i ? 5 : 3} fill={color} stroke="var(--surface-1)" strokeWidth={2} /> : null,
        )}
        {data.map((d, i) =>
          i % labelEvery === 0 ? (
            <text key={`l${i}`} x={x(i)} y={height - 6} className="axis" textAnchor="middle">
              {d.label}
            </text>
          ) : null,
        )}
        {idx !== null && <line x1={x(idx)} x2={x(idx)} y1={PAD.t} y2={PAD.t + ih} className="crosshair" />}
      </svg>
      {hov && idx !== null && <Tooltip x={x(idx)} text={hov.tip ?? `${hov.label}: ${hov.value === null ? 'kein Wert' : hov.value + unit}`} />}
    </div>
  )
}

/** Fortschrittsring */
export function Ring({ value, max, size = 220, stroke = 12, tone = 'brand', children }: { value: number; max: number; size?: number; stroke?: number; tone?: 'brand' | 'warn' | 'bad'; children?: React.ReactNode }) {
  const r = size / 2 - stroke
  const c = 2 * Math.PI * r
  const f = max > 0 ? Math.min(1, value / max) : value > 0 ? 1 : 0
  const col = tone === 'bad' ? 'var(--bad)' : tone === 'warn' ? 'var(--warn)' : 'url(#ringGrad)'
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`}>
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3fe0f2" />
            <stop offset="1" stopColor="#8c6dff" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke={col} opacity={tone === 'brand' ? 0.32 : 0.2} strokeWidth={stroke} fill="none" />
        {f === 0 && <circle cx={size / 2} cy={stroke} r={stroke / 2} fill="#3fe0f2" />}
        {f > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            strokeWidth={stroke}
            stroke={col}
            strokeLinecap="round"
            className={`ring-arc ${tone}`}
            strokeDasharray={`${c * f} ${c}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ transition: 'stroke-dasharray .6s cubic-bezier(.2,.8,.2,1)' }}
          />
        )}
      </svg>
      <div className="ring-center">{children}</div>
    </div>
  )
}

/** Mehrere Reihen auf einer Achse (z. B. zwei Spieler), mit Fadenkreuz und Tooltip für alle Reihen */
export function MultiLine({ labels, series, height = 170, minY = 0, maxY, unit = '' }: { labels: string[]; series: { name: string; color: string; values: (number | null)[] }[]; height?: number; minY?: number; maxY?: number; unit?: string }) {
  const { ref, idx, setIdx, handler } = useHover()
  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== null))
  const hi = maxY ?? niceMax(Math.max(1, ...all))
  const ih = height - PAD.t - PAD.b
  const iw = W - PAD.l - PAD.r
  const n = labels.length
  const x = (i: number) => PAD.l + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw)
  const y = (v: number) => PAD.t + ih - ((v - minY) / (hi - minY || 1)) * ih
  const labelEvery = Math.ceil(n / 6)
  return (
    <div className="chart">
      <svg ref={ref} viewBox={`0 0 ${W} ${height}`} role="img" onPointerMove={handler(n, x(0), x(n - 1))} onPointerDown={handler(n, x(0), x(n - 1))} onPointerLeave={() => setIdx(null)}>
        {[0, 0.5, 1].map((f) => {
          const v = minY + (hi - minY) * f
          return (
            <g key={f}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} className="grid" />
              <text x={PAD.l - 6} y={y(v) + 3} className="axis" textAnchor="end">
                {Math.round(v)}
              </text>
            </g>
          )
        })}
        {series.map((s) => {
          let d = ''
          s.values.forEach((v, i) => {
            if (v === null) return
            d += `${d ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`
          })
          return <path key={s.name} d={d} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        })}
        {series.map((s) =>
          s.values.map((v, i) => (v !== null && (i === idx || n <= 16) ? <circle key={`${s.name}${i}`} cx={x(i)} cy={y(v)} r={i === idx ? 5 : 3} fill={s.color} stroke="var(--surface-1)" strokeWidth={2} /> : null)),
        )}
        {labels.map((l, i) =>
          i % labelEvery === 0 ? (
            <text key={`l${i}`} x={x(i)} y={height - 6} className="axis" textAnchor="middle">
              {l}
            </text>
          ) : null,
        )}
        {idx !== null && <line x1={x(idx)} x2={x(idx)} y1={PAD.t} y2={PAD.t + ih} className="crosshair" />}
      </svg>
      {idx !== null && <Tooltip x={x(idx)} text={`${labels[idx]}: ${series.map((s) => `${s.name} ${s.values[idx] ?? '–'}${unit}`).join(' · ')}`} />}
    </div>
  )
}
