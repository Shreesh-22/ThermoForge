import { useMemo, useState } from 'react'
import { go, useMats, useStore } from '../state/store'
import type { Material } from '../engine/types'
import { I, Icon, Modal, Num, Src } from '../components/ui'
import { sig, thick } from '../lib/format'

type Key = 'name' | 'kz' | 'kxy' | 'density' | 'cost' | 'ratio'
const val = (m: Material, k: Key) => (k === 'name' ? m.name : k === 'cost' ? m.costPerKg ?? Infinity : k === 'ratio' ? m.kz / m.density : m[k])
const ELEC = { conductor: 'Conductor', semiconductor: 'Semiconductor', insulator: 'Insulator' }
const ROLE = { die: 'Die', tim: 'Interface', solid: 'Spreader or plate' }

function Detail({ m, onClose }: { m: Material; onClose: () => void }) {
  const s = useStore()
  const use = () => { const top = s.config.layers.length - 1; const i = m.roles.includes('solid') ? top : 1; s.patch({ layers: s.config.layers.map((l, k) => (k === i ? { ...l, materialId: m.id, thickness: Math.min(m.maxThickness, Math.max(m.minThickness, l.thickness)), contact: m.roles.includes('tim') ? m.contactDefault : l.contact } : l)) }); s.say(`${m.name} now used for the ${s.config.layers[i].label.toLowerCase()}`); go('studio') }
  return <Modal title={m.name} onClose={onClose}>
    <p>{m.applications}</p>
    <dl className="kv"><dt>Class</dt><dd>{m.category}</dd><dt>Suitable as</dt><dd>{m.roles.map(r => ROLE[r]).join(', ')}</dd><dt>Conductivity, through plane</dt><dd className="num">{sig(m.kz)} W/m·K</dd><dt>Conductivity, in plane</dt><dd className="num">{sig(m.kxy)} W/m·K</dd><dt>Range used for uncertainty</dt><dd className="num">{sig(m.kz * m.kRange[0])} to {sig(m.kz * m.kRange[1])} W/m·K</dd><dt>Density</dt><dd className="num">{sig(m.density, 4)} kg/m³</dd><dt>Specific heat</dt><dd className="num">{m.cp ? `${m.cp} J/kg·K` : 'Unavailable'}</dd><dt>Temperature limit</dt><dd className="num">{m.maxTempC !== null ? `${m.maxTempC} °C` : 'Not listed in source'}</dd>{m.maxTempNote && <><dt /><dd className="mute">{m.maxTempNote}</dd></>}<dt>Electrical</dt><dd>{ELEC[m.electrical]}</dd><dt>Raw material price</dt><dd className="num">{m.costPerKg !== null ? `$${sig(m.costPerKg)} per kg` : 'Unavailable'}</dd><dt>Embodied carbon</dt><dd className="num">{m.carbonPerKg !== null ? `${m.carbonPerKg} kg CO₂e per kg` : 'Unavailable'}</dd><dt>Practical thickness</dt><dd className="num">{thick(m.minThickness)} to {thick(m.maxThickness)}</dd></dl>
    <h3>Joint resistance</h3><p>{m.contactBasis || 'User-defined.'}</p>
    <h3>Assumptions</h3><ul>{m.assumptions.map(a => <li key={a}>{a}</li>)}</ul>
    <h3>Sources</h3>{m.sources.length ? <ul className="srcs">{m.sources.map((x, i) => <li key={i}><b>{x.property}</b><Src id={x.ref} /></li>)}</ul> : <p className="mute">No published source. These are your own values.</p>}
    <div className="row"><button className="btn pri" onClick={use}>Use in active stack</button>{m.origin !== 'library' && <button className="btn danger" onClick={() => { if (s.config.layers.some(l => l.materialId === m.id) || s.projects.some(p => p.config.layers.some(l => l.materialId === m.id)) || s.compare.some(c => c.layers.some(l => l.materialId === m.id))) { s.say('This material is used by a design. Swap it out there first.'); return } s.removeMaterial(m.id); s.say(`Deleted ${m.name}`, () => s.addMaterial(m)); onClose() }}>Delete</button>}</div>
  </Modal>
}
function Custom({ onClose }: { onClose: () => void }) {
  const s = useStore()
  const [n, setN] = useState(''), [k, setK] = useState(200), [kx, setKx] = useState(200), [d, setD] = useState(3000), [tim, setTim] = useState(false), [ins, setIns] = useState(false), [basis, setBasis] = useState('')
  return <Modal title="Add a material" onClose={onClose}><p>Custom values are labeled as your own assumptions everywhere they appear.</p>
    <label className="field">Name<input value={n} maxLength={60} onChange={e => setN(e.target.value)} placeholder="Sintered copper foam" /></label>
    <Num label="Conductivity, through plane" unit="W/m·K" value={k} min={0.01} max={5000} onChange={setK} /><Num label="Conductivity, in plane" unit="W/m·K" value={kx} min={0.01} max={5000} onChange={setKx} /><Num label="Density" unit="kg/m³" value={d} min={1} max={25000} onChange={setD} />
    <label className="check"><input type="checkbox" checked={tim} onChange={e => setTim(e.target.checked)} />Interface material (thin bond layer)</label><label className="check"><input type="checkbox" checked={ins} onChange={e => setIns(e.target.checked)} />Electrical insulator</label>
    <label className="field">Where do these values come from?<input value={basis} maxLength={200} onChange={e => setBasis(e.target.value)} placeholder="Supplier quote, lab measurement, estimate" /></label>
    <button className="btn pri" disabled={!n.trim()} onClick={() => { s.addMaterial({ id: 'c-' + crypto.randomUUID().slice(0, 8), name: n.trim(), category: tim ? 'Interface' : 'Composite', roles: tim ? ['tim'] : ['solid'], kz: k, kxy: kx, kRange: [0.8, 1.2], density: d, cp: null, maxTempC: null, electrical: ins ? 'insulator' : 'conductor', costPerKg: null, carbonPerKg: null, contactDefault: tim ? 1e-6 : 0, contactBasis: 'Assumption', minThickness: tim ? 2e-5 : 1e-4, maxThickness: tim ? 5e-4 : 2e-2, applications: 'User-defined material.', sources: [], assumptions: [basis.trim() ? `User-defined. Basis: ${basis.trim()}` : 'User-defined, with no stated basis.', 'Uncertainty range of ±20% assumed.'], origin: 'custom', color: '#8fa3bf', finish: tim ? 'paste' : 'matte' }); s.say(`Added ${n.trim()}`); onClose() }}>Add material</button></Modal>
}
export default function Materials() {
  const mats = useMats(), all = Object.values(mats)
  const [q, setQ] = useState(''), [cat, setCat] = useState('All'), [role, setRole] = useState('any'), [minK, setMinK] = useState(0), [ins, setIns] = useState(false), [sort, setSort] = useState<{ k: Key; d: 1 | -1 }>({ k: 'kz', d: -1 })
  const [det, setDet] = useState<Material | null>(null), [add, setAdd] = useState(false), [pick, setPick] = useState<string[]>([]), [cmp, setCmp] = useState(false)
  const rows = useMemo(() => all.filter(m => (cat === 'All' || m.category === cat) && (role === 'any' || m.roles.includes(role as never)) && m.kz >= minK && (!ins || m.electrical === 'insulator') && (m.name + m.category + m.applications).toLowerCase().includes(q.toLowerCase().trim())).sort((a, b) => { const x = val(a, sort.k), y = val(b, sort.k); return (x < y ? -1 : x > y ? 1 : 0) * sort.d }), [all, q, cat, role, minK, ins, sort])
  const H = ({ k, children }: { k: Key; children: string }) => <th aria-sort={sort.k === k ? (sort.d === 1 ? 'ascending' : 'descending') : 'none'}><button onClick={() => setSort({ k, d: sort.k === k ? (-sort.d as 1 | -1) : k === 'name' ? 1 : -1 })}>{children}{sort.k === k ? (sort.d === 1 ? ' ▲' : ' ▼') : ''}</button></th>
  const kmax = Math.max(...all.map(m => m.kxy))
  const picked = pick.map(id => mats[id]).filter(Boolean)
  return <div className="page wide">
    <header className="lede"><h1>Materials Library</h1><p>{all.length} materials. Every library value links to the document it came from, and gaps are left as gaps.</p></header>
    <div className="filters"><input type="search" aria-label="Search materials" placeholder="Search materials" value={q} onChange={e => setQ(e.target.value)} /><select aria-label="Category" value={cat} onChange={e => setCat(e.target.value)}>{['All', ...new Set(all.map(m => m.category))].map(c => <option key={c} value={c}>{c === 'All' ? 'All classes' : c}</option>)}</select>
      <select aria-label="Use" value={role} onChange={e => setRole(e.target.value)}><option value="any">Any use</option><option value="tim">Interface</option><option value="solid">Spreader or plate</option><option value="die">Die</option></select>
      <select aria-label="Minimum conductivity" value={minK} onChange={e => setMinK(+e.target.value)}><option value={0}>Any conductivity</option><option value={50}>50 W/m·K or more</option><option value={150}>150 W/m·K or more</option><option value={350}>350 W/m·K or more</option></select>
      <label className="check"><input type="checkbox" checked={ins} onChange={e => setIns(e.target.checked)} />Electrical insulators only</label><span className="grow" />
      <button className="btn" disabled={pick.length < 2} onClick={() => setCmp(true)}>Compare {pick.length > 0 ? pick.length : ''} side by side</button><button className="btn pri" onClick={() => setAdd(true)}><Icon size={15} d={I.plus} />Add material</button></div>
    <div className="table-wrap"><table className="grid-t"><thead><tr><th><span className="vh">Select</span></th><H k="name">Material</H><H k="kz">Through plane</H><H k="kxy">In plane</H><th>Conductivity, log scale</th><H k="density">Density</H><th>Electrical</th><H k="cost">Price</H><th>Sources</th></tr></thead><tbody>
      {rows.map(m => <tr key={m.id} onClick={() => setDet(m)}><td onClick={e => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${m.name}`} checked={pick.includes(m.id)} disabled={!pick.includes(m.id) && pick.length >= 4} onChange={() => setPick(pick.includes(m.id) ? pick.filter(x => x !== m.id) : [...pick, m.id])} /></td>
        <td><button className="link" onClick={e => { e.stopPropagation(); setDet(m) }}><i className="sw" style={{ background: m.color }} />{m.name}</button><small>{m.category}{m.origin !== 'library' && ', yours'}</small></td><td className="num">{sig(m.kz)}</td><td className="num">{sig(m.kxy)}</td>
        <td><span className="kbar" title={`${m.kz} through plane, ${m.kxy} in plane, W/m·K`}><span style={{ width: `${(Math.log10(m.kxy) / Math.log10(kmax)) * 100}%`, opacity: 0.35 }} /><span style={{ width: `${Math.max(2, (Math.log10(m.kz) / Math.log10(kmax)) * 100)}%` }} /></span></td><td className="num">{sig(m.density, 4)}</td><td>{ELEC[m.electrical]}</td><td className="num">{m.costPerKg !== null ? `$${sig(m.costPerKg)}` : <span className="mute">Unavailable</span>}</td><td className="num">{m.sources.length || <span className="mute">Yours</span>}</td></tr>)}
    </tbody></table>{!rows.length && <div className="empty"><p>No material matches these filters.</p><button className="btn" onClick={() => { setQ(''); setCat('All'); setRole('any'); setMinK(0); setIns(false) }}>Clear filters</button></div>}</div>
    <p className="mute small">Conductivity in W/m·K, density in kg/m³, price in USD per kg of raw material. Interface materials, bulk solids and composites play different roles, so use the filter to compare like with like.</p>
    {det && <Detail m={det} onClose={() => setDet(null)} />}{add && <Custom onClose={() => setAdd(false)} />}
    {cmp && <Modal wide title="Side by side" onClose={() => setCmp(false)}><div className="table-wrap"><table className="grid-t"><thead><tr><th />{picked.map(m => <th key={m.id}>{m.name}</th>)}</tr></thead><tbody>
      {([['Class', m => m.category], ['Through plane, W/m·K', m => sig(m.kz)], ['In plane, W/m·K', m => sig(m.kxy)], ['Density, kg/m³', m => sig(m.density, 4)], ['Conductivity per density', m => sig((m.kz / m.density) * 1000)], ['Specific heat, J/kg·K', m => m.cp ?? 'Unavailable'], ['Temperature limit, °C', m => m.maxTempC ?? 'Not listed'], ['Electrical', m => ELEC[m.electrical]], ['Price, $/kg', m => (m.costPerKg !== null ? sig(m.costPerKg) : 'Unavailable')], ['Embodied carbon, kg CO₂e/kg', m => m.carbonPerKg ?? 'Unavailable'], ['Use', m => m.applications]] as [string, (m: Material) => string | number][]).map(([l, g]) => <tr key={l}><th scope="row">{l}</th>{picked.map(m => <td key={m.id} className={typeof g(m) === 'number' || /^\d/.test(String(g(m))) ? 'num' : ''}>{g(m)}</td>)}</tr>)}</tbody></table></div></Modal>}
  </div>
}
