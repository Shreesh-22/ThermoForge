import { useMemo, useState } from 'react'
import { CONSTITUENTS } from '../data/materials'
import { calibrateInterface, composite, type CompositeModel } from '../engine/composite'
import { go, useMats, useStore } from '../state/store'
import { LineChart, Panel } from '../components/charts'
import { Num, Src } from '../components/ui'
import { sig } from '../lib/format'

const MODELS: [CompositeModel, string, string][] = [
  ['hasselman', 'Hasselman–Johnson', 'Spheres in a matrix, with a real, imperfect bond between them.'], ['maxwell', 'Maxwell', 'Spheres in a matrix with perfect bonds. The usual optimistic estimate.'],
  ['laminate', 'Aligned laminate', 'Flat alternating sheets. Conducts well sideways and poorly through.'], ['parallel', 'Parallel bound', 'The most a mixture could reach, with filler running unbroken along the heat path.'], ['series', 'Series bound', 'The least a perfectly bonded mixture could reach. A poor bond can fall below it.'],
]
export default function Forge() {
  const s = useStore(), mats = useMats()
  const [mx, setMx] = useState('cu'), [fl, setFl] = useState('diamond'), [phi, setPhi] = useState(0.5), [model, setModel] = useState<CompositeModel>('hasselman'), [rad, setRad] = useState(50), [G, setG] = useState(5.5e7), [name, setName] = useState('')
  const [meas, setMeas] = useState(223), [measPhi, setMeasPhi] = useState(0.66)
  const m = CONSTITUENTS.find(c => c.id === mx)!, fi = CONSTITUENTS.find(c => c.id === fl)!
  const inp = (p: number) => ({ km: m.k, kf: fi.k, rhoM: m.density, rhoF: fi.density, cpM: m.cp, cpF: fi.cp, phi: p, radius: rad * 1e-6, hInt: G })
  const out = composite(inp(phi), model)
  const curves = useMemo(() => { const x = Array.from({ length: 41 }, (_, i) => i / 40); const g = (k: CompositeModel) => x.map(p => composite(inp(p), k).kz); return [{ name: 'Parallel bound', x: x.map(v => v * 100), y: g('parallel'), color: '#8D9DB3', dash: true }, { name: 'Maxwell, perfect bond', x: x.map(v => v * 100), y: g('maxwell'), color: '#E0812F' }, { name: 'With real interface', x: x.map(v => v * 100), y: g('hasselman'), color: '#4C92FF' }, { name: 'Series bound', x: x.map(v => v * 100), y: g('series'), color: '#5B6B82', dash: true }] }, [mx, fl, rad, G]) // eslint-disable-line react-hooks/exhaustive-deps
  const cal = calibrateInterface(m.k, fi.k, measPhi, rad * 1e-6, meas)
  const conducts = m.electrical === 'conductor' || (fi.electrical === 'conductor' && phi > 0.16)
  const best = m.use === 'matrix'
  const auto = `${m.name}–${fi.name.toLowerCase().replace(/ particles|, hot-pressed grain/, '')}, ${Math.round(phi * 100)}%`
  const save = (toStudio: boolean) => {
    const id = 'f-' + crypto.randomUUID().slice(0, 8), nm = name.trim() || auto
    s.addMaterial({ id, name: nm, category: 'Composite', roles: best ? ['tim', 'solid'] : ['solid'], kz: out.kz, kxy: out.kxy, kRange: [0.6, 1.1], density: out.density, cp: out.cp ? Math.round(out.cp) : null, maxTempC: null, electrical: conducts ? 'conductor' : 'insulator', costPerKg: null, carbonPerKg: null, contactDefault: best ? 5e-6 : 0, contactBasis: 'Assumption', minThickness: best ? 5e-5 : 5e-4, maxThickness: 5e-3, applications: 'Predicted composite from the Material Forge.', sources: [], origin: 'forge', color: best ? '#c9c3ae' : '#b08a62', finish: best ? 'ceramic' : 'metal',
      assumptions: [`Predicted with the ${MODELS.find(x => x[0] === model)![1]} model from ${m.name} (${m.k} W/m·K) and ${fi.name} (${fi.k} W/m·K) at ${Math.round(phi * 100)} vol%.`, ...(model === 'hasselman' ? [`Interface conductance ${sig(G / 1e6)} MW/m²·K, particle radius ${rad} µm.`] : []), 'Not validated by experiment. Uncertainty range of −40% to +10% assumed.'] })
    s.say(`Saved ${nm} to your materials`)
    if (toStudio) { const i = best ? 1 : Math.max(0, s.config.layers.findIndex(l => l.id === 'lid') >= 0 ? s.config.layers.findIndex(l => l.id === 'lid') : s.config.layers.length - 1); s.patch({ layers: s.config.layers.map((l, k) => (k === i ? { ...l, materialId: id, thickness: best ? Math.max(5e-5, l.thickness) : Math.min(5e-3, Math.max(5e-4, l.thickness)) } : l)) }); go('studio') }
  }
  return <div className="page wide"><header className="lede"><h1>Material Forge</h1><p>Mix a matrix and a filler, and see what the physics allows. The bond between them usually decides whether the result beats plain metal.</p></header>
    <div className="cols forge">
      <div className="stack">
        <Panel title="Recipe"><label className="field">Matrix<select value={mx} onChange={e => { setMx(e.target.value); if (e.target.value === fl) setFl('diamond') }}>{CONSTITUENTS.filter(c => c.use !== 'filler').map(c => <option key={c.id} value={c.id}>{c.name}, {c.k} W/m·K</option>)}</select></label>
          <label className="field">Filler<select value={fl} onChange={e => setFl(e.target.value)}>{CONSTITUENTS.filter(c => c.use !== 'matrix' && c.id !== mx).map(c => <option key={c.id} value={c.id}>{c.name}, {c.k} W/m·K</option>)}</select></label>
          <Num label="Filler fraction" unit="vol%" value={phi * 100} min={0} max={95} slider={[0, 80]} step={1} onChange={v => setPhi(v / 100)} />
          <fieldset className="models"><legend>Conductivity model</legend>{MODELS.map(([k, l, d]) => <label key={k} className={model === k ? 'on' : ''}><input type="radio" name="model" checked={model === k} onChange={() => setModel(k)} /><b>{l}</b><small>{d}</small></label>)}</fieldset>
          {model === 'hasselman' && <><Num label="Particle radius" unit="µm" value={rad} min={0.05} max={1000} slider={[1, 300]} log onChange={setRad} /><Num label="Interface conductance" unit="MW/m²K" value={G / 1e6} min={0.01} max={1e6} slider={[1, 1000]} log onChange={v => setG(v * 1e6)} help="How easily heat crosses from matrix to particle." /></>}</Panel>
      </div>
      <div className="stack">
        <div className="forge-out"><div><span>Through plane</span><strong className="num" data-testid="forge-k">{sig(out.kz)}<em>W/m·K</em></strong></div><div><span>In plane</span><strong className="num">{sig(out.kxy)}<em>W/m·K</em></strong></div><div><span>Density</span><strong className="num">{sig(out.density, 4)}<em>kg/m³</em></strong></div><div><span>Against pure {m.name.toLowerCase()}</span><strong className="num">{out.kz >= m.k ? '+' : '−'}{sig(Math.abs(out.kz / m.k - 1) * 100)}<em>%</em></strong></div></div>
        <Panel title="Conductivity against filler fraction"><LineChart title="Effective conductivity against filler fraction" xLabel="Filler (vol%)" yLabel="Conductivity (W/m·K)" series={curves} mark={undefined} height={290} fmtY={v => sig(v)} /></Panel>
        <Panel title="Calibrate the bond from a measurement" note="Enter a measured conductivity to find the interface conductance that explains it. The defaults are Sandia’s test of a commercial copper–diamond part, which came out worse than plain copper.">
          <div className="two"><Num label="Measured conductivity" unit="W/m·K" value={meas} min={0.01} max={3000} onChange={setMeas} /><Num label="At filler fraction" unit="vol%" value={measPhi * 100} min={1} max={95} onChange={v => setMeasPhi(v / 100)} /></div>
          {cal ? <p>That needs an interface conductance of <b className="num">{sig(cal / 1e6)} MW/m²K</b> for {rad} µm radius particles. <button className="btn sm" onClick={() => { setG(+cal.toPrecision(3)); setPhi(measPhi); setModel('hasselman') }}>Use this value</button></p> : <p>No interface conductance can explain that value with these constituents.</p>}<p className="mute small">Measurement source: <Src id="sandia" /></p></Panel>
      </div>
      <div className="stack">
        <Panel title="Scientific summary"><dl className="kv"><dt>Matrix</dt><dd>{m.name}</dd><dt>Filler</dt><dd>{fi.name}</dd><dt>Model</dt><dd>{MODELS.find(x => x[0] === model)![1]}</dd><dt>Bounds, series to parallel</dt><dd className="num">{sig(out.bounds.series)} to {sig(out.bounds.parallel)}</dd><dt>Specific heat</dt><dd className="num">{out.cp ? `${sig(out.cp)} J/kg·K` : 'Unavailable'}</dd><dt>Electrical</dt><dd>{conducts ? 'Conductor' : 'Insulator'}</dd></dl>
          <h4>Limits of this estimate</h4><ul>{out.notes.map(n => <li key={n}>{n}</li>)}<li>Porosity, particle shape and contact between particles are left out.</li></ul>
          <h4>Making it</h4><ul>{fl === 'diamond' && mx === 'cu' && <li>Copper does not wet diamond. Carbide formers such as chromium are commonly added to improve the bond.</li>}{mx === 'epoxy' && <li>High filler loading raises viscosity quickly and traps voids.</li>}{mx === 'al' && fl === 'sic' && <li>Al–SiC is an established class of composite, usually made by infiltration.</li>}<li>Machining hard-particle composites is slow and wears tools.</li><li>Nothing here shows the material can be made. It needs a sample and a measurement.</li></ul>
          <p className="mute small">Constituents: {m.basis}. {fi.basis}. {[...new Set([...m.refs, ...fi.refs])].map((r, i) => <span key={r}>{i > 0 && ', '}<Src id={r} /></span>)}</p></Panel>
        <Panel title="Keep this candidate"><label className="field">Name<input value={name} maxLength={60} placeholder={auto} onChange={e => setName(e.target.value)} /></label><div className="row"><button className="btn pri" onClick={() => save(true)}>Save and test in Studio</button><button className="btn" onClick={() => save(false)}>Save only</button></div>
          {Object.values(mats).some(x => x.origin === 'forge') && <ul className="plain">{Object.values(mats).filter(x => x.origin === 'forge').map(x => <li key={x.id}>{x.name}<span className="num mute">{sig(x.kz)} W/m·K</span></li>)}</ul>}</Panel>
      </div>
    </div></div>
}
