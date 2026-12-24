/** Opening and closing shots. The 3D stack is the product's own viewport showing fields solved by the product's engine. */
import { createRoot } from 'react-dom/client'
import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import '../src/styles.css'
import Viewport3D from '../src/components/Viewport3D'
import { EXAMPLES } from '../src/data/examples'
import { LIBRARY, toMap } from '../src/data/materials'
import { simulate } from '../src/engine/simulate'
import type { SimulationConfig } from '../src/engine/types'
import optimized from './optimized.json'
const mats = toMap(LIBRARY)
export interface FilmState { shot: 'open' | 'close'; power: number; exploded: boolean; az: number; el: number; dist: number; ty: number; title: number; hud: number; url: string }
declare global { interface Window { __film: (s: Partial<FilmState>) => void } }
function Rig({ s }: { s: FilmState }) {
  const st = useRef(s); st.current = s
  useFrame(({ camera, controls }) => { const { az, el, dist, ty } = st.current, off = -3.6 * st.current.title, t = [off * Math.cos(az), ty, -1 - off * Math.sin(az)]; camera.position.set(t[0] + dist * Math.cos(el) * Math.sin(az), t[1] + dist * Math.sin(el), t[2] + dist * Math.cos(el) * Math.cos(az)); const c = controls as unknown as { target: { set: (...a: number[]) => void }; update: () => void } | null; c?.target.set(t[0], t[1], t[2]); camera.lookAt(t[0], t[1], t[2]) })
  return null
}
function Film() {
  const [s, set] = useState<FilmState>({ shot: 'open', power: 700, exploded: true, az: 0.5, el: 0.5, dist: 22, ty: 3, title: 0, hud: 1, url: '' })
  window.__film = p => set(o => ({ ...o, ...p }))
  const base = s.shot === 'open' ? EXAMPLES[0].config : ({ ...EXAMPLES[0].config, layers: optimized.layers } as SimulationConfig)
  const cfg = useMemo(() => ({ ...base, power: s.power }), [base, s.power])
  const r = useMemo(() => simulate(cfg, mats, { resolution: 'medium' }), [cfg])
  return <div style={{ position: 'fixed', inset: 0, background: 'radial-gradient(ellipse at 50% 60%, #16243a 0, #0b121d 55%, #060A11 100%)' }}>
    <Viewport3D config={cfg} result={r} mats={mats} view={{ mode: 'temperature', exploded: s.exploded, section: true, arrows: s.power > 20, labels: false, contours: true, hidden: new Set() }} range={[40, 93]} selected={null} onSelect={() => {}}><Rig s={s} /></Viewport3D>
    <div style={{ position: 'absolute', left: 56, bottom: 40, opacity: s.hud }}><div className="num" style={{ fontSize: 60, letterSpacing: '-.05em', lineHeight: 1 }}>{r.maxTempC.toFixed(1)} °C</div><div style={{ fontSize: 19, color: 'var(--soft)', marginTop: 8 }}>Peak at <span className="num">{Math.round(s.power)} W</span>, solved by ThermoForge</div><div style={{ fontSize: 14, color: 'var(--mute)', marginTop: 2 }}>Published AI accelerator power and die area, hypothetical cooling stack</div></div>
    <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(90deg, rgba(6,10,17,${0.94 * s.title}) 0, rgba(6,10,17,${0.72 * s.title}) 45%, rgba(6,10,17,0) 78%)` }} />
    <div style={{ position: 'absolute', left: 90, top: '50%', translate: `${(1 - s.title) * -24}px -50%`, opacity: s.title, maxWidth: 700 }}><div style={{ display: 'flex', alignItems: 'center', gap: 22 }}><img src="/logo.svg" width={84} height={84} alt="" /><span style={{ fontSize: 76, fontWeight: 600, letterSpacing: '-.04em' }}>ThermoForge</span></div>
      {s.shot === 'close' && <><p style={{ fontSize: 28, lineHeight: 1.3, marginTop: 24, color: 'var(--ink)' }}>Engineer the materials that cool the future of AI.</p><p style={{ fontSize: 17, marginTop: 20, color: 'var(--mute)' }}>Early-stage computational prototype. Not experimentally validated.</p>{s.url && <p style={{ fontSize: 19, marginTop: 10 }}>{s.url}</p>}</>}</div>
  </div>
}
createRoot(document.getElementById('root')!).render(<Film />)
