import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { MaterialMap, SimulationConfig, SimulationResult } from '../engine/types'
import { drawHeight, SCALE, sampleResult } from '../lib/field'
import { STOPS, niceStep } from '../lib/colormap'
import { f1, thick } from '../lib/format'

export interface ViewState { mode: 'temperature' | 'material'; exploded: boolean; section: boolean; arrows: boolean; labels: boolean; contours: boolean; hidden: Set<string> }
interface Props { config: SimulationConfig; result: SimulationResult; mats: MaterialMap; view: ViewState; range: [number, number]; selected: string | null; onSelect: (id: string | null) => void; apiRef?: RefObject<ViewApi | null>; children?: ReactNode }
interface Hover { x: number; y: number; label: string; material: string; t: number; px: number; py: number }
type Inner = Props & { onHover: (h: Hover | null) => void; overlay: RefObject<HTMLDivElement | null> }
export interface ViewApi { reset: () => void; png: () => string }

const vert = `attribute float temp; varying float vT; varying vec3 vN; void main(){ vT=temp; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`
const frag = `precision highp float; varying float vT; varying vec3 vN; uniform float lo,hi,stepC,contour,sel; uniform vec3 c[6]; uniform float s[6];
vec3 map(float t){ t=clamp(t,0.0,1.0); vec3 o=c[0]; for(int i=1;i<6;i++){ o=mix(o,c[i],clamp((t-s[i-1])/(s[i]-s[i-1]),0.0,1.0)); } return o; }
void main(){ vec3 col=map((vT-lo)/(hi-lo)); vec3 L=normalize(vec3(0.45,0.85,0.6)); float d=0.74+0.26*max(dot(normalize(vN),L),0.0);
 float g=vT/stepC; float w=fwidth(g); float line=1.0-smoothstep(0.0,1.4,abs(fract(g-0.5)-0.5)/max(w,1e-5)); if(w>0.45) line=0.0;
 col=mix(col*d,vec3(0.03,0.05,0.09),line*contour*0.5); col=mix(col,vec3(1.0),sel*0.10); gl_FragColor=vec4(col,1.0); }`
const lin = (h: string) => { const c = new THREE.Color(); c.setStyle(h, THREE.LinearSRGBColorSpace); return new THREE.Vector3(c.r, c.g, c.b) }

/** Node positions along a mirrored axis: every solver cell centre plus the outer edges. */
function axis(edges: Float64Array | null, half: number, sectionCut: boolean) {
  const c: number[] = []
  if (edges) for (let i = 0; i < edges.length - 1; i++) { const m = 0.5 * (edges[i] + edges[i + 1]); if (m < half) c.push(m) }
  const pos = [0, ...c, half]
  const neg = pos.slice(1).reverse().map(v => -v)
  return sectionCut ? [...neg, 0] : [...neg, ...pos]
}
function layerGeometry(r: SimulationResult, cfg: SimulationConfig, li: number, H: number, cut: boolean) {
  const l = cfg.layers[li], f = r.field
  const xs = axis(f?.xe ?? null, l.width / 2, false), ys = axis(f?.ye ?? null, l.length / 2, cut)
  const us = f ? [0, ...f.layers[li].zf, 1] : [0, 1]
  const P: number[] = [], N: number[] = [], T: number[] = [], I: number[] = []
  const eps = 1e-7
  const face = (A: number[], B: number[], put: (a: number, b: number) => [number, number, number], n: [number, number, number], flip: boolean) => {
    const o = P.length / 3
    for (const b of B) for (const a of A) {
      const [x, y, u] = put(a, b)
      P.push(x * SCALE, u * H, y * SCALE); N.push(...n)
      T.push(sampleResult(r, cfg, li, Math.min(Math.abs(x), l.width / 2 - eps), Math.min(Math.abs(y), l.length / 2 - eps), u))
    }
    const m = A.length
    for (let j = 0; j < B.length - 1; j++) for (let i = 0; i < m - 1; i++) { const a = o + i + m * j, b = a + 1, c = a + m, d = c + 1; if (flip) I.push(a, b, c, b, d, c); else I.push(a, c, b, b, c, d) }
  }
  const y0 = ys[0], y1 = ys[ys.length - 1], x1 = l.width / 2
  face(xs, ys, (a, b) => [a, b, 1], [0, 1, 0], false)
  face(xs, ys, (a, b) => [a, b, 0], [0, -1, 0], true)
  face(xs, us, (a, u) => [a, y1, u], [0, 0, 1], true)
  face(xs, us, (a, u) => [a, y0, u], [0, 0, -1], false)
  face(ys, us, (a, u) => [x1, a, u], [1, 0, 0], false)
  face(ys, us, (a, u) => [-x1, a, u], [-1, 0, 0], true)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('temp', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(I)
  return g
}
const FINISH = { metal: [0.92, 0.32], matte: [0.15, 0.8], ceramic: [0.02, 0.5], paste: [0.1, 0.7], crystal: [0.35, 0.12] } as const

function Layer({ li, y, H, ...p }: Inner & { li: number; y: number; H: number }) {
  const l = p.config.layers[li], m = p.mats[l.materialId]
  const ref = useRef<THREE.Group>(null)
  const { invalidate } = useThree()
  const geo = useMemo(() => layerGeometry(p.result, p.config, li, H, p.view.section), [p.result, li, H, p.view.section])
  useEffect(() => () => geo.dispose(), [geo])
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide, uniforms: { lo: { value: 0 }, hi: { value: 1 }, stepC: { value: 5 }, contour: { value: 1 }, sel: { value: 0 }, c: { value: STOPS.map(s => lin(s[1])) }, s: { value: STOPS.map(s => s[0]) } } }), [])
  const u = mat.uniforms, on = p.selected === l.id
  u.lo.value = p.range[0]; u.hi.value = p.range[1]; u.stepC.value = niceStep(p.range[1] - p.range[0], 14); u.contour.value = p.view.contours ? 1 : 0; u.sel.value = on ? 1 : 0
  useEffect(() => { invalidate() })
  useFrame((_, dt) => { const g = ref.current; if (!g) return; const d = y - g.position.y; if (Math.abs(d) > 0.002) { g.position.y += d * Math.min(1, dt * 7); invalidate() } else g.position.y = y })
  const init = useRef(y)
  const move = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation(); if (!ref.current) return
    const q = ref.current.worldToLocal(e.point.clone()), x = q.x / SCALE, yy = q.z / SCALE
    const box = (e.nativeEvent.target as HTMLElement).getBoundingClientRect()
    p.onHover({ x, y: yy, label: l.label, material: m.name, px: e.nativeEvent.clientX - box.left, py: e.nativeEvent.clientY - box.top, t: sampleResult(p.result, p.config, li, Math.min(Math.abs(x), l.width / 2 - 1e-7), Math.min(Math.abs(yy), l.length / 2 - 1e-7), Math.max(0, Math.min(1, q.y / H))) })
  }
  const outline = useMemo(() => { const d = p.view.section ? l.length / 2 : l.length; const b = new THREE.BoxGeometry(l.width * SCALE, H, d * SCALE); const e = new THREE.EdgesGeometry(b); e.translate(0, H / 2, p.view.section ? (-l.length / 4) * SCALE : 0); b.dispose(); return e }, [l.width, l.length, H, p.view.section])
  if (p.view.hidden.has(l.id)) return null
  const [metalness, roughness] = FINISH[m.finish]
  return <group ref={ref} position={[0, init.current, 0]}>
    <mesh geometry={geo} material={p.view.mode === 'temperature' ? mat : undefined} onPointerMove={move} onPointerOut={() => p.onHover(null)} onClick={e => { e.stopPropagation(); if (e.delta < 4) p.onSelect(on ? null : l.id) }}>
      {p.view.mode === 'material' && <meshStandardMaterial key="m" color={m.color} metalness={metalness} roughness={roughness} side={THREE.DoubleSide} emissive={on ? '#28D9E8' : '#000'} emissiveIntensity={on ? 0.18 : 0} />}
    </mesh>
    <lineSegments geometry={outline}><lineBasicMaterial color={on ? '#F2F6FC' : '#05080e'} transparent opacity={on ? 1 : 0.55} /></lineSegments>
  </group>
}

/** Arrow length follows the computed vertical heat flux at the coolant face. */
function Arrows({ config, result, y, section }: { config: SimulationConfig; result: SimulationResult; y: number; section: boolean }) {
  const top = config.layers[config.layers.length - 1], n = 9
  const li = config.layers.length - 1
  const items = useMemo(() => {
    const out: { x: number; z: number; q: number }[] = []
    for (let i = 0; i < n; i++) for (let j = 0; j < (section ? 5 : n); j++) {
      const x = ((i + 0.5) / n - 0.5) * top.width, z = ((j + 0.5) / n - 0.5) * top.length
      const T = sampleResult(result, config, li, x, z, 1); out.push({ x, z, q: config.h * (T - config.coolantTempC) })
    }
    const m = Math.max(...out.map(o => o.q), 1e-9); return out.map(o => ({ ...o, q: o.q / m }))
  }, [config, result, section, li, top.width, top.length])
  return <group position={[0, y + 0.12, 0]}>{items.map((a, i) => a.q < 0.03 ? null : <group key={i} position={[a.x * SCALE, 0, a.z * SCALE]}>
    <mesh position={[0, a.q * 0.7, 0]}><cylinderGeometry args={[0.022, 0.022, a.q * 1.4, 6]} /><meshBasicMaterial color="#dbe7fa" transparent opacity={0.8} /></mesh>
    <mesh position={[0, a.q * 1.4 + 0.09, 0]}><coneGeometry args={[0.075, 0.2, 10]} /><meshBasicMaterial color="#dbe7fa" /></mesh>
  </group>)}</group>
}
function Env() { const { gl, scene, invalidate } = useThree(); useEffect(() => { const p = new THREE.PMREMGenerator(gl), t = p.fromScene(new RoomEnvironment(), 0.04).texture; scene.environment = t; scene.environmentIntensity = 0.7; invalidate(); return () => { t.dispose(); p.dispose() } }, [gl, scene, invalidate]); return null }

/** Projects one anchor per layer to the screen, then spreads the labels so that thin layers stay readable. */
function Labels({ config, view, ys, Hs, selected, overlay }: Inner & { ys: number[]; Hs: number[] }) {
  const v = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, size }) => {
    const root = overlay.current; if (!root) return
    const show = view.labels && size.width > 560
    root.style.display = show ? '' : 'none'; if (!show) return
    const rows = config.layers.map((l, i) => { v.set((l.width / 2) * SCALE, ys[i] + Hs[i] / 2, view.section ? 0 : (l.length / 2) * SCALE).project(camera); return { i, x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height, on: !view.hidden.has(l.id) } })
    const vis = rows.filter(q => q.on).sort((a, b) => a.y - b.y), X = Math.min(size.width - 168, Math.max(...vis.map(q => q.x), 0) + 34)
    const pos = vis.map(q => q.y), G = 21
    for (let k = 0; k < 30; k++) for (let j = 1; j < pos.length; j++) { const o = G - (pos[j] - pos[j - 1]); if (o > 0) { pos[j] += o / 2; pos[j - 1] -= o / 2 } }
    rows.forEach(q => { const el = root.children[q.i] as HTMLElement | undefined; if (el && !q.on) el.style.opacity = '0' })
    vis.forEach((q, j) => { const el = root.children[q.i] as HTMLElement | undefined; if (!el) return; const y = Math.max(60, Math.min(size.height - 40, pos[j])); el.style.opacity = '1'; el.style.transform = `translate(${X}px,${y}px)`; el.classList.toggle('on', selected === config.layers[q.i].id); const ln = el.firstElementChild as HTMLElement, dx = q.x - X, dy = q.y - y; ln.style.width = `${Math.hypot(dx, dy)}px`; ln.style.transform = `rotate(${Math.atan2(dy, dx)}rad)` })
  })
  return null
}
function Scene(p: Inner) {
  const { config, view } = p
  const ctl = useRef<React.ComponentRef<typeof OrbitControls>>(null)
  const { camera, gl, scene, invalidate, size } = useThree()
  const maxW = Math.max(...config.layers.map(l => Math.max(l.width, l.length))) * SCALE
  const gap = view.exploded ? Math.max(0.75, 5.2 / config.layers.length) : 0
  const Hs = config.layers.map(l => drawHeight(l.thickness))
  const ys: number[] = []; let y = 0
  Hs.forEach(h => { ys.push(y); y += h + gap }); const total = y - gap
  const home = () => {
    const aspect = size.width / size.height, fit = Math.max(maxW * 1.32, (total + 1.6) * 1.72) * Math.max(1, 1.35 / aspect)
    camera.position.set(fit * 0.62, total / 2 + fit * 0.6, fit * 1.06); ctl.current?.target.set(maxW * 0.06, total / 2 + (view.arrows ? 0.2 : 0), view.section ? -maxW * 0.12 : 0); ctl.current?.update(); invalidate()
  }
  useEffect(home, [maxW, view.exploded, size.width > 0, config.layers.length]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (p.apiRef) p.apiRef.current = { reset: home, png: () => { gl.render(scene, camera); return gl.domElement.toDataURL('image/png') } } })
  const sub = Math.max(config.layers[0].width, config.layers[0].length) * SCALE * 1.9
  return <>
    <Env />
    <ambientLight intensity={0.35} /><directionalLight position={[5, 9, 6]} intensity={1.6} />
    <mesh position={[0, -0.13, view.section ? -sub / 4 : 0]}><boxGeometry args={[sub, 0.16, view.section ? sub / 2 : sub]} /><meshStandardMaterial color="#1c2a3d" roughness={0.85} metalness={0.1} /></mesh>
    {config.layers.map((l, i) => <Layer key={l.id} {...p} li={i} y={ys[i]} H={Hs[i]} />)}
    {view.arrows && !view.hidden.has(config.layers[config.layers.length - 1].id) && <Arrows config={config} result={p.result} y={total} section={view.section} />}
    <Labels {...p} ys={ys} Hs={Hs} />
    <OrbitControls ref={ctl} makeDefault enableDamping dampingFactor={0.12} minDistance={3} maxDistance={60} maxPolarAngle={Math.PI * 0.92} />
    {p.children}
  </>
}
export default function Viewport3D(p: Props) {
  const [hover, setHover] = useState<Hover | null>(null)
  const overlay = useRef<HTMLDivElement>(null)
  return <>
    <Canvas frameloop="demand" dpr={[1, 2]} camera={{ fov: 32, near: 0.1, far: 300, position: [8, 8, 12] }} gl={{ antialias: true, preserveDrawingBuffer: true }} onPointerMissed={() => p.onSelect(null)}><Scene {...p} onHover={setHover} overlay={overlay} /></Canvas>
    <div className="labs" ref={overlay} aria-hidden="true">{p.config.layers.map(l => <div className="lab" key={l.id}><i /><b>{l.label}</b><span className="num">{thick(l.thickness)}</span></div>)}</div>
    {hover && <div className="tip tip3d" style={{ left: hover.px + 14, top: hover.py }}><b>{hover.label}</b><div className="mute">{hover.material}</div><div className="num big">{f1(hover.t)} °C</div><div className="mute num">x {f1(hover.x * 1e3)}, y {f1(hover.y * 1e3)} mm</div></div>}
  </>
}
