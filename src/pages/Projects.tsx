import { useRef, useState } from 'react'
import { go, useMats, useStore, type Saved } from '../state/store'
import { parseProject, serialize } from '../lib/project'
import { resultCsv } from '../lib/export'
import { live } from '../workers/client'
import { download, Strata } from '../components/ui'
import { f1, grams } from '../lib/format'

export default function Projects() {
  const s = useStore(), mats = useMats(), file = useRef<HTMLInputElement>(null)
  const [err, setErr] = useState(''), [busy, setBusy] = useState<string | null>(null)
  const up = (id: string, p: Partial<Saved>) => s.updateProjects(s.projects.map(x => (x.id === id ? { ...x, ...p } : x)))
  const imp = async (f: File) => { setErr(''); try { const r = parseProject(await f.text(), mats); r.customMaterials.forEach(s.addMaterial); s.updateProjects([{ id: r.config.id, config: r.config, savedAt: new Date().toISOString(), peakC: null, massKg: null }, ...useStore.getState().projects]); s.say(`Imported "${r.config.name}"`) } catch (e) { setErr((e as Error).message) } }
  const solve = async (p: Saved, kind: 'csv' | 'pdf') => { setBusy(p.id + kind); setErr(''); try { const r = await live.run({ kind: 'simulate', config: p.config, mats, resolution: 'fine' }); if (kind === 'csv') download(`${p.config.name}.csv`, resultCsv(p.config, r, mats), 'text/csv'); else { const unc = await live.run({ kind: 'uncertainty', config: p.config, mats }); const { buildReport } = await import('../lib/report'); download(`${p.config.name} report.pdf`, buildReport({ config: p.config, result: r, mats, unc, opt: s.opt })) } } catch (e) { setErr((e as Error).message) } setBusy(null) }
  return <div className="page"><header className="lede"><h1>Projects &amp; Reports</h1><p>Projects are stored in this browser only. Export one to keep a copy or share it.</p>
    <div className="row"><button className="btn pri" onClick={() => file.current?.click()}>Import project</button><input ref={file} type="file" accept=".json,application/json" hidden data-testid="import" onChange={e => { const f = e.target.files?.[0]; if (f) imp(f); e.target.value = '' }} /><button className="btn" onClick={() => go('studio')}>Go to Studio</button></div>{err && <p className="mismatch" role="alert">{err}</p>}</header>
    {s.projects.length ? <div className="ex-list">{s.projects.map(p => <article key={p.id} className="ex proj"><Strata config={p.config} mats={mats} width={132} height={62} />
      <div className="ex-main"><input className="title" aria-label="Project name" value={p.config.name} maxLength={80} onChange={e => up(p.id, { config: { ...p.config, name: e.target.value } })} /><p className="mute">Saved {new Date(p.savedAt).toLocaleString()}, {p.config.layers.length} layers, {p.config.power} W</p></div>
      <div className="ex-num">{p.peakC !== null && <strong className="num">{f1(p.peakC)} °C</strong>}{p.massKg !== null && <span className="num">{grams(p.massKg)}</span>}</div>
      <div className="acts"><button className="btn pri sm" onClick={() => { s.load(p.config); go('studio') }}>Open</button><button className="btn sm" disabled={!!busy} onClick={() => solve(p, 'pdf')}>{busy === p.id + 'pdf' ? 'Preparing…' : 'PDF report'}</button><button className="btn sm" disabled={!!busy} onClick={() => solve(p, 'csv')}>CSV</button><button className="btn sm" onClick={() => download(`${p.config.name}.json`, serialize(p.config, s.custom), 'application/json')}>JSON</button><button className="btn sm" onClick={() => { const id = crypto.randomUUID(); s.updateProjects([{ ...structuredClone(p), id, config: { ...structuredClone(p.config), id, name: `${p.config.name} copy` }, savedAt: new Date().toISOString() }, ...s.projects]) }}>Duplicate</button><button className="btn sm danger" onClick={() => { const before = s.projects; s.updateProjects(before.filter(x => x.id !== p.id)); s.say(`Deleted "${p.config.name}"`, () => s.updateProjects(before)) }}>Delete</button></div></article>)}</div>
      : <div className="empty"><h2>No projects yet</h2><p>Open an example, change something, and press Save.</p><button className="btn pri" onClick={() => go('overview')}>See the examples</button></div>}
  </div>
}
