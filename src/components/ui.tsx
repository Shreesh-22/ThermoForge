import { useEffect, useId, useState, type ReactNode } from 'react'
import type { Material, MaterialMap, Role, SimulationConfig } from '../engine/types'
import { gradientCss, ticks } from '../lib/colormap'
import { SOURCES } from '../data/sources'

export const Icon = ({ d, size = 18 }: { d: string; size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
export const I = {
  up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', plus: 'M12 5v14M5 12h14', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z', off: 'M3 3l18 18M10 5.2A10 10 0 0112 5c6 0 10 7 10 7a18 18 0 01-3 3.8M6 6.8A18 18 0 002 12s4 7 10 7a10 10 0 004-.9',
  more: 'M6 9l6 6 6-6', close: 'M6 6l12 12M18 6L6 18', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', reset: 'M4 12a8 8 0 108-8 8 8 0 00-6 2.7M4 4v4h4', cam: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4z', panel: 'M4 5h16v14H4zM9 5v14', menu: 'M4 7h16M4 12h16M4 17h16', dl: 'M12 4v11M7 11l5 5 5-5M4 20h16',
}
/** Numeric input: free typing, committed when valid, with the reason shown when not. */
export function Num({ label, unit, value, onChange, min, max, step, digits = 4, slider, log, help }: { label: string; unit?: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; digits?: number; slider?: [number, number]; log?: boolean; help?: string }) {
  const id = useId()
  const show = (v: number) => String(+v.toPrecision(digits))
  const [t, setT] = useState(show(value)), [focus, setFocus] = useState(false)
  useEffect(() => { if (!focus) setT(show(value)) }, [value, focus]) // eslint-disable-line react-hooks/exhaustive-deps
  const v = Number(t), bad = t.trim() === '' || !Number.isFinite(v) ? 'Enter a number' : v < min || v > max ? `Use ${show(min)} to ${show(max)}` : ''
  const [lo, hi] = slider ?? [min, max]
  const pos = log ? Math.log(Math.max(value, lo) / lo) / Math.log(hi / lo) : (value - lo) / (hi - lo)
  return <div className={'num-field' + (bad ? ' bad' : '')}>
    <label htmlFor={id} title={help}>{label}</label>
    <span className="num-box"><input id={id} inputMode="decimal" value={t} aria-invalid={!!bad} aria-describedby={bad ? id + 'e' : undefined} onFocus={() => setFocus(true)} onBlur={() => { setFocus(false); setT(show(value)) }}
      onChange={e => { setT(e.target.value); const n = Number(e.target.value); if (e.target.value.trim() !== '' && Number.isFinite(n) && n >= min && n <= max) onChange(n) }}
      onKeyDown={e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const s = step ?? Math.pow(10, Math.floor(Math.log10(Math.abs(value) || 1)) - 1), n = Math.min(max, Math.max(min, +(value + (e.key === 'ArrowUp' ? s : -s)).toPrecision(10))); onChange(n); setT(show(n)) } }} />{unit && <em>{unit}</em>}</span>
    {slider && <input type="range" aria-label={`${label} slider`} min={0} max={1000} value={Math.round(Math.max(0, Math.min(1, pos)) * 1000)} style={{ ['--p' as string]: `${Math.max(0, Math.min(1, pos)) * 100}%` }} onChange={e => { const u = +e.target.value / 1000; onChange(+(log ? lo * Math.pow(hi / lo, u) : lo + u * (hi - lo)).toPrecision(3)) }} />}
    {bad && <small id={id + 'e'} role="alert">{bad}</small>}
  </div>
}
export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return <div className="seg" role="radiogroup" aria-label={label}>{options.map(([v, l]) => <button key={v} role="radio" aria-checked={value === v} onClick={() => onChange(v)}>{l}</button>)}</div>
}
export const Toggle = ({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: ReactNode }) => <button className="toggle" aria-pressed={on} onClick={() => onChange(!on)}>{children}</button>
export function MaterialSelect({ mats, value, onChange, role, label }: { mats: MaterialMap; value: string; onChange: (id: string) => void; role?: Role; label: string }) {
  const list = Object.values(mats), fits = (m: Material) => !role || m.roles.includes(role)
  const groups = [...new Set(list.map(m => (m.origin === 'library' ? m.category : 'Your materials')))]
  return <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>{groups.map(g => { const ms = list.filter(m => (m.origin === 'library' ? m.category : 'Your materials') === g && (fits(m) || m.id === value)); return ms.length ? <optgroup key={g} label={g}>{ms.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</optgroup> : null })}</select>
}
export function HeatLegend({ range, target, vertical }: { range: [number, number]; target?: number; vertical?: boolean }) {
  const t = ticks(range[0], range[1], 5), p = (v: number) => ((v - range[0]) / (range[1] - range[0])) * 100
  return <div className={'heat ' + (vertical ? 'v' : 'h')} role="img" aria-label={`Temperature scale from ${range[0].toFixed(0)} to ${range[1].toFixed(0)} degrees Celsius`}>
    <div className="ramp" style={{ background: gradientCss(vertical ? 'to top' : 'to right') }}>{target != null && target > range[0] && target < range[1] && <i className="mark" style={vertical ? { bottom: `${p(target)}%` } : { left: `${p(target)}%` }} title={`Target ${target} °C`} />}</div>
    <div className="scale">{t.map(v => <span key={v} className="num" style={vertical ? { bottom: `${p(v)}%` } : { left: `${p(v)}%` }}>{+v.toPrecision(4)}</span>)}</div><span className="u">°C</span>
  </div>
}
/** The stack drawn in miniature: widths to scale, thickness compressed, colored by material. */
export function Strata({ config, mats, width = 92, height = 48 }: { config: SimulationConfig; mats: MaterialMap; width?: number; height?: number }) {
  const hs = config.layers.map(l => Math.max(2.5, 9 * Math.sqrt(l.thickness * 1e3))), sum = hs.reduce((a, b) => a + b, 0), k = Math.min(1, height / sum), mw = Math.max(...config.layers.map(l => l.width))
  let y = height
  return <svg width={width} height={height} aria-hidden="true" className="strata">{config.layers.map((l, i) => { const h = hs[i] * k; y -= h; const w = (l.width / mw) * width; return <rect key={l.id} x={(width - w) / 2} y={y} width={w} height={Math.max(1, h - 0.8)} fill={mats[l.materialId]?.color ?? '#555'} /> })}</svg>
}
export const Src = ({ id }: { id: string }) => { const s = SOURCES[id]; return s ? <a href={s.url} target="_blank" rel="noreferrer noopener" title={s.note}>{s.title}</a> : null }
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [onClose])
  return <div className="scrim" onPointerDown={e => e.target === e.currentTarget && onClose()}><div className={'drawer' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title}><header><h2>{title}</h2><button className="icon" aria-label="Close" autoFocus onClick={onClose}><Icon d={I.close} /></button></header><div className="drawer-body">{children}</div></div></div>
}
interface Host { use?: (n: string) => Promise<{ save: (f: { filename: string; data: Blob }) => Promise<unknown> } | null> }
export async function download(rawName: string, data: string | Blob, type = 'text/plain') {
  const name = rawName.replace(/[^\w.\- ]+/g, '').trim() || 'thermoforge', blob = data instanceof Blob ? data : new Blob([data], { type })
  const host = (window as unknown as { claude?: Host }).claude
  if (host?.use) { try { const d = await host.use('downloads'); if (d) await d.save({ filename: name, data: blob }) } catch { /* the viewer declined */ } return }
  const u = URL.createObjectURL(blob), a = document.createElement('a')
  a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000)
}
