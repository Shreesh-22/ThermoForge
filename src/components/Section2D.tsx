import { useEffect, useRef, useState } from 'react'
import type { SimulationConfig, SimulationResult } from '../engine/types'
import { sampleResult } from '../lib/field'
import { heat, niceStep } from '../lib/colormap'
import { f1, thick } from '../lib/format'
import { useWidth } from './charts'

const H = (t: number) => Math.max(7, 26 * Math.sqrt(t * 1e3))
export const sectionHeight = (c: SimulationConfig) => c.layers.reduce((s, l) => s + H(l.thickness), 0)
/** Computed temperature on the centre plane. Layer thickness is compressed; lateral size is to scale. */
export function Section2D({ config, result, range, span, cursor, onCursor, height }: { config: SimulationConfig; result: SimulationResult; range: [number, number]; span: number; cursor?: number | null; onCursor?: (u: number | null) => void; height?: number }) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const cv = useRef<HTMLCanvasElement>(null)
  const [tip, setTip] = useState<{ x: number; y: number; t: number; label: string } | null>(null)
  const total = sectionHeight(config), h = height ?? total
  const rows: { li: number; y0: number; hh: number }[] = []
  let y = h; config.layers.forEach((l, li) => { const hh = H(l.thickness); y -= hh; rows.push({ li, y0: y, hh }) })
  useEffect(() => {
    const c = cv.current; if (!c || !W) return
    const w = Math.round(W), hh = Math.round(h); c.width = w; c.height = hh
    const g = c.getContext('2d')!, im = g.createImageData(w, hh), step = niceStep(range[1] - range[0], 12)
    const T = new Float32Array(w * hh).fill(NaN)
    for (const r of rows) for (let py = Math.max(0, Math.round(r.y0)); py < Math.min(hh, Math.round(r.y0 + r.hh)); py++) { const u = 1 - (py + 0.5 - r.y0) / r.hh; for (let px = 0; px < w; px++) T[px + w * py] = sampleResult(result, config, r.li, ((px + 0.5) / w - 0.5) * span, 0, u) }
    for (let i = 0; i < w * hh; i++) { const t = T[i]; if (Number.isNaN(t)) continue; const q0 = Math.floor(t / step), df = (j: number) => !Number.isNaN(T[j]) && Math.floor(T[j] / step) !== q0; const e = (i % w > 0 && df(i - 1)) || (i >= w && df(i - w) && Math.abs(T[i - w] - t) < step); const s = e ? 0.62 : 1; const q = heat((t - range[0]) / (range[1] - range[0])); im.data.set([q[0] * s, q[1] * s, q[2] * s, 255], i * 4) }
    g.putImageData(im, 0, 0); g.strokeStyle = 'rgba(5,8,14,.75)'
    for (const r of rows) { const lw = (config.layers[r.li].width / span) * w; if (lw <= w + 1) g.strokeRect((w - lw) / 2 + 0.5, Math.round(r.y0) + 0.5, lw - 1, Math.round(r.hh)) }
  })
  return <div ref={ref} className="section2d" style={{ height: h }}
    onPointerMove={e => { const b = e.currentTarget.getBoundingClientRect(), u = (e.clientX - b.left) / b.width, py = e.clientY - b.top; onCursor?.(u); const r = rows.find(q => py >= q.y0 && py < q.y0 + q.hh); const t = r ? sampleResult(result, config, r.li, (u - 0.5) * span, 0, 1 - (py - r.y0) / r.hh) : NaN; setTip(r && Number.isFinite(t) ? { x: e.clientX - b.left, y: py, t, label: `${config.layers[r.li].label}, ${thick(config.layers[r.li].thickness)}` } : null) }}
    onPointerLeave={() => { onCursor?.(null); setTip(null) }}>
    <canvas ref={cv} style={{ width: '100%', height: h }} role="img" aria-label={`Computed temperature on the centre plane of ${config.name}, peak ${f1(result.maxTempC)} °C`} />
    {cursor != null && <span className="sync" style={{ left: `${cursor * 100}%` }} />}
    {tip && <div className="tip" style={{ left: Math.min(tip.x + 12, W - 150), top: Math.max(0, tip.y - 48) }}>{tip.label}<div className="num big">{f1(tip.t)} °C</div></div>}
  </div>
}
