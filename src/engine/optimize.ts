import type { Layer, MaterialMap, SimulationConfig } from './types'
import { analyticBounds, bulk, rng, simulate } from './simulate'
import { solve3D } from './solver3d'

export type Objective = 'temperature' | 'mass' | 'cost' | 'thickness'
export interface Slot { layerId: string; materials: string[]; thicknesses: number[] }
export interface OptimizationConfig {
  weights: Record<Objective, number>
  slots: Slot[]
  constraints: { maxTempC: number | null; maxThickness: number | null; maxMassKg: number | null; maxCost: number | null; requireInsulation: boolean }
  budget: number
  seed: number
}
export interface Candidate {
  key: string
  layers: Layer[]
  tempC: number
  resistance: number
  massKg: number
  thickness: number
  cost: number | null
  score: number
  violations: string[]
  pareto: boolean
  verified: boolean
}
export interface OptimizationResult {
  baseline: Candidate
  ranked: Candidate[]
  pareto: Candidate[]
  all: { tempC: number; massKg: number; feasible: boolean }[]
  reason: string
  diagnostics: { method: 'Exhaustive grid' | 'Seeded evolutionary search'; searchSpace: number; evaluated: number; feasible: number; rejectedEarly: number; ms: number; seed: number; note: string }
}
export type Progress = (p: { done: number; total: number; bestC: number | null; points: { tempC: number; massKg: number; feasible: boolean }[] }) => void

type Option = { materialId: string; t: number }
/** Material and thickness pairs a slot can take, keeping only thicknesses inside each material's practical range. */
export const slotOptions = (s: Slot, mats: MaterialMap): Option[] => s.materials.flatMap(id => s.thicknesses.filter(t => t >= mats[id].minThickness * 0.999 && t <= mats[id].maxThickness * 1.001).map(t => ({ materialId: id, t })))
export function searchSize(o: OptimizationConfig, mats: MaterialMap) { return o.slots.reduce((n, s) => n * slotOptions(s, mats).length, 1) }

/** Default thickness grid for a material inside its practical range, always including the current value when allowed. */
export function thicknessGrid(lo: number, hi: number, n: number): number[] {
  if (n <= 1 || hi <= lo) return [lo]
  return Array.from({ length: n }, (_, i) => +(lo * Math.pow(hi / lo, i / (n - 1))).toPrecision(3))
}

export function optimize(base: SimulationConfig, mats: MaterialMap, o: OptimizationConfig, onProgress?: Progress): OptimizationResult {
  const t0 = Date.now()
  if (!o.slots.length || o.slots.some(s => !s.materials.length || !s.thicknesses.length)) throw new Error('Choose at least one layer to vary, with at least one material and thickness.')
  const wsum = Object.values(o.weights).reduce((a, b) => a + b, 0)
  if (!(wsum > 0)) throw new Error('Give at least one objective a weight above zero.')
  const c = o.constraints
  const options = o.slots.map(s => slotOptions(s, mats))
  if (options.some(x => !x.length)) throw new Error('One of the layers has no allowed material at a practical thickness.')
  const dims = options.map(x => x.length)
  const space = searchSize(o, mats)
  const cache = new Map<string, Candidate>()
  let rejectedEarly = 0
  const points: { tempC: number; massKg: number; feasible: boolean }[] = []

  const build = (g: number[]): Layer[] => {
    return base.layers.map((l, idx) => {
      const si = o.slots.findIndex(s => s.layerId === l.id)
      const prev = idx > 0 ? idx - 1 : -1
      const pick = (li: number) => { const k = o.slots.findIndex(s => s.layerId === base.layers[li].id); return k < 0 ? base.layers[li].materialId : options[k][g[k]].materialId }
      const prevIsTim = prev >= 0 && mats[pick(prev)].roles.includes('tim')
      if (si < 0) return l
      const { materialId, t } = options[si][g[si]], m = mats[materialId]
      const isTim = m.roles.includes('tim')
      // joints: TIM layers carry their own contact value; solids on a TIM do not add a second one
      const contact = isTim ? m.contactDefault : prevIsTim ? 0 : prev >= 0 ? Math.max(m.contactDefault, 2e-6) : 0
      return { ...l, materialId: m.id, thickness: t, contact }
    })
  }
  const insulated = (layers: Layer[]) => layers.some(l => mats[l.materialId].electrical === 'insulator')

  const evalLayers = (layers: Layer[], key: string, res: 'coarse' | 'fine'): Candidate => {
    const cfg = { ...base, model: '3d' as const, layers }
    const b = bulk(cfg, mats)
    const violations: string[] = []
    const fullyPriced = b.costCoverage.priced
    if (c.maxThickness !== null && b.thickness > c.maxThickness * 1.0001) violations.push(`Thickness ${(b.thickness * 1e3).toFixed(2)} mm exceeds ${(c.maxThickness * 1e3).toFixed(2)} mm`)
    if (c.maxMassKg !== null && b.massKg > c.maxMassKg * 1.0001) violations.push(`Mass ${(b.massKg * 1e3).toFixed(0)} g exceeds ${(c.maxMassKg * 1e3).toFixed(0)} g`)
    const unpriced = o.slots.some(s => { const l = layers.find(x => x.id === s.layerId)!; return mats[l.materialId].roles.includes('solid') && mats[l.materialId].costPerKg === null })
    const cost = unpriced || !fullyPriced ? null : b.cost
    if (c.maxCost !== null) {
      if (cost === null) violations.push('No traceable price for a chosen material')
      else if (cost > c.maxCost) violations.push(`Metal cost $${cost.toFixed(2)} exceeds $${c.maxCost.toFixed(2)}`)
    }
    if (o.weights.cost > 0 && cost === null) violations.push('Cannot score cost: no traceable price')
    if (c.requireInsulation && !insulated(layers)) violations.push('No electrically insulating layer')
    let temp = NaN
    // skip the solve when a lower bound already rules the design out
    if (violations.length && key !== 'baseline' && res === 'coarse') { rejectedEarly++; temp = base.hotspotShare > 0 ? NaN : analyticBounds(cfg, mats).lowerC }
    else {
      const s = solve3D(cfg, mats, { resolution: res, tolerance: res === 'fine' ? 1e-8 : 1e-6, keepField: false })
      if (!s.convergence.converged) violations.push('Solver did not converge')
      temp = s.maxSource
      layers.forEach((l, i) => { const lim = mats[l.materialId].maxTempC; if (lim !== null && s.layerMax[i] > lim) violations.push(`${mats[l.materialId].name} exceeds ${lim} °C`) })
      if (c.maxTempC !== null && temp > c.maxTempC) violations.push(`Peak ${temp.toFixed(1)} °C exceeds ${c.maxTempC} °C`)
    }
    return { key, layers, tempC: temp, resistance: base.power > 0 ? (temp - base.coolantTempC) / base.power : 0, massKg: b.massKg, thickness: b.thickness, cost, score: Infinity, violations, pareto: false, verified: res === 'fine' }
  }

  const baseline = evalLayers(base.layers, 'baseline', 'fine')
  let done = 0
  const total = Math.min(space, o.budget)
  let best: number | null = null
  const visit = (g: number[]): Candidate => {
    const key = g.join('.')
    const hit = cache.get(key); if (hit) return hit
    const layers = build(g)
    done++
    const cand = evalLayers(layers, key, 'coarse')
    cache.set(key, cand)
    const feasible = cand.violations.length === 0
    if (Number.isFinite(cand.tempC) && !cand.violations.some(v => !v.startsWith('Peak'))) points.push({ tempC: cand.tempC, massKg: cand.massKg, feasible })
    if (feasible) best = best === null ? cand.tempC : Math.min(best, cand.tempC)
    if (done % 40 === 0) onProgress?.({ done: Math.min(done, total), total, bestC: best, points: points.slice(-40) })
    return cand
  }

  // fixed normalisation relative to the baseline keeps scores comparable during the search
  const dTb = Math.max(1e-6, baseline.tempC - base.coolantTempC)
  const bc = bulk(base, mats).cost
  const scoreOf = (x: Candidate) => {
    let s = (o.weights.temperature * (x.tempC - base.coolantTempC)) / dTb + (o.weights.mass * x.massKg) / baseline.massKg + (o.weights.thickness * x.thickness) / baseline.thickness
    if (o.weights.cost > 0) s += x.cost === null ? 1e3 : (o.weights.cost * x.cost) / (bc && bc > 0 ? bc : 1)
    return s / wsum
  }
  const rankKey = (x: Candidate) => (x.violations.length ? 100 + x.violations.length + (Number.isFinite(x.tempC) ? x.tempC * 1e-3 : 1) : scoreOf(x))

  let method: OptimizationResult['diagnostics']['method']
  if (space <= o.budget) {
    method = 'Exhaustive grid'
    const g = dims.map(() => 0)
    for (let n = 0; n < space; n++) {
      visit([...g])
      for (let d = 0; d < g.length; d++) { if (++g[d] < dims[d]) break; g[d] = 0 }
    }
  } else {
    method = 'Seeded evolutionary search'
    const r = rng(o.seed), rand = (n: number) => Math.floor(r() * n)
    const P = 60
    let pop = Array.from({ length: P }, () => dims.map(rand))
    let stale = 0
    while (done < o.budget && stale < 400) {
      const scored = pop.map(g => ({ g, s: rankKey(visit(g)) })).sort((a, b) => a.s - b.s)
      const elite = scored.slice(0, 12).map(x => x.g)
      const seen = new Set(elite.map(g => g.join('.')))
      const next = [...elite]
      const before = done
      while (next.length < P) {
        const pick = () => { const a = scored[rand(P)], b = scored[rand(P)]; return a.s < b.s ? a.g : b.g }
        const a = pick(), b = pick()
        const child = a.map((v, i) => (r() < 0.5 ? v : b[i]))
        for (let i = 0; i < child.length; i++) if (r() < 1.2 / child.length) child[i] = r() < 0.5 ? rand(dims[i]) : Math.max(0, Math.min(dims[i] - 1, child[i] + (r() < 0.5 ? -1 : 1)))
        const kk = child.join('.')
        if (seen.has(kk) && r() < 0.8) continue
        seen.add(kk); next.push(child)
      }
      pop = next
      stale = done === before ? stale + 1 : 0
    }
  }
  const cands = [...cache.values()]
  const feasible = cands.filter(x => !x.violations.length)
  feasible.forEach(x => (x.score = scoreOf(x)))
  feasible.sort((a, b) => a.score - b.score || a.key.localeCompare(b.key))
  // re-solve the leaders on the fine grid, then re-check every constraint
  const ranked = feasible.slice(0, 12).map(x => { const y = evalLayers(x.layers, x.key, 'fine'); y.score = scoreOf(y); return y }).filter(x => !x.violations.length).sort((a, b) => a.score - b.score || a.key.localeCompare(b.key))
  const sorted = [...feasible].sort((a, b) => a.massKg - b.massKg || a.tempC - b.tempC)
  const pareto: Candidate[] = []
  let bt = Infinity
  for (const x of sorted) if (x.tempC < bt - 1e-9) { x.pareto = true; pareto.push(x); bt = x.tempC }
  const pk = new Set(pareto.map(p => p.key)); ranked.forEach(x => (x.pareto = pk.has(x.key)))
  onProgress?.({ done: total, total, bestC: best, points: [] })
  const top = ranked[0]
  return {
    baseline, ranked, pareto, all: points,
    reason: top ? explain(top, baseline, base, mats, o) : 'No candidate satisfied every constraint. Relax the tightest one and run again.',
    diagnostics: { method, searchSpace: space, evaluated: cands.length, feasible: feasible.length, rejectedEarly, ms: Date.now() - t0, seed: o.seed, note: method === 'Exhaustive grid' ? 'Every combination was checked, so the best design on this grid is guaranteed.' : 'The space is larger than the evaluation budget, so the result is the best found, not a proven optimum.' },
  }
}

export function explain(x: Candidate, b: Candidate, base: SimulationConfig, mats: MaterialMap, o: OptimizationConfig): string {
  const dT = b.tempC - x.tempC, dm = ((x.massKg - b.massKg) / b.massKg) * 100
  const changes = x.layers.map((l, i) => ({ l, p: base.layers[i] })).filter(({ l, p }) => l.materialId !== p.materialId || Math.abs(l.thickness - p.thickness) > 1e-9)
    .map(({ l, p }) => `${l.label.toLowerCase()} ${l.materialId !== p.materialId ? `to ${mats[l.materialId].name}` : `thickness to ${(l.thickness * 1e3).toPrecision(3).replace(/\.?0+$/, '')} mm`}`)
  const rb = simulate({ ...base, model: '3d', layers: b.layers }, mats, { resolution: 'medium', keepField: false }), rx = simulate({ ...base, model: '3d', layers: x.layers }, mats, { resolution: 'medium', keepField: false })
  const drops = rx.breakdown.map(p => ({ label: p.label, d: rb.breakdown.filter(q => q.label === p.label).reduce((s, q) => s + q.deltaT, 0) - p.deltaT })).sort((a, c) => c.d - a.d)[0]
  const lead = Object.entries(o.weights).sort((a, c) => c[1] - a[1])[0][0]
  return `${changes.length ? `Changes ${changes.join(', ')}.` : 'Keeps the baseline design.'} Peak temperature ${dT >= 0 ? 'falls' : 'rises'} ${Math.abs(dT).toFixed(1)} K and mass ${dm <= 0 ? 'drops' : 'grows'} ${Math.abs(dm).toFixed(0)}%.${drops && drops.d > 0.2 ? ` The largest single gain, ${drops.d.toFixed(1)} K, comes from the ${drops.label.toLowerCase()}.` : ''} Ranked first with ${lead} weighted highest.`
}
