import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { useStore, type Page } from './state/store'
import { Icon, I } from './components/ui'

const P = {
  overview: lazy(() => import('./pages/Overview')), studio: lazy(() => import('./pages/Studio')), materials: lazy(() => import('./pages/Materials')), forge: lazy(() => import('./pages/Forge')),
  optimize: lazy(() => import('./pages/Optimize')), compare: lazy(() => import('./pages/Compare')), impact: lazy(() => import('./pages/Impact')), projects: lazy(() => import('./pages/Projects')), science: lazy(() => import('./pages/Science')),
}
const NAV: [Page, string, string][] = [
  ['overview', 'Overview', 'M4 11l8-7 8 7v9h-5v-6H9v6H4z'], ['studio', 'Simulation Studio', 'M12 3l9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5'], ['materials', 'Materials Library', 'M5 4h5v16H5zM10 4h5v16h-5zM16 5l4 1-3 14-3-1'],
  ['forge', 'Material Forge', 'M4 20l7-7M14 4l6 6-4 4-6-6zM9 9l-3 1-2 3 3 1'], ['optimize', 'AI Optimization', 'M4 19h16M5 15l4-5 4 3 6-8M19 5v4M19 5h-4'], ['compare', 'Comparison Lab', 'M4 5h7v14H4zM13 5h7v14h-7z'],
  ['impact', 'Impact Analysis', 'M13 3L5 14h6l-1 7 8-11h-6z'], ['projects', 'Projects & Reports', 'M4 6h6l2 2h8v11H4z'], ['science', 'Scientific Method', 'M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3M7.5 15h9'],
]
const read = (): Page => { const h = location.hash.replace(/^#\/?/, ''); return (h in P ? h : 'overview') as Page }

class Boundary extends Component<{ children: ReactNode; k: string }, { e: Error | null }> {
  state = { e: null as Error | null }
  static getDerivedStateFromError(e: Error) { return { e } }
  componentDidUpdate(p: { k: string }) { if (p.k !== this.props.k && this.state.e) this.setState({ e: null }) }
  render() { return this.state.e ? <div className="empty"><h2>This page stopped working</h2><p>{this.state.e.message}</p><button className="btn" onClick={() => this.setState({ e: null })}>Try again</button></div> : this.props.children }
}
export default function App() {
  const [page, setPage] = useState<Page>(read)
  const { navOpen, setNav, toast, hush } = useStore()
  const [mob, setMob] = useState(false)
  useEffect(() => { const f = () => { setPage(read()); setMob(false); document.querySelector('main')?.scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  useEffect(() => { if (!toast) return; const t = setTimeout(hush, toast.undo ? 7000 : 3200); return () => clearTimeout(t) }, [toast, hush])
  const C = P[page], name = NAV.find(n => n[0] === page)![1]
  useEffect(() => { document.title = `${name} | ThermoForge` }, [name])
  return <div className={'app' + (navOpen ? '' : ' slim') + (mob ? ' mob' : '')}>
    <a className="skip" href="#main" onClick={e => { e.preventDefault(); document.querySelector<HTMLElement>('main')?.focus() }}>Skip to content</a>
    <nav aria-label="Main">
      <a className="brand" href="#/overview"><img src="./logo.svg" alt="" width={30} height={30} /><span>ThermoForge</span></a>
      {NAV.map(([k, l, d]) => <a key={k} href={'#/' + k} aria-current={k === page ? 'page' : undefined} title={navOpen ? undefined : l}><Icon d={d} /><span>{l}</span></a>)}
      <button className="collapse" onClick={() => setNav(!navOpen)} aria-label={navOpen ? 'Collapse navigation' : 'Expand navigation'}><Icon d={I.panel} /><span>Collapse</span></button>
    </nav>
    <div className="mobbar"><button className="icon" aria-label="Open navigation" onClick={() => setMob(!mob)}><Icon d={I.menu} /></button><b>{name}</b></div>
    <main id="main" tabIndex={-1}><Boundary k={page}><Suspense fallback={<div className="loading">Loading…</div>}><C /></Suspense></Boundary></main>
    {toast && <div className="toast" role="status">{toast.text}{toast.undo && <button onClick={() => { toast.undo!(); hush() }}>Undo</button>}</div>}
  </div>
}
