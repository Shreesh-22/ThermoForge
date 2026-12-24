import type { MaterialMap, SimulationConfig, SimulationResult } from '../engine/types'
/** Quotes cells and neutralises leading formula characters for spreadsheet apps. */
const q = (v: string | number) => (typeof v === 'number' ? String(v) : `"${(/^[=+\-@\t]/.test(v) ? "'" + v : v).replace(/"/g, '""')}"`)
export function resultCsv(c: SimulationConfig, r: SimulationResult, mats: MaterialMap) {
  const R: (string | number)[][] = [
    ['Section', 'Item', 'Value', 'Unit'], ['Input', 'Project', c.name, ''], ['Input', 'Solver', r.model === '3d' ? '3D conduction, finite volume' : '1D series resistance', ''],
    ['Input', 'Heat dissipation', c.power, 'W'], ['Input', 'Source width', c.sourceWidth * 1e3, 'mm'], ['Input', 'Source length', c.sourceLength * 1e3, 'mm'], ['Input', 'Hotspot share', c.hotspotShare, ''], ['Input', 'Coolant temperature', c.coolantTempC, '°C'], ['Input', 'Heat transfer coefficient', c.h, 'W/m²K'], ['Input', 'Target', c.targetTempC, '°C'],
    ...c.layers.flatMap(l => { const m = mats[l.materialId]; return [[l.label, 'Material', m.name, ''], [l.label, 'Thickness', l.thickness * 1e3, 'mm'], [l.label, 'Width', l.width * 1e3, 'mm'], [l.label, 'Length', l.length * 1e3, 'mm'], [l.label, 'Through-plane conductivity', m.kz, 'W/mK'], [l.label, 'In-plane conductivity', m.kxy, 'W/mK'], [l.label, 'Contact resistance', l.contact * 1e6, 'mm²K/W']] as (string | number)[][] }),
    ['Result', 'Peak temperature', r.maxTempC, '°C'], ['Result', 'Mean source temperature', r.meanSourceTempC, '°C'], ['Result', 'Total thermal resistance', r.totalResistance, 'K/W'], ['Result', 'Heat flux', r.heatFlux, 'W/m²'], ['Result', 'Mass', r.massKg, 'kg'],
    ['Solver', 'Converged', String(r.convergence.converged), ''], ['Solver', 'Iterations', r.convergence.iterations, ''], ['Solver', 'Relative residual', r.convergence.residual, ''], ['Solver', 'Energy imbalance', r.convergence.energyImbalance, ''],
    ...r.breakdown.map(b => ['Resistance', b.label, b.resistance, 'K/W']), ...r.boundaries.flatMap(b => [['Boundary', `${b.label}, chip side`, b.chipSideC, '°C'], ['Boundary', `${b.label}, coolant side`, b.coolantSideC, '°C']]),
    ...r.profile.map(p => ['Profile', p.z * 1e3, p.T, 'mm, °C']),
  ]
  return '\uFEFF' + R.map(x => x.map(q).join(',')).join('\r\n')
}
