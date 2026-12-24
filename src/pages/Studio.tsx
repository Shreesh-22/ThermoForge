import { lazy, Suspense, useMemo, useRef, useState } from 'react'
import { go, useMats, useStore } from '../state/store'
import { useAnalysis, useSolve } from '../state/useSolve'
import type { Layer, SimulationConfig } from '../engine/types'
import { sweepPower } from '../engine/simulate'
import { LIMITS } from '../engine/validate'
import { EXAMPLES } from '../data/examples'
import type { ViewApi, ViewState } from '../components/Viewport3D'
import { BarList, Histogram, LineChart } from '../components/charts'
import { download, HeatLegend, I, Icon, MaterialSelect, Num, Seg, Toggle } from '../components/ui'
import { f, f1, grams, sig, thick, usd } from '../lib/format'
import { explainResult } from '../lib/explain'
import { serialize } from '../lib/project'
import { resultCsv } from '../lib/export'

const Viewport3D = lazy(() => import('../components/Viewport3D'))
const KIND = { layer: '#4C92FF', contact: '#8D9DB3', convection: '#28D9E8' }

function LayerRow({ l, i, n, cfg, open, onOpen, hidden, onHide }: { l: Layer; i: number; n: number; cfg: SimulationConfig; open: boolean; onOpen: () => void; hidden: boolean; onHide: () => void }) {
  const mats = useMats(), { patch, say, setConfig } = useStore()
  const m = mats[l.materialId]
  const set = (p: Partial<Layer>) => patch({ layers: cfg.layers.map(x => (x.id === l.id ? { ...x, ...p } : x)) })
  const move = (d: number) => { const a = [...cfg.layers], [x] = a.splice(i, 1); a.splice(i + d, 0, x); patch({ layers: a }) }
  const isTim = m.roles.includes('tim') && !m.roles.includes('solid')
  const um = m.maxThickness <= 5e-4, k = um ? 1e6 : 1e3
  return <li className={'layer' + (open ? ' open' : '')} data-layer={l.id}>
    <div className="layer-head">
      <button className="layer-name" onClick={onOpen} aria-expanded={open}><i style={{ background: m.color }} /><span><b>{l.label}</b><small>{m.name}</small></span><em className="num">{thick(l.thickness)}</em></button>
      <button className="icon" aria-label={hidden ? `Show ${l.label}` : `Hide ${l.label}`} onClick={onHide}><Icon size={15} d={hidden ? I.off : I.eye} /></button>
    </div>
    {open && <div className="layer-body">
      <MaterialSelect mats={mats} label={`${l.label} material`} value={l.materialId} role={i === 0 ? undefined : isTim ? 'tim' : undefined} onChange={id => { const q = mats[id]; const prevTim = i > 0 && mats[cfg.layers[i - 1].materialId].roles.includes('tim'); set({ materialId: id, thickness: Math.min(q.maxThickness, Math.max(q.minThickness, l.thickness)), contact: q.roles.includes('tim') ? q.contactDefault : prevTim || i === 0 ? 0 : Math.max(q.contactDefault, 2e-6) }) }} />
      <Num label="Thickness" unit={um ? 'µm' : 'mm'} value={l.thickness * k} min={LIMITS.thickness[0] * k} max={LIMITS.thickness[1] * k} slider={[m.minThickness * k, m.maxThickness * k]} log onChange={v => set({ thickness: v / k })} />
      <div className="two"><Num label="Width" unit="mm" value={l.width * 1e3} min={0.5} max={300} onChange={v => set({ width: v / 1e3 })} /><Num label="Length" unit="mm" value={l.length * 1e3} min={0.5} max={300} onChange={v => set({ length: v / 1e3 })} /></div>
      {i > 0 && <Num label="Contact resistance, chip side" unit="mm²K/W" value={l.contact * 1e6} min={0} max={10000} step={0.5} onChange={v => set({ contact: v / 1e6 })} help={m.contactBasis} />}
      <dl className="props"><dt>Conductivity</dt><dd className="num">{m.kxy === m.kz ? `${sig(m.kz)}` : `${sig(m.kz)} through, ${sig(m.kxy)} in plane`} W/m·K</dd><dt>Density</dt><dd className="num">{sig(m.density, 4)} kg/m³</dd><dt>Specific heat</dt><dd className="num">{m.cp ? `${m.cp} J/kg·K` : 'Unavailable'}</dd><dt>Raw material price</dt><dd className="num">{m.costPerKg !== null ? `$${sig(m.costPerKg)}/kg` : 'Unavailable'}</dd><dt>Limit</dt><dd className="num">{m.maxTempC !== null ? `${m.maxTempC} °C` : 'Not listed'}</dd></dl>
      <div className="row"><button className="btn sm" disabled={i === n - 1} onClick={() => move(1)}><Icon size={14} d={I.up} />Toward coolant</button><button className="btn sm" disabled={i === 0} onClick={() => move(-1)}><Icon size={14} d={I.down} />Toward chip</button><button className="btn sm danger" disabled={n === 1} onClick={() => { const before = cfg; patch({ layers: cfg.layers.filter(x => x.id !== l.id) }); say(`Removed ${l.label}`, () => setConfig(before)) }}><Icon size={14} d={I.trash} />Remove</button></div>
    </div>}
  </li>
}
type Tab = 'depth' | 'resistance' | 'power' | 'thickness' | 'film' | 'uncertainty'
export default function Studio() {
  const mats = useMats(), s = useStore(), { config, patch } = s
  const { result, status, issues } = useSolve(config, mats)
  const [sel, setSel] = useState<string | null>(null)
  const [openId, setOpen] = useState<string | null>(config.layers[1]?.id ?? null)
  const [view, setView] = useState<ViewState>({ mode: 'temperature', exploded: false, section: true, arrows: true, labels: true, contours: true, hidden: new Set() })
  const [tab, setTab] = useState<Tab>('depth')
  const [panels, setPanels] = useState({ left: true, right: true, bottom: true })
  const api = useRef<ViewApi | null>(null), box = useRef<HTMLDivElement>(null)
  const sweepId = config.layers.some(l => l.id === (sel ?? openId)) ? (sel ?? openId)! : config.layers[config.layers.length - 1].id
  const { unc, sweeps } = useAnalysis(config, mats, sweepId, issues.length === 0)
  const v = (p: Partial<ViewState>) => setView({ ...view, ...p })
  // the drawn configuration must be the one that was solved
  const solved = useRef<{ c: SimulationConfig; r: typeof result }>({ c: config, r: null })
  const same = result && result.boundaries.length === config.layers.length && result.boundaries.every((b, i) => b.layerId === config.layers[i].id)
  if (result && same && solved.current.r !== result) solved.current = { c: config, r: result }
  const drawn = solved.current
  const range = useMemo<[number, number]>(() => { const r = drawn.r; if (!r) return [0, 1]; const lo = Math.floor(Math.min(r.minTempC, r.maxTempC - 1)), hi = Math.ceil(r.maxTempC); return [lo, Math.max(lo + 2, hi)] }, [drawn.r])
  const select = (id: string | null) => { setSel(id); if (id) setOpen(id) }
  const add = () => { const top = config.layers[config.layers.length - 1]; const id = 'l' + Math.random().toString(36).slice(2, 8); patch({ layers: [...config.layers, { id, label: `Layer ${config.layers.length + 1}`, materialId: 'cu', thickness: 1e-3, width: top.width, length: top.length, contact: mats[top.materialId].roles.includes('tim') ? 0 : 2e-6 }] }); setOpen(id) }
  const ex = result ? explainResult(config, result, mats) : null
  const lbl = config.layers.find(l => l.id === sweepId)?.label ?? ''
  const uq = sweeps?.thickness.x.length && sweeps.thickness.x[sweeps.thickness.x.length - 1] < 6e-4 ? 1e6 : 1e3
  const chart = result && <>
    {tab === 'depth' && <LineChart title="Temperature along the centreline" xLabel="Depth from chip face (mm)" yLabel="Temperature (°C)" series={[{ name: 'Centreline', x: result.profile.map(p => p.z * 1e3), y: result.profile.map(p => p.T) }]} bands={(() => { let z = 0; return config.layers.map(l => { const b = { x0: z * 1e3, x1: (z += l.thickness) * 1e3, label: l.label, color: mats[l.materialId].color }; return b }) })()} fmtY={x => x.toFixed(1)} height={200} />}
    {tab === 'resistance' && <BarList unit="mK/W" rows={result.breakdown.map(b => ({ label: b.label, value: b.resistance * 1e3, color: KIND[b.kind], sub: `${f1(b.deltaT)} K` }))} />}
    {tab === 'power' && (() => { const p = sweepPower(config, result); return <LineChart title="Peak temperature against power" xLabel="Heat dissipation (W)" yLabel="Peak (°C)" series={[{ name: 'Peak', x: p.x, y: p.T }]} hLine={{ y: config.targetTempC, label: `Target ${config.targetTempC} °C` }} mark={{ x: config.power, label: `${f1(result.maxTempC)} °C` }} fmtY={x => x.toFixed(0)} height={200} /> })()}
    {tab === 'thickness' && <LineChart title="Peak temperature against thickness" xLabel={`${lbl} thickness (${uq === 1e6 ? 'µm' : 'mm'})`} yLabel="Peak (°C)" series={[{ name: 'Peak', x: (sweeps?.thickness.x ?? []).map(x => x * uq), y: sweeps?.thickness.T ?? [] }]} mark={{ x: config.layers.find(l => l.id === sweepId)!.thickness * uq, label: 'Now' }} fmtY={x => x.toFixed(1)} height={200} />}
    {tab === 'film' && <LineChart xLog title="Peak temperature against heat transfer coefficient" xLabel="Heat transfer coefficient (W/m²K), log scale" yLabel="Peak (°C)" series={[{ name: 'Peak', x: sweeps?.h.x ?? [], y: sweeps?.h.T ?? [] }]} hLine={{ y: config.targetTempC, label: `Target ${config.targetTempC} °C` }} mark={{ x: config.h, label: 'Now' }} fmtX={x => (x >= 1000 ? `${sig(x / 1000)}k` : sig(x))} fmtY={x => x.toFixed(0)} height={200} />}
    {tab === 'uncertainty' && (unc ? <Histogram values={unc.temps} xLabel={`Peak temperature (°C), ${unc.samples} seeded samples`} marks={[{ x: unc.p5, label: `5% ${f1(unc.p5)}` }, { x: unc.p95, label: `95% ${f1(unc.p95)}` }]} height={200} /> : <div className="chart-empty" style={{ height: 200 }}>Sampling…</div>)}
  </>
  return <div className={`studio${panels.left ? '' : ' no-left'}${panels.right ? '' : ' no-right'}`}>
    <header className="bar">
      <input className="title" aria-label="Project name" value={config.name} maxLength={80} onChange={e => patch({ name: e.target.value })} />
      <select aria-label="Load an example" value="" onChange={e => { const x = EXAMPLES.find(q => q.id === e.target.value); if (x) { s.load(x.config); setSel(null); setOpen(x.config.layers[1].id); setView({ ...view, hidden: new Set() }) } }}><option value="">Load example…</option>{EXAMPLES.map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select>
      <Seg label="Solver" value={config.model} onChange={model => patch({ model })} options={[['3d', '3D conduction'], ['1d', '1D series']]} />
      <span className={'status ' + status} role="status" data-testid="status">{status === 'invalid' ? 'Check inputs' : status === 'failed' ? 'Not solved' : status === 'solving' ? 'Solving' : status === 'refining' ? 'Refining grid' : config.model === '1d' ? 'Solved, closed form' : `Converged, ${result?.convergence.iterations} iterations`}</span>
      <span className="grow" />
      <button className="btn" onClick={() => { s.restore(); s.say('Restored the loaded configuration') }}>Restore</button>
      <details className="menu"><summary className="btn">Export</summary><div>
        <button onClick={() => download(`${config.name}.json`, serialize(config, s.custom), 'application/json')}>Project (JSON)</button>
        <button disabled={!result} onClick={() => result && download(`${config.name}.csv`, resultCsv(config, result, mats), 'text/csv')}>Results (CSV)</button>
        <button disabled={!result} onClick={async () => { if (!result) return; const { buildReport } = await import('../lib/report'); download(`${config.name} report.pdf`, buildReport({ config, result, mats, unc, opt: s.opt })) }}>Technical report (PDF)</button>
        <button onClick={() => { const u = api.current?.png(); if (u) { const b = atob(u.split(',')[1]); download(`${config.name} view.png`, new Blob([Uint8Array.from(b, c => c.charCodeAt(0))], { type: 'image/png' })) } }}>3D view (PNG)</button></div></details>
      <button className="btn" onClick={() => { s.setCompare([...s.compare.filter(c => c.id !== config.id), structuredClone(config)].slice(-4)); go('compare') }}>Compare</button>
      <button className="btn pri" onClick={() => s.save(result?.maxTempC ?? null, result?.massKg ?? null)}>Save</button>
    </header>
    {panels.left && <aside className="left" aria-label="Configuration">
      <h2>Heat source</h2>
      <Num label="Heat dissipation" unit="W" value={config.power} min={0} max={5000} slider={[0, 1500]} step={10} onChange={power => patch({ power })} />
      <div className="two"><Num label="Source width" unit="mm" value={config.sourceWidth * 1e3} min={0.5} max={200} onChange={v => patch({ sourceWidth: v / 1e3 })} /><Num label="Source length" unit="mm" value={config.sourceLength * 1e3} min={0.5} max={200} onChange={v => patch({ sourceLength: v / 1e3 })} /></div>
      <Num label="Power in central hotspot" unit="%" value={config.hotspotShare * 100} min={0} max={90} slider={[0, 60]} step={5} onChange={v => patch({ hotspotShare: v / 100 })} help={`Concentrates this share of the power in the middle ${config.hotspotSize * 100}% of each side.`} />
      <h2>Cooling</h2>
      <Num label="Coolant temperature" unit="°C" value={config.coolantTempC} min={-50} max={150} slider={[5, 60]} step={1} onChange={coolantTempC => patch({ coolantTempC })} />
      <Num label="Heat transfer coefficient" unit="W/m²K" value={config.h} min={5} max={1e6} slider={[100, 100000]} log onChange={h => patch({ h })} help="Effective value referred to the flat base area of the top layer. Fins and channels are folded into it." />
      <Num label="Target peak temperature" unit="°C" value={config.targetTempC} min={0} max={400} slider={[40, 120]} step={1} onChange={targetTempC => patch({ targetTempC })} />
      <div className="h2row"><h2>Material stack</h2><button className="btn sm" onClick={add} disabled={config.layers.length >= 12}><Icon size={14} d={I.plus} />Add layer</button></div>
      <p className="edge cool">Coolant, {config.coolantTempC} °C</p>
      <ol className="layers">{config.layers.map((l, i) => ({ l, i })).reverse().map(({ l, i }) => <LayerRow key={l.id} l={l} i={i} n={config.layers.length} cfg={config} open={openId === l.id} onOpen={() => { setOpen(openId === l.id ? null : l.id); setSel(openId === l.id ? null : l.id) }} hidden={view.hidden.has(l.id)} onHide={() => { const h = new Set(view.hidden); if (h.has(l.id)) h.delete(l.id); else h.add(l.id); v({ hidden: h }) }} />)}</ol>
      <p className="edge hot">Heat source, {config.power} W</p>
    </aside>}
    <section className="center">
      <div className="viewport" ref={box}>
        {drawn.r ? <Suspense fallback={<div className="loading">Loading the 3D view…</div>}><Viewport3D config={drawn.c} result={drawn.r} mats={mats} view={view} range={range} selected={sel} onSelect={select} apiRef={api} /></Suspense> : <div className="loading">Solving…</div>}
        <div className="vp-top"><Seg label="Color by" value={view.mode} onChange={mode => v({ mode })} options={[['temperature', 'Temperature'], ['material', 'Material']]} />
          <div className="toggles"><Toggle on={view.section} onChange={section => v({ section })}>Section</Toggle><Toggle on={view.exploded} onChange={exploded => v({ exploded })}>Explode</Toggle><Toggle on={view.arrows} onChange={arrows => v({ arrows })}>Heat flow</Toggle><Toggle on={view.contours} onChange={contours => v({ contours })}>Isotherms</Toggle><Toggle on={view.labels} onChange={labels => v({ labels })}>Labels</Toggle></div></div>
        <div className="vp-side"><button className="icon" aria-label="Reset camera" title="Reset camera" onClick={() => api.current?.reset()}><Icon d={I.reset} /></button><button className="icon" aria-label="Fullscreen" title="Fullscreen" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen?.().catch(() => s.say('Fullscreen is blocked here')))}><Icon d={I.full} /></button><button className="icon" aria-label="Toggle configuration panel" title="Configuration panel" aria-pressed={panels.left} onClick={() => setPanels({ ...panels, left: !panels.left })}><Icon d="M4 5h16v14H4zM10 5v14" /></button><button className="icon" aria-label="Toggle results panel" title="Results panel" aria-pressed={panels.right} onClick={() => setPanels({ ...panels, right: !panels.right })}><Icon d="M4 5h16v14H4zM14 5v14" /></button></div>
        {view.mode === 'temperature' && drawn.r && <HeatLegend vertical range={range} target={config.targetTempC} />}
        <p className="vp-note">{drawn.r?.model === '1d' ? '1D series model: uniform across each layer, no spreading.' : `Computed 3D conduction field${drawn.r ? `, ${drawn.r.convergence.cells.toLocaleString('en-US')} cells on a quarter domain` : ''}. Coolant is a boundary condition, not simulated flow.`} Layer thickness is exaggerated.</p>
        {issues.length > 0 && <div className="vp-issues" role="alert"><b>{status === 'failed' ? 'No result to show' : 'Fix these inputs to solve'}</b><ul>{issues.slice(0, 4).map(i => <li key={i}>{i}</li>)}</ul></div>}
      </div>
      <div className={'dock' + (panels.bottom ? '' : ' shut')}>
        <div className="tabs" role="tablist">{([['depth', 'Temperature by depth'], ['resistance', 'Resistance by layer'], ['power', 'Power'], ['thickness', 'Thickness'], ['film', 'Coolant film'], ['uncertainty', 'Uncertainty']] as [Tab, string][]).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k && panels.bottom} onClick={() => { setTab(k); setPanels({ ...panels, bottom: true }) }}>{l}</button>)}<button className="icon" aria-label={panels.bottom ? 'Hide charts' : 'Show charts'} onClick={() => setPanels({ ...panels, bottom: !panels.bottom })}><Icon d={panels.bottom ? I.more : 'M6 15l6-6 6 6'} /></button></div>
        {panels.bottom && <div className="dock-body">{chart}</div>}
      </div>
    </section>
    {panels.right && <aside className="right" aria-label="Results">{result && issues.length === 0 ? <>
      <div className={'peak ' + (result.meetsTarget ? 'ok' : 'over')}><span>Peak temperature</span><strong className="num" data-testid="peak">{f1(result.maxTempC)}<em>°C</em></strong><p>{result.meetsTarget ? `Meets the ${config.targetTempC} °C target, ${f1(config.targetTempC - result.maxTempC)} K to spare` : `Over the ${config.targetTempC} °C target by ${f1(result.maxTempC - config.targetTempC)} K`}</p>
        <p className="mute likely">{unc ? `Likely ${f1(unc.p5)} to ${f1(unc.p95)} °C once property uncertainty is included` : 'Working out the likely range…'}</p></div>
      <dl className="kv">
        <dt>Thermal resistance</dt><dd className="num">{f(result.totalResistance, 4)} K/W</dd><dt>Heat flux at source</dt><dd className="num">{f1(result.heatFlux / 1e4)} W/cm²</dd><dt>Drop across assembly</dt><dd className="num">{f1(result.assemblyDeltaT)} K</dd>
        <dt>Mean source temperature</dt><dd className="num">{f1(result.meanSourceTempC)} °C</dd>{result.bounds && <><dt title="Closed-form limits for the mean source temperature: perfect spreading and no spreading">Analytical bracket</dt><dd className="num">{f1(result.bounds.lowerC)} to {f1(result.bounds.upperC)} °C</dd></>}
        <dt>Assembly mass</dt><dd className="num">{grams(result.massKg)}</dd><dt>Thickness</dt><dd className="num">{f(result.thickness * 1e3, 2)} mm</dd><dt>Raw material cost</dt><dd className="num">{result.cost !== null ? usd(result.cost) : 'Unavailable'}</dd></dl>
      {result.costCoverage.priced < result.costCoverage.total && result.cost !== null && <p className="mute small">Cost covers {result.costCoverage.priced} of {result.costCoverage.total} layers. The rest have no traceable price.</p>}
      <h2>Layer boundaries</h2>
      <table className="mini"><thead><tr><th>Layer</th><th>Chip side</th><th>Coolant side</th></tr></thead><tbody>{[...result.boundaries].reverse().map(b => <tr key={b.layerId} className={sel === b.layerId ? 'on' : ''} onClick={() => select(b.layerId)}><td>{b.label}</td><td className="num">{f1(b.chipSideC)}</td><td className="num">{f1(b.coolantSideC)}</td></tr>)}</tbody></table>
      <h2>What the numbers say</h2><p>{ex!.summary}</p><p>{ex!.next}</p>
      {result.warnings.length > 0 && <ul className="warns">{result.warnings.map((w, i) => <li key={i} className={w.level}>{w.text}</li>)}</ul>}
      <button className="btn wide" onClick={() => go('optimize')}>Optimize this design</button>
    </> : <p className="mute">Results appear once the inputs are valid.</p>}</aside>}
  </div>
}
