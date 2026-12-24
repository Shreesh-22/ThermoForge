import { describe, expect, it } from 'vitest'
import { conductionResistance, convectionResistance, seriesNetwork } from '../src/engine/resistance'
import { simulate, ConfigError, propagate } from '../src/engine/simulate'
import { solve3D } from '../src/engine/solver3d'
import { slabSource } from '../src/engine/analytic'
import { cToK, centsPerLbToUsdPerKg, contactTotal, kToC, lbPerMWhToKgPerKWh, mm, mm2KW, toMm, um, wPerCm2 } from '../src/engine/units'
import { EXAMPLES } from '../src/data/examples'
import { cfg, layer, mat, mats } from './helpers'

const X = { x: mat({}) }
describe('1D resistance', () => {
  it('matches the hand-calculated benchmark: 1 mm, 200 W/mK, 4 cm² gives 0.0125 K/W and 1.25 K at 100 W', () => {
    const R = conductionResistance(0.001, 200, 0.0004)
    expect(R).toBeCloseTo(0.0125, 12)
    expect(100 * R).toBeCloseTo(1.25, 12)
  })
  it('conductivity up, resistance down', () => expect(conductionResistance(1e-3, 400, 4e-4)).toBeLessThan(conductionResistance(1e-3, 200, 4e-4)))
  it('thickness up, resistance up', () => expect(conductionResistance(2e-3, 200, 4e-4)).toBeCloseTo(2 * conductionResistance(1e-3, 200, 4e-4), 12))
  it('film coefficient up, convection resistance down', () => { expect(convectionResistance(1e4, 4e-4)).toBeCloseTo(0.25, 12); expect(convectionResistance(2e4, 4e-4)).toBeLessThan(0.25) })
  it('rejects non-physical inputs', () => { for (const [a, b, c] of [[0, 1, 1], [-1, 1, 1], [1, -1, 1], [1, 1, 0], [NaN, 1, 1]]) expect(() => conductionResistance(a, b, c)).toThrow(RangeError); expect(() => convectionResistance(-5, 1)).toThrow(RangeError) })
  it('hand-calculated two-layer stack with contact resistance', () => {
    // 1 mm @200 + 2 mm @400 on 4 cm², 10 mm²K/W contact, h = 10,000: 0.0125 + 0.025 + 0.0125 + 0.25 = 0.300 K/W
    const m = { x: mat({}), y: mat({ id: 'y', kz: 400, kxy: 400 }) }
    const c = cfg({ layers: [layer(), layer({ id: 'b', materialId: 'y', thickness: 2e-3, contact: mm2KW(10) })] })
    expect(seriesNetwork(c, m, 'none').total).toBeCloseTo(0.3, 12)
    expect(simulate({ ...c, model: '1d' }, m).maxTempC).toBeCloseTo(25 + 30, 9)
  })
})
describe('units', () => {
  it('converts', () => {
    expect(mm(1.5)).toBeCloseTo(0.0015, 15); expect(um(25)).toBeCloseTo(2.5e-5, 15); expect(toMm(0.08)).toBeCloseTo(80, 12)
    expect(cToK(25)).toBeCloseTo(298.15, 12); expect(kToC(273.15)).toBe(0); expect(wPerCm2(1e4)).toBeCloseTo(1, 12)
    expect(contactTotal(mm2KW(5), 814e-6)).toBeCloseTo(0.0061425, 6)
    expect(centsPerLbToUsdPerKg(490)).toBeCloseTo(10.803, 3); expect(lbPerMWhToKgPerKWh(770.884)).toBeCloseTo(0.34967, 5)
  })
})
describe('3D solver', () => {
  it('collapses to the 1D answer when the source covers the slab', () => {
    const r = simulate(cfg(), X, { resolution: 'medium' })
    expect(r.maxTempC).toBeCloseTo(25 + 100 * (0.0125 + 0.25), 5)
  })
  it.each([['isotropic copper', 388, 388], ['aluminum', 167, 167], ['anisotropic graphite', 15, 700]])('matches the Fourier-series solution for %s within 0.5% (peak)', (_, kz, kxy) => {
    const c = cfg({ power: 700, sourceWidth: 0.026, sourceLength: 0.0313, coolantTempC: 0, h: 2e4, layers: [layer({ thickness: 3e-3, width: 0.08, length: 0.08 })] })
    const s = solve3D(c, { x: mat({ kz, kxy }) }, { resolution: 'fine' })
    const a = slabSource({ Q: 700, a: 0.026, b: 0.0313, c: 0.08, d: 0.08, t: 3e-3, kz, kxy, h: 2e4 })
    expect(Math.abs(s.maxSource / a.centre - 1)).toBeLessThan(0.005)
    expect(Math.abs(s.meanSource / a.mean - 1)).toBeLessThan(0.02)
  })
  it('error shrinks as the grid is refined', () => {
    const c = cfg({ power: 700, sourceWidth: 0.026, sourceLength: 0.0313, coolantTempC: 0, h: 2e4, layers: [layer({ thickness: 3e-3, width: 0.08, length: 0.08 })] })
    const a = slabSource({ Q: 700, a: 0.026, b: 0.0313, c: 0.08, d: 0.08, t: 3e-3, kz: 200, kxy: 200, h: 2e4 }).centre
    const e = (['coarse', 'medium', 'fine'] as const).map(r => Math.abs(solve3D(c, X, { resolution: r }).maxSource - a))
    expect(e[1]).toBeLessThan(e[0]); expect(e[2]).toBeLessThan(e[1])
  })
  it.each(EXAMPLES.map(e => [e.id, e] as const))('%s: converges, conserves energy, stays inside the analytical bracket, and is grid-independent to 1%%', (_, e) => {
    const f = simulate(e.config, mats, { resolution: 'fine' }), m = simulate(e.config, mats, { resolution: 'medium' })
    expect(f.convergence.converged).toBe(true)
    expect(f.convergence.energyImbalance).toBeLessThan(1e-6)
    expect(f.meanSourceTempC).toBeGreaterThan(f.bounds!.lowerC); expect(f.meanSourceTempC).toBeLessThan(f.bounds!.upperC)
    expect(Math.abs((m.maxTempC - f.maxTempC) / (f.maxTempC - 40))).toBeLessThan(0.01)
    expect(f.breakdown.reduce((s, b) => s + b.deltaT, 0)).toBeCloseTo(f.maxTempC - 40, 3)
  })
  it('more power is hotter, and the response is linear', () => {
    const a = simulate(cfg({ power: 100 }), X).maxTempC, b = simulate(cfg({ power: 200 }), X).maxTempC
    expect(b).toBeGreaterThan(a); expect((b - 25) / (a - 25)).toBeCloseTo(2, 6)
  })
  it('zero power gives no gradient', () => { const r = simulate(cfg({ power: 0 }), X); expect(r.maxTempC).toBe(25); for (const p of r.profile) expect(p.T).toBeCloseTo(25, 9) })
  it('identical inputs give identical outputs', () => { const a = simulate(EXAMPLES[0].config, mats), b = simulate(EXAMPLES[0].config, mats); expect(b.maxTempC).toBe(a.maxTempC); expect(Array.from(b.field!.T)).toEqual(Array.from(a.field!.T)) })
  it('a central hotspot raises the peak at the same total power', () => { const c = EXAMPLES[0].config; expect(simulate({ ...c, hotspotShare: 0.4 }, mats).maxTempC).toBeGreaterThan(simulate(c, mats).maxTempC + 2) })
  it('reports non-convergence instead of a silent answer', () => { const r = simulate(EXAMPLES[0].config, mats, { maxIterations: 3 }); expect(r.convergence.converged).toBe(false); expect(r.warnings[0].level).toBe('error') })
})
describe('validation and uncertainty', () => {
  it.each([{ power: -1 }, { power: NaN }, { h: 0 }, { sourceWidth: -0.01 }, { layers: [] }, { layers: [layer({ thickness: 0 })] }, { layers: [layer({ thickness: -1e-3 })] }, { sourceWidth: 0.05 }])('rejects %j', o => expect(() => simulate(cfg(o as never), X)).toThrow(ConfigError))
  it('rejects a material with negative conductivity', () => expect(() => simulate(cfg(), { x: mat({ kz: -5 }) })).toThrow(ConfigError))
  it('flags layers beyond their temperature limit', () => { const c = structuredClone(EXAMPLES[4].config); c.power = 3000; expect(simulate(c, mats).warnings.some(w => w.level === 'error' && /157/.test(w.text))).toBe(true) })
  it('uncertainty sampling is reproducible and ordered', () => { const a = propagate(EXAMPLES[0].config, mats, 60), b = propagate(EXAMPLES[0].config, mats, 60); expect(a.temps).toEqual(b.temps); expect(a.p5).toBeLessThan(a.p50); expect(a.p50).toBeLessThan(a.p95) })
})
