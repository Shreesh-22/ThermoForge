import type { Breakdown, MaterialMap, Resolution, SimulationConfig, SimulationResult } from './types'
import { seriesNetwork } from './resistance'
import { solve3D, type SolveOptions } from './solver3d'
import { reviewConfig, validateConfig } from './validate'

export class ConfigError extends Error { constructor(public issues: string[]) { super(issues.join(' ')); this.name = 'ConfigError' } }

export function bulk(cfg: SimulationConfig, mats: MaterialMap) {
  let mass = 0, thickness = 0, cost = 0, priced = 0, carbon = 0, carbonKnown = 0
  for (const l of cfg.layers) {
    const m = mats[l.materialId]
    const kg = m.density * l.width * l.length * l.thickness
    mass += kg; thickness += l.thickness
    if (m.costPerKg !== null) { cost += kg * m.costPerKg; priced++ }
    if (m.carbonPerKg !== null) { carbon += kg * m.carbonPerKg; carbonKnown++ }
  }
  return { massKg: mass, thickness, cost: priced ? cost : null, costCoverage: { priced, total: cfg.layers.length }, carbonKg: carbonKnown ? carbon : null }
}
/** Mean source temperature is bracketed by these two for uniform heating (isotropic layers). */
export function analyticBounds(cfg: SimulationConfig, mats: MaterialMap) {
  return {
    lowerC: cfg.coolantTempC + cfg.power * seriesNetwork(cfg, mats, 'perfect').total,
    upperC: cfg.coolantTempC + cfg.power * seriesNetwork(cfg, mats, 'none').total,
  }
}

export function simulate(cfg: SimulationConfig, mats: MaterialMap, opt: SolveOptions & { resolution?: Resolution } = {}): SimulationResult {
  const issues = validateConfig(cfg, mats)
  if (issues.length) throw new ConfigError(issues)
  const b = bulk(cfg, mats)
  const As = cfg.sourceWidth * cfg.sourceLength
  const bounds = cfg.hotspotShare > 0 ? null : analyticBounds(cfg, mats)
  const flux = cfg.power / As
  const base = { ...b, heatFlux: flux, bounds }

  if (cfg.model === '1d') {
    const net = seriesNetwork(cfg, mats, 'none')
    let T = cfg.coolantTempC + cfg.power * net.total
    const maxTempC = T
    const profile = [{ z: 0, T }], boundaries: SimulationResult['boundaries'] = [], breakdown: Breakdown[] = []
    let z = 0, li = 0
    for (const p of net.parts) {
      const dT = cfg.power * p.R
      breakdown.push({ id: p.id, label: p.label, kind: p.kind, resistance: p.R, deltaT: dT })
      if (p.kind === 'layer') {
        const l = cfg.layers[li++]
        boundaries.push({ layerId: l.id, label: l.label, chipSideC: T, coolantSideC: T - dT }); z += l.thickness
      }
      if (p.kind !== 'convection') { T -= dT; profile.push({ z, T }) }
    }
    return {
      ...base, model: '1d', maxTempC, meanSourceTempC: maxTempC, totalResistance: net.total, assemblyDeltaT: maxTempC - T, profile, boundaries, breakdown,
      minTempC: T, meetsTarget: maxTempC <= cfg.targetTempC, field: null,
      convergence: { converged: true, iterations: 0, residual: 0, tolerance: 0, energyImbalance: 0, cells: 0, ms: 0 },
      warnings: reviewConfig(cfg, mats, boundaries.map(x => x.chipSideC)),
    }
  }

  const s = solve3D(cfg, mats, opt)
  const f = s.field
  const profile: { z: number; T: number }[] = [], boundaries: SimulationResult['boundaries'] = [], breakdown: Breakdown[] = []
  let prevTop: number | null = null, z0 = 0
  cfg.layers.forEach((l, li) => {
    const tb = f.bottom[li][0], tt = f.top[li][0]
    if (prevTop !== null && l.contact > 0) breakdown.push({ id: l.id + ':c', label: `${l.label} contact`, kind: 'contact', deltaT: prevTop - tb, resistance: rq(prevTop - tb) })
    breakdown.push({ id: l.id, label: l.label, kind: 'layer', deltaT: tb - tt, resistance: rq(tb - tt) })
    boundaries.push({ layerId: l.id, label: l.label, chipSideC: tb, coolantSideC: tt })
    profile.push({ z: z0, T: tb })
    if (f.T.length) for (let c = 0; c < f.layers[li].nz; c++) profile.push({ z: z0 + f.layers[li].zf[c] * l.thickness, T: f.T[f.nx * f.ny * (f.layers[li].k0 + c)] })
    z0 += l.thickness
    profile.push({ z: z0, T: tt }); prevTop = tt
  })
  const conv = s.topCentre - cfg.coolantTempC
  breakdown.push({ id: 'conv', label: 'Coolant film', kind: 'convection', deltaT: conv, resistance: rq(conv) })
  function rq(d: number) { return cfg.power > 0 ? d / cfg.power : 0 }
  const warnings = reviewConfig(cfg, mats, s.layerMax)
  if (!s.convergence.converged) warnings.unshift({ level: 'error', text: `The solver did not converge after ${s.convergence.iterations} iterations. Results are withheld.` })
  return {
    ...base, model: '3d', maxTempC: s.maxSource, meanSourceTempC: s.meanSource, totalResistance: cfg.power > 0 ? (s.maxSource - cfg.coolantTempC) / cfg.power : 0,
    assemblyDeltaT: s.maxSource - s.topCentre, profile, boundaries, breakdown, minTempC: s.layerMin,
    meetsTarget: s.maxSource <= cfg.targetTempC, field: f, convergence: s.convergence, warnings,
  }
}

/** Deterministic PRNG so every sampled result is reproducible. */
export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

export interface Uncertainty { samples: number; p5: number; p50: number; p95: number; temps: number[]; probMeetsTarget: number }
/** Propagates material-property, contact-resistance (0.5x to 2x) and film-coefficient (±20%) uncertainty. */
export function propagate(cfg: SimulationConfig, mats: MaterialMap, samples = 200, seed = 7): Uncertainty {
  const temps: number[] = []
  for (let s = 0; s < samples; s++) {
    // one independent stream per sample, and per material, so that two configurations see identical draws
    const m2: MaterialMap = {}
    for (const l of cfg.layers) if (!m2[l.materialId]) {
      const m = mats[l.materialId], u = rng(hash(m.id) ^ (seed * 7919 + s * 104729))()
      const f = m.kRange[0] + u * (m.kRange[1] - m.kRange[0]); m2[m.id] = { ...m, kz: m.kz * f, kxy: m.kxy * f }
    }
    const g = rng(seed * 31 + s * 6151), hf = 0.8 + 0.4 * g(), cf = Math.pow(2, 2 * g() - 1)
    const c = { ...cfg, h: cfg.h * hf, layers: cfg.layers.map(l => ({ ...l, contact: l.contact * cf })) }
    temps.push(cfg.model === '1d' ? c.coolantTempC + c.power * seriesNetwork(c, m2, 'none').total : solve3D(c, m2, { resolution: 'coarse', tolerance: 1e-6, keepField: false }).maxSource)
  }
  const st = [...temps].sort((a, b) => a - b), q = (p: number) => st[Math.min(st.length - 1, Math.round(p * (st.length - 1)))]
  return { samples, p5: q(0.05), p50: q(0.5), p95: q(0.95), temps, probMeetsTarget: temps.filter(t => t <= cfg.targetTempC).length / samples }
}
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0 }

export interface Sweep { x: number[]; T: number[] }
export function sweepPower(cfg: SimulationConfig, r: SimulationResult): Sweep {
  // the model is linear in power, so the sweep is exact
  const x = Array.from({ length: 21 }, (_, i) => (Math.max(cfg.power, 100) * 2 * i) / 20)
  return { x, T: x.map(p => cfg.coolantTempC + p * r.totalResistance) }
}
export function sweepThickness(cfg: SimulationConfig, mats: MaterialMap, layerId: string, points = 17): Sweep {
  const l0 = cfg.layers.find(l => l.id === layerId)
  if (!l0) return { x: [], T: [] }
  const m = mats[l0.materialId], lo = Math.max(m.minThickness, l0.thickness / 5), hi = Math.max(lo * 1.5, Math.min(m.maxThickness, l0.thickness * 4))
  const x = Array.from({ length: points }, (_, i) => lo + ((hi - lo) * i) / (points - 1))
  return { x, T: x.map(t => simulate({ ...cfg, layers: cfg.layers.map(l => (l.id === layerId ? { ...l, thickness: t } : l)) }, mats, { resolution: 'medium', keepField: false }).maxTempC) }
}
export function sweepH(cfg: SimulationConfig, mats: MaterialMap, points = 15): Sweep {
  const x = Array.from({ length: points }, (_, i) => cfg.h * Math.pow(10, -0.7 + (1.4 * i) / (points - 1)))
  return { x, T: x.map(h => simulate({ ...cfg, h }, mats, { resolution: 'medium', keepField: false }).maxTempC) }
}
