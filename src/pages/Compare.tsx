import { useEffect, useMemo, useState } from 'react'
import { go, useMats, useStore } from '../state/store'
import { EXAMPLES } from '../data/examples'
import type { SimulationConfig, SimulationResult } from '../engine/types'
import type { Uncertainty } from '../engine/simulate'
import { background } from '../workers/client'
import { LineChart, Panel } from '../components/charts'
import { Section2D, sectionHeight } from '../components/Section2D'
import { HeatLegend, I, Icon, MaterialSelect } from '../components/ui'
import { SERIES } from '../lib/colormap'
import { f, f1, grams, signed, usd } from '../lib/format'

const SHARED = [['power', 'Heat dissipation', 'W', 1], ['coolantTempC', 'Coolant', '°C', 1], ['h', 'Heat transfer coefficient', 'W/m²K', 1], ['source', 'Source size', 'mm', 1e3], ['hotspotShare', 'Hotspot share', '%', 100]] as const
type SK = (typeof SHARED)[number][0]
const get = (c: SimulationConfig, k: SK) => (k === 'source' ? `${(c.sourceWidth * 1e3).toFixed(1)} × ${(c.sourceLength * 1e3).toFixed(1)}` : k === 'hotspotShare' ? `${(c.hotspotShare * 100).toFixed(0)}` : String(+c[k].toPrecision(5)))
export default function Compare() {
  const mats = useMats(), s = useStore(), { compare, setCompare } = s
  const [lock, setLock] = useState<Set<SK>>(new Set(SHARED.map(x => x[0])))
  const [res, setRes] = useState<{ cfgs: SimulationConfig[]; r: SimulationResult[]; u: Uncertainty[] } | null>(null)
  const [err, setErr] = useState(''), [cur, setCur] = useState<number | null>(null)
  const A = compare[0]
  const cfgs = useMemo(() => compare.map((c, i) => { if (!i) return { ...c, model: '3d' as const }; const o: SimulationConfig = { ...c, model: '3d', targetTempC: A.targetTempC }; if (lock.has('power')) o.power = A.power; if (lock.has('coolantTempC')) o.coolantTempC = A.coolantTempC; if (lock.has('h')) o.h = A.h; if (lock.has('hotspotShare')) { o.hotspotShare = A.hotspotShare; o.hotspotSize = A.hotspotSize } if (lock.has('source')) { o.sourceWidth = A.sourceWidth; o.sourceLength = A.sourceLength } return o }), [compare, lock, A])
  useEffect(() => { let on = true; setErr(''); background.run({ kind: 'many', configs: cfgs, mats, resolution: 'fine', uncertainty: true }).then(o => on && setRes({ cfgs, r: o.results, u: o.uncertainty! }), e => on && setErr(e.message)); return () => { on = false } }, [cfgs, mats])
  const mism = SHARED.filter(([k]) => new Set(cfgs.map(c => get(c, k))).size > 1)
  const ok = res && res.cfgs.length === cfgs.length ? res : null
  const range = useMemo<[number, number]>(() => (ok ? [Math.floor(Math.min(...ok.r.map(r => r.minTempC))), Math.ceil(Math.max(...ok.r.map(r => r.maxTempC)))] : [0, 1]), [ok])
  const span = Math.max(...cfgs.flatMap(c => c.layers.map(l => l.width))) * 1.03, H = Math.max(...cfgs.map(sectionHeight))
  const options: [string, SimulationConfig][] = [['Active design', s.config], ...(s.opt?.result.ranked[0] ? [['Optimizer’s best', { ...structuredClone(s.opt.base), id: 'opt-best', name: `${s.opt.base.name}, optimized`, layers: s.opt.result.ranked[0].layers }] as [string, SimulationConfig]] : []), ...EXAMPLES.map(e => [e.title, e.config] as [string, SimulationConfig]), ...s.projects.map(p => [`Saved: ${p.config.name}`, p.config] as [string, SimulationConfig])]
  const add = (i: number) => setCompare([...compare, { ...structuredClone(options[i][1]), id: crypto.randomUUID() }])
  const prob = (i: number) => (ok ? ok.u[i].temps.filter((t, k) => t < ok.u[0].temps[k]).length / ok.u[0].temps.length : 0)
  const pct = (a: number, b: number) => (b ? (a / b - 1) * 100 : 0)
  const rise = (i: number) => ok!.r[i].maxTempC - cfgs[i].coolantTempC
  // material substitution: clone the baseline and swap one layer
  const [sub, setSub] = useState({ layer: '', mat: 'al6061' })
  const subLayer = A.layers.find(l => l.id === sub.layer) ?? A.layers[A.layers.length - 1]
  const names = cfgs.map((c, i) => (cfgs.findIndex(d => d.name === c.name) !== i ? `${c.name} (${i + 1})` : c.name))
  return <div className="page wide"><header className="lede"><h1>Comparison Lab</h1><p>Two to four designs under the same heat load and coolant, drawn on one temperature scale. The first design is the baseline.</p></header>
    <div className="filters">{compare.length < 4 && <select aria-label="Add a design" value="" onChange={e => e.target.value !== '' && add(+e.target.value)}><option value="">Add a design…</option>{options.map(([l], i) => <option key={i} value={i}>{l}</option>)}</select>}
      {compare.length < 4 && <span className="subst">or swap the baseline’s <select aria-label="Layer to swap" value={subLayer.id} onChange={e => setSub({ ...sub, layer: e.target.value })}>{A.layers.slice(1).map(l => <option key={l.id} value={l.id}>{l.label.toLowerCase()}</option>)}</select> to <MaterialSelect label="Substitute material" mats={mats} value={sub.mat} onChange={mat => setSub({ ...sub, mat })} /><button className="btn" onClick={() => { const m = mats[sub.mat]; setCompare([...compare, { ...structuredClone(A), id: crypto.randomUUID(), name: `${subLayer.label} in ${m.name}`, layers: A.layers.map(l => (l.id === subLayer.id ? { ...l, materialId: m.id, thickness: Math.min(m.maxThickness, Math.max(m.minThickness, l.thickness)), contact: m.roles.includes('tim') ? m.contactDefault : l.contact } : { ...l })) }]) }}>Add swap</button></span>}</div>
    <div className="locks"><b>Shared conditions</b>{SHARED.map(([k, l, u]) => <label key={k} className="check"><input type="checkbox" checked={lock.has(k)} onChange={() => { const n = new Set(lock); if (n.has(k)) n.delete(k); else n.add(k); setLock(n) }} />{l}<span className="num mute">{get(A, k)} {u}</span></label>)}</div>
    {mism.length > 0 && <p className="mismatch" role="alert">These designs are not under equal conditions. They differ in {mism.map(m => m[1].toLowerCase()).join(', ')}, so the temperatures are not directly comparable.</p>}
    {err && <p className="mismatch" role="alert">{err}</p>}
    {ok ? <>
      <div className="cmp" style={{ gridTemplateColumns: `repeat(${cfgs.length}, minmax(0, 1fr))` }}>{cfgs.map((c, i) => <section key={c.id + i} className="cmp-col">
        <header><i style={{ background: SERIES[i] }} /><h3>{names[i]}</h3><button className="icon" aria-label={`Open ${c.name} in Studio`} title="Open in Studio" onClick={() => { s.load(compare[i]); go('studio') }}><Icon size={15} d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5" /></button>{compare.length > 1 && <button className="icon" aria-label={`Remove ${c.name}`} onClick={() => setCompare(compare.filter((_, k) => k !== i))}><Icon size={15} d={I.close} /></button>}</header>
        <Section2D config={c} result={ok.r[i]} range={range} span={span} cursor={cur} onCursor={setCur} height={H} />
        <p className="cmp-peak"><strong className="num" data-testid={`cmp-peak-${i}`}>{f1(ok.r[i].maxTempC)} °C</strong>{i > 0 ? <span>{ok.r[i].maxTempC <= ok.r[0].maxTempC ? `${f1(ok.r[0].maxTempC - ok.r[i].maxTempC)} K cooler than baseline` : `${f1(ok.r[i].maxTempC - ok.r[0].maxTempC)} K hotter than baseline`}</span> : <span>Baseline</span>}</p></section>)}</div>
      <HeatLegend range={range} target={A.targetTempC} />
      <div className="cols cmp-b"><Panel title="Numbers"><div className="table-wrap"><table className="grid-t"><thead><tr><th />{cfgs.map((c, i) => <th key={i}><i className="sw" style={{ background: SERIES[i] }} />{names[i]}</th>)}</tr></thead><tbody>
        {([['Peak temperature', i => `${f1(ok.r[i].maxTempC)} °C`, null], ['Rise above coolant', i => `${f1(rise(i))} K`, i => pct(rise(i), rise(0))], ['Thermal resistance', i => `${f(ok.r[i].totalResistance, 4)} K/W`, i => pct(ok.r[i].totalResistance, ok.r[0].totalResistance)], ['Mass', i => grams(ok.r[i].massKg), i => pct(ok.r[i].massKg, ok.r[0].massKg)], ['Thickness', i => `${f(ok.r[i].thickness * 1e3)} mm`, i => pct(ok.r[i].thickness, ok.r[0].thickness)], ['Raw material cost', i => (ok.r[i].cost !== null ? `${usd(ok.r[i].cost!)} (${ok.r[i].costCoverage.priced} of ${ok.r[i].costCoverage.total} layers)` : 'Unavailable'), null], [`Meets ${A.targetTempC} °C`, i => (ok.r[i].meetsTarget ? 'Yes' : 'No'), null], ['Likely range, 5 to 95%', i => `${f1(ok.u[i].p5)} to ${f1(ok.u[i].p95)} °C`, null], [`Chance it meets ${A.targetTempC} °C`, i => `${Math.round((ok.u[i].temps.filter(t => t <= A.targetTempC).length / ok.u[i].temps.length) * 100)}%`, null], ['Chance it beats the baseline', i => (i ? `${Math.round(prob(i) * 100)}%` : '–'), null]] as [string, (i: number) => string, ((i: number) => number) | null][]).map(([l, g, d]) => <tr key={l}><th scope="row">{l}</th>{cfgs.map((_, i) => <td key={i} className="num">{g(i)}{d && i > 0 && <small>{signed(d(i), 0)}%</small>}</td>)}</tr>)}</tbody></table></div>
        <p className="mute small">The chance rows draw the same random properties, joints and coolant film for every design, 200 times, and count how often each design meets the limit or beats the baseline. They cover input uncertainty, not model error.</p></Panel>
        <Panel title="Where the temperature rise goes"><Drops cfgs={cfgs} r={ok.r} names={names} /></Panel></div>
      <Panel title="Sensitivity to power" note="Exact for this model, because conduction with fixed properties is linear in power."><LineChart title="Peak temperature against power for each design" xLabel="Heat dissipation (W)" yLabel="Peak (°C)" height={250} hLine={{ y: A.targetTempC, label: `Target ${A.targetTempC} °C` }} fmtY={v => v.toFixed(0)} series={cfgs.map((c, i) => { const x = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map(k => k * A.power || k * 100); return { name: names[i], x, y: x.map(p => c.coolantTempC + p * ok.r[i].totalResistance), color: SERIES[i] } })} /></Panel>
    </> : <div className="loading">Solving {cfgs.length} designs on the fine grid…</div>}
  </div>
}
const PART = ['#2F62B8', '#4C92FF', '#8FBCFF', '#1FA98A', '#7BD3BF', '#28D9E8', '#8D9DB3', '#5B6B82']
/** Contacts are merged into the layer they belong to so rows line up across designs. */
function Drops({ cfgs, r, names }: { cfgs: SimulationConfig[]; r: SimulationResult[]; names: string[] }) {
  const parts = r.map(x => { const m = new Map<string, number>(); x.breakdown.forEach(b => { const k = b.label.replace(/ contact$/, ''); m.set(k, (m.get(k) ?? 0) + b.deltaT) }); return m })
  const keys = [...new Set(parts.flatMap(p => [...p.keys()]))].filter(k => k !== 'Coolant film').concat('Coolant film').slice(0, 12), max = Math.max(...r.map((x, i) => x.maxTempC - cfgs[i].coolantTempC))
  return <div className="drops">{parts.map((p, i) => <div key={i}><b>{names[i]}</b><div className="seg-bar">{keys.map((k, j) => p.has(k) ? <span key={k} style={{ width: `${(p.get(k)! / max) * 100}%`, background: PART[j % PART.length] }} title={`${k}: ${f1(p.get(k)!)} K`}>{p.get(k)! / max > 0.07 ? f1(p.get(k)!) : ''}</span> : null)}</div></div>)}<div className="legend">{keys.map((k, j) => <span key={k}><i style={{ background: PART[j % PART.length] }} />{k}</span>)}</div><p className="mute small">Kelvin lost across each layer on the centreline, including its joint.</p></div>
}
