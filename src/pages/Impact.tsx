import { useEffect, useMemo, useState } from 'react'
import { useMats, useStore } from '../state/store'
import { impact, type CoolingModel } from '../engine/impact'
import { lbPerMWhToKgPerKWh } from '../engine/units'
import type { SimulationResult } from '../engine/types'
import { background } from '../workers/client'
import { BarList, LineChart, Panel } from '../components/charts'
import { Num, Seg, Src } from '../components/ui'
import { big, f1, grams, sig, usd } from '../lib/format'

export default function Impact() {
  const mats = useMats(), s = useStore()
  const [p, setP] = useState({ processors: 10000, watts: 700, hours: 8760, price: 0.1, overhead: 0.3, carbon: +lbPerMWhToKgPerKWh(770.884).toFixed(3), unc: 0.5 })
  const [kind, setKind] = useState<CoolingModel['kind']>('none'), [alt, setAlt] = useState(0.25), [pk, setPk] = useState(1), [used, setUsed] = useState(0.5)
  const pair = s.compare.slice(0, 2)
  const [r, setR] = useState<SimulationResult[] | null>(null)
  useEffect(() => { let on = true; background.run({ kind: 'many', configs: pair.map((c, i) => (i ? { ...c, power: pair[0].power, coolantTempC: pair[0].coolantTempC, h: pair[0].h, sourceWidth: pair[0].sourceWidth, sourceLength: pair[0].sourceLength, hotspotShare: pair[0].hotspotShare, hotspotSize: pair[0].hotspotSize } : c)), mats, resolution: 'fine', uncertainty: false }).then(o => on && setR(o.results), () => {}); return () => { on = false } }, [s.compare, mats]) // eslint-disable-line react-hooks/exhaustive-deps
  const head = r && r.length > 1 ? r[0].maxTempC - r[1].maxTempC : 0
  const model: CoolingModel = kind === 'none' ? { kind } : kind === 'overhead' ? { kind, alternative: alt } : { kind, headroomK: head, usedShare: used, percentPerK: pk }
  const inp = { processors: p.processors, wattsEach: p.watts, hours: p.hours, pricePerKWh: p.price, overhead: p.overhead, carbonKgPerKWh: p.carbon, uncertainty: p.unc, model }
  const o = impact(inp)
  const sens = useMemo(() => { if (kind === 'none') return null; const x = Array.from({ length: 13 }, (_, i) => (i / 12) * (kind === 'overhead' ? p.overhead : 3)); return { x, y: x.map(v => impact({ ...inp, model: kind === 'overhead' ? { kind, alternative: v } : { kind: 'setpoint', headroomK: head, usedShare: used, percentPerK: v } }).savedKWh / 1e3) } }, [kind, p, head, used]) // eslint-disable-line react-hooks/exhaustive-deps
  const carbon = pair.map((c, i) => ({ name: c.name, parts: c.layers.map(l => ({ l, m: mats[l.materialId], kg: mats[l.materialId].density * l.width * l.length * l.thickness })), i }))
  return <div className="page wide"><header className="lede"><h1>Impact Analysis</h1><p>Scenario arithmetic for a whole facility. A cooler chip does not save electricity by itself, so nothing is claimed until you choose how cooling energy responds.</p></header>
    <div className="cols impact"><div className="stack">
      <Panel title="Facility"><Num label="Processors" value={p.processors} min={1} max={1e7} step={1000} digits={7} onChange={v => setP({ ...p, processors: Math.round(v) })} /><Num label="Average load each" unit="W" value={p.watts} min={0} max={5000} onChange={v => setP({ ...p, watts: v })} /><Num label="Operating hours" unit="h/yr" value={p.hours} min={0} max={8784} onChange={v => setP({ ...p, hours: v })} /><Num label="Electricity price" unit="$/kWh" value={p.price} min={0} max={5} onChange={v => setP({ ...p, price: v })} /><Num label="Cooling overhead" unit="kWh/kWh" value={p.overhead} min={0} max={3} onChange={v => setP({ ...p, overhead: v })} help="Cooling energy per unit of IT energy" /><Num label="Grid carbon intensity" unit="kg/kWh" value={p.carbon} min={0} max={2} onChange={v => setP({ ...p, carbon: v })} />
        <p className="mute small">Price and overhead are assumptions to replace with your own. Carbon default: <Src id="egrid" />. For context, <Src id="doe" /> lists whole-facility PUE of 1.6 as standard and 1.1 as better; cooling is one part of that overhead.</p></Panel></div>
      <div className="stack">
        <Panel title="How does cooling energy respond?"><Seg label="Cooling energy model" value={kind} onChange={setKind} options={[['none', 'Not modeled'], ['overhead', 'Known overheads'], ['setpoint', 'Warmer coolant']]} />
          {kind === 'overhead' && <Num label="Overhead with the new design" unit="kWh/kWh" value={alt} min={0} max={3} slider={[0, 0.6]} onChange={setAlt} />}
          {kind === 'setpoint' && <><p>Comparing <b>{pair[0]?.name}</b> with <b>{pair[1]?.name ?? 'nothing yet'}</b> from the Comparison Lab. The second runs <b className="num">{f1(Math.abs(head))} K {head >= 0 ? 'cooler' : 'hotter'}</b> at the same conditions, which {head > 0 ? 'could be spent on warmer coolant' : 'leaves no headroom to spend'}.</p>
            <div className="two"><Num label="Headroom used" unit="%" value={used * 100} min={0} max={100} slider={[0, 100]} onChange={v => setUsed(v / 100)} /><Num label="Cooling energy cut per kelvin" unit="%" value={pk} min={0} max={10} slider={[0, 4]} onChange={setPk} /></div><p className="mute small">The guide supports the direction of this effect (warmer water improves chiller efficiency) but gives no universal percentage. Yours depends on climate and plant.</p></>}
          <p className="statement">{o.statement}</p></Panel>
        <div className="impact-out"><div><span>IT energy</span><strong className="num" data-testid="it-energy">{big(o.itKWh)}</strong><em>kWh a year</em></div><div><span>Cooling energy</span><strong className="num">{big(o.coolingBaseKWh)}</strong><em>kWh a year</em></div><div><span>Electricity bill</span><strong className="num">{usd(o.costBase)}</strong><em>a year, IT and cooling</em></div></div>
        {kind !== 'none' && <Panel title="Scenario result"><div className="impact-out"><div><span>Cooling energy change</span><strong className="num">{o.savedKWh >= 0 ? '−' : '+'}{big(Math.abs(o.savedKWh))}</strong><em>kWh a year, {big(o.savedLow)} to {big(o.savedHigh)} at ±{p.unc * 100}%</em></div><div><span>Cost change</span><strong className="num">{o.savedCost >= 0 ? '−' : '+'}{usd(Math.abs(o.savedCost))}</strong><em>a year</em></div><div><span>Emissions change</span><strong className="num">{o.carbonSavedKg! >= 0 ? '−' : '+'}{big(Math.abs(o.carbonSavedKg!) / 1000)}</strong><em>t CO₂e a year</em></div></div>
          {sens && <LineChart title="Sensitivity of the saving" xLabel={kind === 'overhead' ? 'Overhead with the new design (kWh/kWh)' : 'Cooling energy cut per kelvin (%)'} yLabel="Saving (MWh/yr)" series={[{ name: 'Saving', x: sens.x, y: sens.y }]} mark={{ x: kind === 'overhead' ? alt : pk, label: 'Now' }} height={220} />}<p className="mute small">A scenario under your assumptions, not a measured or guaranteed result.</p></Panel>}
      </div>
      <div className="stack"><Panel title="Embodied carbon of the metals" note="Shown only for copper and aluminum, the two materials with a published cradle-to-gate figure here.">
        {carbon.map(c => { const known = c.parts.filter(x => x.m.carbonPerKg !== null), total = known.reduce((a, x) => a + x.kg * x.m.carbonPerKg!, 0); return <div key={c.i} className="carbon"><b>{c.name}</b>{known.length ? <><BarList unit="kg CO2e" rows={known.map(x => ({ label: `${x.l.label}, ${grams(x.kg)}`, value: x.kg * x.m.carbonPerKg!, color: '#4C92FF' }))} /><p className="num">{sig(total)} kg CO₂e per assembly, covering {known.length} of {c.parts.length} layers</p></> : <p className="mute">No layer has a published figure.</p>}</div> })}
        <p className="mute small">Primary metal, before machining. Sources: <Src id="ica" />; <Src id="iai" />. Recycled aluminum is far lower. Diamond, ceramics and interface materials are left out because no credible figure was found.</p></Panel></div>
    </div></div>
}
