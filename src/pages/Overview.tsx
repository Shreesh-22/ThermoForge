import { useEffect, useState } from 'react'
import { go, useMats, useStore } from '../state/store'
import { useSolve } from '../state/useSolve'
import { EXAMPLES } from '../data/examples'
import type { SimulationResult } from '../engine/types'
import { background } from '../workers/client'
import { HeatLegend, Src, Strata } from '../components/ui'
import { Section2D } from '../components/Section2D'
import { explainResult } from '../lib/explain'
import { f1, grams } from '../lib/format'

export default function Overview() {
  const mats = useMats(), s = useStore(), { config } = s, { result } = useSolve(config, mats)
  const [ex, setEx] = useState<SimulationResult[] | null>(null)
  useEffect(() => { let on = true; background.run({ kind: 'many', configs: EXAMPLES.map(e => e.config), mats, resolution: 'fine', uncertainty: false }).then(r => on && setEx(r.results), () => {}); return () => { on = false } }, [mats])
  const open = (i: number) => { s.load(EXAMPLES[i].config); go('studio') }
  const blank = () => { s.load({ ...structuredClone(EXAMPLES[1].config), id: crypto.randomUUID(), name: 'Untitled simulation' }); go('studio') }
  const range: [number, number] | null = result ? [Math.floor(result.minTempC), Math.ceil(result.maxTempC)] : null
  const why = result ? explainResult(config, result, mats) : null
  return <div className="page">
    <header className="lede"><h1>Engineer the materials that cool the future of AI.</h1><p>Build a cooling stack, solve its 3D temperature field, and let the optimizer search for a better one. Everything runs in your browser.</p>
      <div className="row"><button className="btn pri" onClick={blank}>New simulation</button><button className="btn" onClick={() => go('optimize')}>Find a better design</button><button className="btn" onClick={() => go('compare')}>Compare designs</button><button className="btn" onClick={() => go('science')}>How it works</button></div></header>
    <section className="active-config">
      <div className="ac-view">{result && range && result.boundaries.length === config.layers.length && <><Section2D config={config} result={result} range={range} span={Math.max(...config.layers.map(l => l.width)) * 1.04} height={210} /><HeatLegend range={range} target={config.targetTempC} /></>}</div>
      <div className="ac-side"><h2>{config.name}</h2><p className="mute">Your active configuration, on its centre plane. Hover to read temperatures.</p>
        {result && <p className="ac-peak"><strong className="num">{f1(result.maxTempC)} °C</strong> peak at {config.power} W, {result.meetsTarget ? 'within' : 'over'} the {config.targetTempC} °C target. {grams(result.massKg)}.</p>}
        {why && <><h3>Suggested next experiment</h3><p>{why.next}</p></>}<button className="btn pri" onClick={() => go('studio')}>Open in Studio</button></div>
    </section>
    <h2 className="sec">Example projects</h2>
    <p className="mute sec-note">All five share the same heat load and coolant, so their results can be compared directly.</p>
    <div className="ex-list">{EXAMPLES.map((e, i) => <article key={e.id} className="ex"><Strata config={e.config} mats={mats} width={132} height={62} />
      <div className="ex-main"><h3>{e.title}</h3><p>{e.summary}</p><details><summary>{e.basis}. See assumptions</summary><ul>{e.assumptions.map(a => <li key={a}>{a}</li>)}</ul><p>Sources: {e.refs.map((r, k) => <span key={r}>{k > 0 && ', '}<Src id={r} /></span>)}</p></details></div>
      <div className="ex-num">{ex ? <><strong className="num">{f1(ex[i].maxTempC)} °C</strong><span className="num">{grams(ex[i].massKg)}</span></> : <span className="mute">Solving…</span>}</div><button className="btn" onClick={() => open(i)}>Open</button></article>)}</div>
    <h2 className="sec">Recent projects</h2>
    {s.projects.length ? <div className="ex-list">{s.projects.slice(0, 4).map(p => <article key={p.id} className="ex"><Strata config={p.config} mats={mats} width={132} height={62} /><div className="ex-main"><h3>{p.config.name}</h3><p className="mute">Saved {new Date(p.savedAt).toLocaleString()}</p></div><div className="ex-num">{p.peakC !== null && <strong className="num">{f1(p.peakC)} °C</strong>}</div><button className="btn" onClick={() => { s.load(p.config); go('studio') }}>Open</button></article>)}</div>
      : <p className="mute">Nothing saved yet. Save a design in the Studio and it will appear here.</p>}
  </div>
}
