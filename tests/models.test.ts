import { describe, expect, it } from 'vitest'
import { calibrateInterface, composite, hasselmanK, maxwellK, parallelK, seriesK } from '../src/engine/composite'
import { optimize, searchSize, type OptimizationConfig } from '../src/engine/optimize'
import { impact } from '../src/engine/impact'
import { simulate, bulk } from '../src/engine/simulate'
import { parseProject, serialize } from '../src/lib/project'
import { EXAMPLES } from '../src/data/examples'
import { LIBRARY } from '../src/data/materials'
import { SOURCES } from '../src/data/sources'
import { mats } from './helpers'

describe('composite models', () => {
  it('Maxwell reproduces the published 842.1 W/mK for 50% diamond in copper (400, 1800)', () => expect(maxwellK(400, 1800, 0.5)).toBeCloseTo(842.1, 1))
  it('limits: 0% is matrix, 100% is filler', () => { for (const f of [maxwellK, parallelK, seriesK]) { expect(f(400, 1800, 0)).toBeCloseTo(400, 9); expect(f(400, 1800, 1)).toBeCloseTo(1800, 9) } })
  it('Maxwell stays between the series and parallel bounds', () => { for (let p = 0.05; p < 1; p += 0.05) { expect(maxwellK(0.2, 160, p)).toBeGreaterThan(seriesK(0.2, 160, p)); expect(maxwellK(0.2, 160, p)).toBeLessThan(parallelK(0.2, 160, p)) } })
  it('Hasselman-Johnson tends to Maxwell for a perfect interface and drops below the matrix for a poor one', () => { expect(hasselmanK(388, 1800, 0.5, 50e-6, 1e14)).toBeCloseTo(maxwellK(388, 1800, 0.5), 3); expect(hasselmanK(388, 1800, 0.66, 50e-6, 1e6)).toBeLessThan(388) })
  it('interface calibration recovers the Sandia measurement', () => { const h = calibrateInterface(388, 1800, 0.66, 50e-6, 223)!; expect(hasselmanK(388, 1800, 0.66, 50e-6, h)).toBeCloseTo(223, 3) })
  it('density follows the rule of mixtures; Sandia measured 5499 kg/m³ at about 66%', () => { const d = composite({ km: 388, kf: 1800, rhoM: 8960, rhoF: 3520, cpM: 385, cpF: 520, phi: 0.66, radius: 5e-5, hInt: 1e8 }, 'maxwell').density; expect(d).toBeCloseTo(5369.6, 1); expect(Math.abs(d / 5499 - 1)).toBeLessThan(0.03) })
  it('rejects bad fractions', () => expect(() => composite({ km: 1, kf: 1, rhoM: 1, rhoF: 1, cpM: 1, cpF: 1, phi: 1.2, radius: 1, hInt: 1 }, 'maxwell')).toThrow(RangeError))
})

const base = EXAMPLES[0].config
const oc = (o: Partial<OptimizationConfig> = {}): OptimizationConfig => ({
  weights: { temperature: 1, mass: 0, cost: 0, thickness: 0 }, budget: 500, seed: 1,
  slots: [{ layerId: 'tim1', materials: ['grease', 'indium'], thicknesses: [50e-6, 100e-6] }, { layerId: 'lid', materials: ['cu', 'al6061', 'aln', 'cudia_cr'], thicknesses: [1e-3, 2e-3] }, { layerId: 'plate', materials: ['cu', 'al6061'], thicknesses: [2e-3, 4e-3] }],
  constraints: { maxTempC: null, maxThickness: null, maxMassKg: null, maxCost: null, requireInsulation: false }, ...o,
})
describe('optimizer', () => {
  it('exhaustive search finds the true grid optimum (independent brute force)', () => {
    const r = optimize(base, mats, oc())
    expect(r.diagnostics.method).toBe('Exhaustive grid'); expect(r.diagnostics.evaluated).toBe(searchSize(oc(), mats))
    let best = Infinity
    for (const a of ['grease', 'indium']) for (const ta of [50e-6, 100e-6]) for (const b of ['cu', 'al6061', 'aln', 'cudia_cr']) for (const tb of [1e-3, 2e-3]) for (const c of ['cu', 'al6061']) for (const tc of [2e-3, 4e-3])
      best = Math.min(best, simulate({ ...base, layers: base.layers.map(l => l.id === 'tim1' ? { ...l, materialId: a, thickness: ta, contact: mats[a].contactDefault } : l.id === 'lid' ? { ...l, materialId: b, thickness: tb } : l.id === 'plate' ? { ...l, materialId: c, thickness: tc } : l) }, mats, { resolution: 'fine' }).maxTempC)
    expect(r.ranked[0].tempC).toBeCloseTo(best, 4)
  })
  it('every ranked candidate satisfies every constraint, re-checked independently', () => {
    const k = { maxTempC: 100, maxThickness: 7e-3, maxMassKg: 0.2, maxCost: null, requireInsulation: true }
    const r = optimize(base, mats, oc({ constraints: k, weights: { temperature: 1, mass: 1, cost: 0, thickness: 0 } }))
    expect(r.ranked.length).toBeGreaterThan(0)
    for (const x of r.ranked) {
      const c = { ...base, layers: x.layers }, s = simulate(c, mats, { resolution: 'fine' })
      expect(s.maxTempC).toBeLessThanOrEqual(100); expect(s.thickness).toBeLessThanOrEqual(7.001e-3); expect(s.massKg).toBeLessThanOrEqual(0.2001)
      expect(x.layers.some(l => mats[l.materialId].electrical === 'insulator')).toBe(true); expect(s.maxTempC).toBeCloseTo(x.tempC, 6)
    }
  })
  it('cost limits exclude materials without a traceable price', () => { const r = optimize(base, mats, oc({ constraints: { ...oc().constraints, maxCost: 5 } })); for (const x of r.ranked) { expect(x.cost).not.toBeNull(); expect(x.cost!).toBeLessThanOrEqual(5) } })
  it('Pareto set contains no dominated design', () => { const { pareto } = optimize(base, mats, oc()); for (const a of pareto) for (const b of pareto) if (a !== b) expect(b.tempC <= a.tempC && b.massKg <= a.massKg).toBe(false) })
  it('is reproducible in both search modes', () => { for (const budget of [500, 40]) { const a = optimize(base, mats, oc({ budget })), b = optimize(base, mats, oc({ budget })); expect(a.ranked.map(x => [x.key, x.tempC])).toEqual(b.ranked.map(x => [x.key, x.tempC])) } })
  it('evolutionary search comes within 1% of the exhaustive optimum on a quarter of the budget', () => {
    const wide = oc({ slots: [{ layerId: 'tim1', materials: ['grease', 'indium', 'bnepoxy'], thicknesses: [50e-6, 75e-6, 100e-6] }, { layerId: 'lid', materials: ['cu', 'al6061', 'aln', 'sic'], thicknesses: [0.5e-3, 1e-3, 2e-3, 3e-3] }, { layerId: 'plate', materials: ['cu', 'al6061', 'sic'], thicknesses: [2e-3, 3e-3, 4e-3, 6e-3] }], weights: { temperature: 3, mass: 1, cost: 0, thickness: 0 } })
    const full = optimize(base, mats, { ...wide, budget: 5000 }), ga = optimize(base, mats, { ...wide, budget: 430 })
    expect(full.diagnostics.method).toBe('Exhaustive grid'); expect(ga.diagnostics.method).toBe('Seeded evolutionary search')
    expect(ga.ranked[0].score / full.ranked[0].score).toBeLessThan(1.01)
  })
  it('says so when nothing is feasible', () => { const r = optimize(base, mats, oc({ constraints: { ...oc().constraints, maxTempC: 45 } })); expect(r.ranked).toHaveLength(0); expect(r.reason).toMatch(/No candidate/) })
})
describe('impact', () => {
  const p = { processors: 1000, wattsEach: 700, hours: 8760, pricePerKWh: 0.1, overhead: 0.3, carbonKgPerKWh: 0.35, uncertainty: 0.5 }
  it('annual energy by hand: 1000 x 700 W x 8760 h = 6,132,000 kWh', () => { const r = impact({ ...p, model: { kind: 'none' } }); expect(r.itKWh).toBe(6132000); expect(r.coolingBaseKWh).toBeCloseTo(1839600, 6); expect(r.savedKWh).toBe(0) })
  it('claims nothing without a relationship, and nothing for zero headroom', () => { expect(impact({ ...p, model: { kind: 'setpoint', headroomK: 0, usedShare: 1, percentPerK: 2 } }).savedKWh).toBeCloseTo(0, 9); expect(impact({ ...p, model: { kind: 'setpoint', headroomK: -5, usedShare: 1, percentPerK: 2 } }).savedKWh).toBeCloseTo(0, 9) })
  it('overhead scenario', () => { const r = impact({ ...p, model: { kind: 'overhead', alternative: 0.2 } }); expect(r.savedKWh).toBeCloseTo(613200, 4); expect(r.savedCost).toBeCloseTo(61320, 4); expect(r.carbonSavedKg).toBeCloseTo(214620, 3) })
  it('rejects bad input', () => expect(() => impact({ ...p, hours: 9000, model: { kind: 'none' } })).toThrow(RangeError))
})
describe('data and project files', () => {
  it('every library property cites a known source and is physical', () => { for (const m of LIBRARY) { expect(m.sources.length, m.name).toBeGreaterThan(0); for (const s of m.sources) expect(SOURCES[s.ref], `${m.name}: ${s.ref}`).toBeDefined(); expect(m.kz > 0 && m.kxy >= m.kz * 0.99 && m.density > 0).toBe(true); expect(m.kRange[0]).toBeLessThanOrEqual(1); expect(m.kRange[1]).toBeGreaterThanOrEqual(1) } })
  it('mass by hand: 80 x 80 x 5 mm copper is 286.7 g', () => { const c = structuredClone(EXAMPLES[1].config); c.layers = [c.layers[2]]; expect(bulk(c, mats).massKg).toBeCloseTo(0.28672, 6) })
  it('round-trips and rejects hostile or broken files', () => {
    const t = serialize(base, []); const r = parseProject(t, mats); expect(r.config.layers).toEqual(base.layers); expect(r.config.power).toBe(700)
    expect(() => parseProject('nope', mats)).toThrow(/JSON/); expect(() => parseProject('{}', mats)).toThrow(/not a ThermoForge/)
    const bad = JSON.parse(t); bad.config.layers[0].thickness = -1; expect(() => parseProject(JSON.stringify(bad), mats)).toThrow(/thickness/)
    const xss = JSON.parse(t); xss.config.name = '<img src=x onerror=alert(1)>'; xss.config.__proto__x = 1; expect(parseProject(JSON.stringify(xss), mats).config.name).not.toMatch(/[<>]/)
    const miss = JSON.parse(t); miss.config.layers[0].materialId = 'constructor'; expect(() => parseProject(JSON.stringify(miss), mats)).toThrow()
  })
})
