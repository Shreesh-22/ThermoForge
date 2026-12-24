import { useId, useRef, useState, useLayoutEffect, type ReactNode, type PointerEvent } from 'react'
import { ticks, SERIES } from '../lib/colormap'
import { sig } from '../lib/format'

export function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T | null>(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => { const el = ref.current; if (!el) return; const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth); return () => ro.disconnect() }, [])
  return [ref, w]
}
export interface Series { name: string; x: number[]; y: number[]; color?: string; dash?: boolean }
interface LineProps { series: Series[]; xLabel: string; yLabel: string; height?: number; xLog?: boolean; mark?: { x: number; label: string }; hLine?: { y: number; label: string }; bands?: { x0: number; x1: number; label: string; color: string }[]; fmtX?: (v: number) => string; fmtY?: (v: number) => string; title: string }

export function LineChart({ series, xLabel, yLabel, height = 210, xLog, mark, hLine, bands, title, fmtX = v => sig(v), fmtY = v => sig(v, 4) }: LineProps) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const [hx, setHx] = useState<number | null>(null)
  const id = useId()
  const live = series.filter(s => s.x.length > 1)
  const P = { l: 58, r: 14, t: 12, b: 36 }, w = Math.max(40, W - P.l - P.r), h = height - P.t - P.b
  const xs = live.flatMap(s => s.x), ys = live.flatMap(s => s.y).concat(hLine ? [hLine.y] : [])
  if (!xs.length) return <div ref={ref} className="chart-empty" style={{ height }}>Computing…</div>
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  const pad = (y1 - y0 || 1) * 0.08; y0 -= pad; y1 += pad
  if (x1 === x0) x1 = x0 + 1
  const tx = (v: number) => (xLog ? Math.log(v / x0) / Math.log(x1 / x0) : (v - x0) / (x1 - x0)) * w, ty = (v: number) => h - ((v - y0) / (y1 - y0)) * h
  const xt = xLog ? [1, 2, 5].flatMap(m => Array.from({ length: 9 }, (_, i) => m * 10 ** i)).filter(v => v >= x0 && v <= x1).sort((a, b) => a - b).filter((v, i, a) => a.length <= 6 || String(v)[0] === '1' || i % 2 === 0) : ticks(x0, x1, w < 260 ? 3 : 5)
  const at = (s: Series, v: number) => { const i = s.x.findIndex(q => q >= v); if (i <= 0) return s.y[i < 0 ? s.y.length - 1 : 0]; const a = s.x[i - 1], b = s.x[i]; return b === a ? s.y[i] : s.y[i - 1] + ((s.y[i] - s.y[i - 1]) * (v - a)) / (b - a) }
  const move = (e: PointerEvent<SVGRectElement>) => { const r = e.currentTarget.getBoundingClientRect(), u = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); setHx(xLog ? x0 * Math.pow(x1 / x0, u) : x0 + u * (x1 - x0)) }
  return (
    <div ref={ref} className="chart">
      {live.length > 1 && <Legend items={live.map((s, i) => ({ name: s.name, color: s.color ?? SERIES[i] }))} />}
      <svg width={W} height={height} role="img" aria-label={title}>
        <defs><clipPath id={id}><rect width={w} height={h} /></clipPath></defs>
        <g transform={`translate(${P.l},${P.t})`}>
          {bands?.map((b, i) => <g key={i}><rect x={tx(b.x0)} width={Math.max(0, tx(b.x1) - tx(b.x0))} height={h} fill={i % 2 ? '#0c1420' : '#1a2940'} opacity={0.75} />{tx(b.x1) - tx(b.x0) > b.label.length * 6.4 + 8 && <text x={(tx(b.x0) + tx(b.x1)) / 2} y={h - 8} textAnchor="middle" className="tick" style={{ fontFamily: 'var(--sans)' }}>{b.label}</text>}</g>)}
          {ticks(y0, y1, 4).map(v => <g key={v}><line x2={w} y1={ty(v)} y2={ty(v)} className="grid" /><text x={-8} y={ty(v)} dy="0.32em" textAnchor="end" className="tick">{fmtY(v)}</text></g>)}
          {xt.map(v => <text key={v} x={tx(v)} y={h + 15} textAnchor="middle" className="tick">{fmtX(v)}</text>)}
          <line x2={w} y1={h} y2={h} className="axis" />
          <text x={w / 2} y={h + 31} textAnchor="middle" className="axis-label">{xLabel}</text>
          <text transform={`translate(${-46},${h / 2}) rotate(-90)`} textAnchor="middle" className="axis-label">{yLabel}</text>
          {hLine && <g><line x2={w} y1={ty(hLine.y)} y2={ty(hLine.y)} className="target" /><text x={4} y={ty(hLine.y) - 5} className="note">{hLine.label}</text></g>}
          <g clipPath={`url(#${id})`}>{live.map((s, i) => <path key={i} d={s.x.map((v, k) => `${k ? 'L' : 'M'}${tx(v).toFixed(1)},${ty(s.y[k]).toFixed(1)}`).join('')} fill="none" stroke={s.color ?? SERIES[i]} strokeWidth={2} strokeDasharray={s.dash ? '5 4' : undefined} strokeLinejoin="round" />)}</g>
          {mark && mark.x >= x0 && mark.x <= x1 && <g><circle cx={tx(mark.x)} cy={ty(at(live[0], mark.x))} r={5} fill={live[0].color ?? SERIES[0]} stroke="var(--surface)" strokeWidth={2} />{hx === null && <text x={tx(mark.x)} y={ty(at(live[0], mark.x)) - 11} textAnchor={tx(mark.x) > w - 50 ? 'end' : tx(mark.x) < 50 ? 'start' : 'middle'} className="note">{mark.label}</text>}</g>}
          {hx !== null && <g pointerEvents="none"><line x1={tx(hx)} x2={tx(hx)} y2={h} className="cross" />{live.map((s, i) => <circle key={i} cx={tx(hx)} cy={ty(at(s, hx))} r={4} fill={s.color ?? SERIES[i]} stroke="var(--surface)" strokeWidth={2} />)}</g>}
          <rect width={w} height={h} fill="transparent" onPointerMove={move} onPointerLeave={() => setHx(null)} />
        </g>
      </svg>
      {hx !== null && <div className="tip" style={{ left: Math.min(Math.max(P.l + tx(hx) + 12, 0), W - 170), top: 16 }}><b>{fmtX(hx)}</b> <span className="mute">{xLabel}</span>{live.map((s, i) => <div key={i}><i style={{ background: s.color ?? SERIES[i] }} />{live.length > 1 && s.name} <b className="num">{fmtY(at(s, hx))}</b></div>)}</div>}
    </div>
  )
}
export const Legend = ({ items }: { items: { name: string; color: string }[] }) => <div className="legend">{items.map(i => <span key={i.name}><i style={{ background: i.color }} />{i.name}</span>)}</div>

export function BarList({ rows, unit, max }: { rows: { label: string; value: number; color: string; sub?: string }[]; unit: string; max?: number }) {
  const m = max ?? Math.max(...rows.map(r => r.value), 1e-12)
  return <div className="bars">{rows.map((r, i) => <div className="brow" key={i} title={`${r.label}: ${sig(r.value, 4)} ${unit}`}><span className="bar-l">{r.label}</span><span className="bar-t"><span style={{ width: `${Math.max(0.6, (r.value / m) * 100)}%`, background: r.color }} /></span><span className="bar-v num">{sig(r.value)}{r.sub && <em>{r.sub}</em>}</span></div>)}</div>
}
export function Histogram({ values, marks, xLabel, height = 210 }: { values: number[]; marks: { x: number; label: string }[]; xLabel: string; height?: number }) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const [hov, setHov] = useState<number | null>(null)
  const P = { l: 14, r: 14, t: 30, b: 36 }, w = Math.max(40, W - P.l - P.r), h = height - P.t - P.b
  const lo = Math.min(...values), hi = Math.max(...values), n = 24, bw = (hi - lo) / n || 1
  const c = new Array(n).fill(0); values.forEach(v => c[Math.min(n - 1, Math.floor((v - lo) / bw))]++)
  const m = Math.max(...c), tx = (v: number) => ((v - lo) / (hi - lo || 1)) * w
  return <div ref={ref} className="chart"><svg width={W} height={height} role="img" aria-label="Distribution of peak temperature">
    <g transform={`translate(${P.l},${P.t})`}>
      {c.map((k, i) => <rect key={i} x={(i * w) / n + 1} width={Math.max(0.5, w / n - 2)} y={h - (k / m) * h} height={(k / m) * h} rx={2} fill={SERIES[0]} opacity={hov === i ? 1 : 0.8} onPointerEnter={() => setHov(i)} onPointerLeave={() => setHov(null)}><title>{`${(lo + i * bw).toFixed(1)} to ${(lo + (i + 1) * bw).toFixed(1)} °C: ${k} samples`}</title></rect>)}
      <line x2={w} y1={h} y2={h} className="axis" />
      {ticks(lo, hi, 6).map(v => <text key={v} x={tx(v)} y={h + 15} textAnchor="middle" className="tick">{sig(v, 4)}</text>)}
      {marks.filter(k => k.x >= lo && k.x <= hi).map((k, i) => <g key={i}><line x1={tx(k.x)} x2={tx(k.x)} y1={-6} y2={h} className="target" /><text x={tx(k.x)} y={-12} textAnchor={tx(k.x) > w - 60 ? 'end' : tx(k.x) < 60 ? 'start' : 'middle'} className="note">{k.label}</text></g>)}
      <text x={w / 2} y={h + 31} textAnchor="middle" className="axis-label">{xLabel}</text>
    </g></svg></div>
}
export function ScatterPlot({ points, xLabel, yLabel, height = 340, onPick, line, target }: { points: { x: number; y: number; kind: 'infeasible' | 'feasible' | 'pareto' | 'best' | 'baseline'; label: string; key?: string }[]; xLabel: string; yLabel: string; height?: number; onPick?: (key: string) => void; line?: { x: number; y: number }[]; target?: number | null }) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const [hov, setHov] = useState<number | null>(null)
  const P = { l: 50, r: 16, t: 14, b: 40 }, w = Math.max(40, W - P.l - P.r), h = height - P.t - P.b
  if (!points.length) return <div ref={ref} className="chart-empty" style={{ height }}>Waiting for the first candidates…</div>
  const core = [...points].map(p => p.y).sort((a, b) => a - b)
  const xs = points.map(p => p.x); let x0 = 0, x1 = Math.max(...xs) * 1.04, y0 = core[0], y1 = Math.max(core[Math.floor(core.length * 0.985)], ...points.filter(p => p.kind === 'baseline').map(p => p.y))
  const pd = (y1 - y0 || 1) * 0.07; y0 -= pd; y1 += pd
  const tx = (v: number) => ((v - x0) / (x1 - x0)) * w, ty = (v: number) => h - ((v - y0) / (y1 - y0)) * h
  const st = { infeasible: ['#5B6B82', 2, 0.45], feasible: ['#4C92FF', 2.6, 0.6], pareto: ['#28D9E8', 5, 1], best: ['#FF9A46', 7.5, 1], baseline: ['#F2F6FC', 6.5, 1] } as const
  const p = hov !== null ? points[hov] : null
  return <div ref={ref} className="chart"><svg width={W} height={height} role="img" aria-label={`${yLabel} against ${xLabel}`}>
    <g transform={`translate(${P.l},${P.t})`}>
      {ticks(y0, y1, 5).map(v => <g key={v}><line x2={w} y1={ty(v)} y2={ty(v)} className="grid" /><text x={-8} y={ty(v)} dy="0.32em" textAnchor="end" className="tick">{sig(v)}</text></g>)}
      {ticks(x0, x1, 6).map(v => <text key={v} x={tx(v)} y={h + 16} textAnchor="middle" className="tick">{sig(v)}</text>)}
      <line x2={w} y1={h} y2={h} className="axis" />
      {target != null && target > y0 && target < y1 && <g><line x2={w} y1={ty(target)} y2={ty(target)} className="target" /><text x={w - 4} y={ty(target) - 6} textAnchor="end" className="note">Limit {sig(target)} °C</text></g>}
      {line && line.length > 1 && <path d={line.map((q, i) => `${i ? 'L' : 'M'}${tx(q.x)},${ty(q.y)}`).join('')} fill="none" stroke="#28D9E8" strokeWidth={1.5} opacity={0.6} />}
      {points.map((q, i) => q.y > y1 ? null : <circle key={i} cx={tx(q.x)} cy={ty(q.y)} r={st[q.kind][1] + (hov === i ? 2 : 0)} fill={st[q.kind][0]} opacity={st[q.kind][2]} stroke={q.kind === 'infeasible' || q.kind === 'feasible' ? 'none' : 'var(--surface)'} strokeWidth={2} style={q.key && onPick ? { cursor: 'pointer' } : undefined} onPointerEnter={() => setHov(i)} onPointerLeave={() => setHov(null)} onClick={() => q.key && onPick?.(q.key)} />)}
      <text x={w / 2} y={h + 34} textAnchor="middle" className="axis-label">{xLabel}</text>
      <text transform={`translate(-38,${h / 2}) rotate(-90)`} textAnchor="middle" className="axis-label">{yLabel}</text>
    </g></svg>
    {p && <div className="tip" style={{ left: Math.min(P.l + tx(p.x) + 12, W - 220), top: Math.max(4, P.t + ty(p.y) - 30) }}>{p.label && <div>{p.label}</div>}<b className="num">{sig(p.y, 4)} °C</b>, <b className="num">{sig(p.x)}</b> g</div>}
  </div>
}
export const Panel = ({ title, children, right, note }: { title: string; children: ReactNode; right?: ReactNode; note?: string }) => <section className="panel"><header><h3>{title}</h3>{right}</header>{note && <p className="mute small">{note}</p>}{children}</section>
