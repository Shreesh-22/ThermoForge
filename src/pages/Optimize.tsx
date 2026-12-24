import { useMemo, useRef, useState } from 'react'
import { go, useMats, useStore } from '../state/store'
import { useSolve } from '../state/useSolve'
import { searchSize, type Candidate, type OptimizationConfig, type Objective, type Slot } from '../engine/optimize'
import type { SimulationConfig } from '../engine/types'
import { optimizerPool } from '../workers/client'
import { Panel, ScatterPlot } from '../components/charts'
import { Num, Strata } from '../components/ui'
import { f, f1, grams, int, signed, thick, usd } from '../lib/format'

const PRESETS: [string, string, Record<Objective, number>][] = [['balanced', 'Balanced', { temperature: 3, mass: 1, cost: 0, thickness: 0.5 }], ['cool', 'Coolest', { temperature: 1, mass: 0, cost: 0, thickness: 0 }], ['light', 'Lightest', { temperature: 0, mass: 1, cost: 0, thickness: 0 }], ['cheap', 'Cheapest metal', { temperature: 0.2, mass: 0, cost: 1, thickness: 0 }]]
/** Materials a team could buy as finished parts today. Diamond and lab composites are one click away. */
const DEFAULT_SOLID = ['cu', 'al6061', 'aln', 'sic', 'graphite']

export default function Optimize() {
  const mats = useMats(), s = useStore(), { config } = s, { result } = useSolve(config, mats)
  const canVary = config.layers.filter((l, i) => i > 0 || !mats[l.materialId].roles.includes('die'))
  const [free, setFree] = useState<Set<string>>(new Set(canVary.map(l => l.id)))
  const [w, setW] = useState(PRESETS[0][2])
  const [allow, setAllow] = useState<Set<string>>(new Set(Object.values(mats).filter(m => m.roles.includes('tim') || DEFAULT_SOLID.includes(m.id) || m.origin === 'forge').map(m => m.id)))
  const [con, setCon] = useState({ t: true, temp: config.targetTempC, k: true, thick: 8, m: true, mass: 250, c: false, cost: 5, ins: false })
  const [budget, setBudget] = useState(3000)
  const [run, setRun] = useState<{ done: number; total: number; best: number | null } | null>(null)
  const [pts, setPts] = useState<{ tempC: number; massKg: number; feasible: boolean }[]>([])
  const [err, setErr] = useState(''), [pick, setPick] = useState<string | null>(null)
  const acc = useRef<typeof pts>([])

  const slots: Slot[] = useMemo(() => canVary.filter(l => free.has(l.id)).map(l => {
    const tim = mats[l.materialId].roles.includes('tim'), last = l.id === config.layers[config.layers.length - 1].id
    // the wetted plate must be a leak-tight bulk solid at full size, so diamond, porous graphite and composites are kept to spreader duty
    const list = Object.values(mats).filter(m => allow.has(m.id) && (tim ? m.roles.includes('tim') : m.roles.includes('solid') && !(m.roles.includes('tim') && m.origin === 'library')) && !(last && !tim && (m.category === 'Carbon' || m.category === 'Composite')))
    const grid = tim ? [50e-6, 75e-6, 100e-6, 508e-6] : last ? [2e-3, 3e-3, 4e-3, 5e-3, 6e-3] : [0.5e-3, 0.75e-3, 1e-3, 1.5e-3, 2e-3, 3e-3]
    return { layerId: l.id, materials: list.map(m => m.id), thicknesses: grid }
  }), [config.layers, free, allow, mats]) // eslint-disable-line react-hooks/exhaustive-deps
  const opt: OptimizationConfig = { weights: w, slots, budget, seed: 42, constraints: { maxTempC: con.t ? con.temp : null, maxThickness: con.k ? con.thick / 1e3 : null, maxMassKg: con.m ? con.mass / 1e3 : null, maxCost: con.c ? con.cost : null, requireInsulation: con.ins } }
  const size = slots.length ? searchSize(opt, mats) : 0
  const start = async () => {
    setErr(''); setPts([]); acc.current = []; setPick(null); s.setOpt(null); setRun({ done: 0, total: Math.min(size, budget), best: null })
    try {
      const base: SimulationConfig = { ...structuredClone(config), model: '3d' }
      let last = 0
      const res = await optimizerPool.run({ kind: 'optimize', config: base, mats, options: opt }, p => { acc.current.push(...p.points); const t = performance.now(); if (t - last > 90) { last = t; setPts([...acc.current]) } setRun({ done: p.done, total: p.total, best: p.bestC }) })
      s.setOpt({ result: res, base, at: new Date().toISOString() }); setPick(res.ranked[0]?.key ?? null)
    } catch (e) { if ((e as Error).message !== 'Cancelled') setErr((e as Error).message) }
    setRun(null)
  }
  const R = s.opt?.result, B = s.opt?.base
  const sel = R?.ranked.find(c => c.key === pick) ?? R?.pareto.find(c => c.key === pick) ?? null
  const cfgOf = (c: Candidate): SimulationConfig => ({ ...structuredClone(B!), id: crypto.randomUUID(), name: `${B!.name}, optimized`, layers: structuredClone(c.layers) })
  const points = R ? [
    ...R.all.map(p => ({ x: p.massKg * 1e3, y: p.tempC, kind: (p.feasible ? 'feasible' : 'infeasible') as 'feasible' | 'infeasible', label: p.feasible ? 'Feasible candidate' : 'Too hot for the limit' })),
    ...R.pareto.map(c => ({ x: c.massKg * 1e3, y: c.tempC, kind: 'pareto' as const, label: 'Pareto design', key: c.key })),
    { x: R.baseline.massKg * 1e3, y: R.baseline.tempC, kind: 'baseline' as const, label: 'Baseline' }, ...(sel ? [{ x: sel.massKg * 1e3, y: sel.tempC, kind: 'best' as const, label: 'Selected design', key: sel.key }] : []),
  ] : pts.map(p => ({ x: p.massKg * 1e3, y: p.tempC, kind: (p.feasible ? 'feasible' : 'infeasible') as 'feasible' | 'infeasible', label: '' }))
  const tog = (set: Set<string>, id: string, f: (s: Set<string>) => void) => { const n = new Set(set); if (n.has(id)) n.delete(id); else n.add(id); f(n) }
  const solids = Object.values(mats).filter(m => m.roles.includes('solid') || m.roles.includes('tim')).filter(m => m.id !== 'si' && m.id !== 'pgs100')
  return <div className="page wide"><header className="lede"><h1>AI Optimization</h1><p>A numerical search that solves the 3D heat equation for every candidate it considers. It uses no language model, and the same inputs always give the same answer.</p></header>
    <div className="cols opt">
      <div className="stack">
        <Panel title="Goal"><div className="chips">{PRESETS.map(([k, l, v]) => <button key={k} className="toggle" aria-pressed={JSON.stringify(v) === JSON.stringify(w)} onClick={() => setW(v)}>{l}</button>)}</div>
          {(['temperature', 'mass', 'thickness', 'cost'] as Objective[]).map(o => <Num key={o} label={{ temperature: 'Low temperature', mass: 'Low weight', thickness: 'Thin assembly', cost: 'Low metal cost' }[o]} value={w[o]} min={0} max={5} slider={[0, 5]} step={0.5} onChange={v => setW({ ...w, [o]: v })} />)}</Panel>
        <Panel title="Limits">{([['t', 'temp', 'Peak temperature', '°C', 20, 300], ['k', 'thick', 'Assembly thickness', 'mm', 1, 60], ['m', 'mass', 'Assembly mass', 'g', 1, 20000], ['c', 'cost', 'Raw metal cost', '$', 0.01, 10000]] as const).map(([k, v, l, u, lo, hi]) => <div key={k} className={'limit' + (con[k] ? '' : ' off')}><input type="checkbox" aria-label={`Limit ${l.toLowerCase()}`} checked={con[k]} onChange={e => setCon({ ...con, [k]: e.target.checked })} /><Num label={l} unit={u} value={con[v]} min={lo} max={hi} onChange={x => setCon({ ...con, [v]: x })} /></div>)}
          <label className="check"><input type="checkbox" checked={con.ins} onChange={e => setCon({ ...con, ins: e.target.checked })} />Require an electrically insulating layer</label>{(con.c || w.cost > 0) && <p className="mute small">Only copper, aluminum and indium have a traceable price, so solids without one are excluded.</p>}</Panel>
      </div>
      <div className="stack">
        <Panel title={R ? 'Design space' : run ? 'Searching' : 'Design space'} right={<div className="row">{run ? <button className="btn" onClick={() => { optimizerPool.cancel(); setRun(null) }}>Stop</button> : <button className="btn pri" data-testid="run-opt" disabled={!size || !(Object.values(w).reduce((a, b) => a + b, 0) > 0)} onClick={start}>{R ? 'Run again' : 'Run optimizer'}</button>}</div>}>
          <p className="mute">{size ? `${int(size)} possible designs around "${config.name}"${result ? `, which peaks at ${f1(result.maxTempC)} °C` : ''}. ${size > budget ? `A seeded evolutionary search will test up to ${int(budget)}.` : 'Every one will be checked.'}` : 'Choose at least one layer to vary, with at least one allowed material.'}</p>
          {run && <div className="prog" role="progressbar" aria-valuemin={0} aria-valuemax={run.total} aria-valuenow={run.done}><span style={{ width: `${(run.done / run.total) * 100}%` }} /><em className="num">{int(run.done)} of {int(run.total)} tested{run.best !== null ? `, best so far ${f1(run.best)} °C` : ''}</em></div>}
          {err && <p className="warn-text" role="alert">{err}</p>}
          <ScatterPlot points={points} xLabel="Assembly mass (g)" yLabel="Peak temperature (°C)" height={350} target={con.t ? con.temp : null} line={R?.pareto.map(p => ({ x: p.massKg * 1e3, y: p.tempC }))} onPick={setPick} />
          <div className="legend"><span><i style={{ background: '#4C92FF' }} />Feasible</span><span><i style={{ background: '#5B6B82' }} />Too hot</span><span><i style={{ background: '#28D9E8' }} />Pareto front</span><span><i style={{ background: '#F2F6FC' }} />Baseline</span><span><i style={{ background: '#FF9A46' }} />Selected</span></div>
          {R && <p className="mute small" data-testid="opt-diag">{R.diagnostics.method}: {int(R.diagnostics.evaluated)} designs tested in {f1(R.diagnostics.ms / 1000)} s, {int(R.diagnostics.feasible)} feasible, {int(R.diagnostics.rejectedEarly)} rejected on limits before solving. Seed {R.diagnostics.seed}. {R.diagnostics.note}</p>}</Panel>
        {R && <Panel title="Best designs"><div className="table-wrap"><table className="grid-t"><thead><tr><th>Rank</th><th>Stack</th><th>Peak</th><th>Resistance</th><th>Mass</th><th>Thickness</th><th>Cost</th></tr></thead><tbody>
          <tr className="base"><td>Base</td><td>{B!.layers.slice(1).map(l => `${mats[l.materialId]?.name ?? '?'} ${thick(l.thickness)}`).join(', ')}{R.baseline.violations.length > 0 && <small className="warn-text">{R.baseline.violations.join('. ')}</small>}</td><td className="num">{f1(R.baseline.tempC)} °C</td><td className="num">{f(R.baseline.resistance, 4)}</td><td className="num">{grams(R.baseline.massKg)}</td><td className="num">{f(R.baseline.thickness * 1e3)} mm</td><td className="num">{R.baseline.cost !== null ? usd(R.baseline.cost) : '–'}</td></tr>
          {R.ranked.map((c, i) => <tr key={c.key} className={pick === c.key ? 'on' : ''} onClick={() => setPick(c.key)}><td><button className="link" onClick={() => setPick(c.key)} aria-label={`Select design ${i + 1}`}>{i + 1}{c.pareto && <small>Pareto</small>}</button></td><td>{c.layers.slice(1).map(l => `${mats[l.materialId]?.name ?? '?'} ${thick(l.thickness)}`).join(', ')}</td><td className="num">{f1(c.tempC)} °C</td><td className="num">{f(c.resistance, 4)}</td><td className="num">{grams(c.massKg)}</td><td className="num">{f(c.thickness * 1e3)} mm</td><td className="num">{c.cost !== null ? usd(c.cost) : '–'}</td></tr>)}</tbody></table></div></Panel>}
      </div>
      <div className="stack">
        {R && (sel ? <Panel title={sel.key === R.ranked[0]?.key ? 'Recommended design' : 'Selected design'}><Strata config={{ ...B!, layers: sel.layers }} mats={mats} width={236} height={92} />
          <div className="delta"><div><span>Peak</span><strong className="num">{f1(sel.tempC)} °C</strong><em className="num">{signed(sel.tempC - R.baseline.tempC)} K</em></div><div><span>Mass</span><strong className="num">{grams(sel.massKg)}</strong><em className="num">{signed((sel.massKg / R.baseline.massKg - 1) * 100, 0)}%</em></div><div><span>Resistance</span><strong className="num">{f(sel.resistance, 4)}</strong><em className="num">{signed((sel.resistance / R.baseline.resistance - 1) * 100, 0)}%</em></div></div>
          {sel.key === R.ranked[0]?.key && <p data-testid="reason">{R.reason}</p>}{sel.layers.some(l => l.materialId === 'cudia_cr') && <p className="mute small">This design relies on a laboratory-grade composite. Check supply and measured conductivity first.</p>}
          <div className="col"><button className="btn pri wide" onClick={() => { s.load(cfgOf(sel)); go('studio') }}>Load into Studio</button><button className="btn wide" onClick={() => { s.setCompare([structuredClone(B!), cfgOf(sel)]); go('compare') }}>Compare with baseline</button></div></Panel>
          : <Panel title="No feasible design"><p>{R.reason}</p></Panel>)}
        <Panel title="What may change"><h4>Layers</h4>{canVary.map(l => <label key={l.id} className="check"><input type="checkbox" checked={free.has(l.id)} onChange={() => tog(free, l.id, setFree)} />{l.label}</label>)}
          <h4>Allowed materials</h4><p className="mute small">Carbon and composites are considered for spreaders only, not the wetted cold plate.</p><div className="checks">{solids.map(m => <label key={m.id} className="check"><input type="checkbox" checked={allow.has(m.id)} onChange={() => tog(allow, m.id, setAllow)} /><i className="sw" style={{ background: m.color }} />{m.name}</label>)}</div>
          <Num label="Evaluation budget" value={budget} min={50} max={20000} step={500} onChange={v => setBudget(Math.round(v))} /></Panel>
      </div>
    </div></div>
}
