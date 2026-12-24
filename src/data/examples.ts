import type { Layer, SimulationConfig } from '../engine/types'
import { mm, mm2KW, um } from '../engine/units'

export interface Example { id: string; title: string; summary: string; basis: 'Published power and die area, hypothetical cooling stack' | 'Hypothetical'; assumptions: string[]; refs: string[]; config: SimulationConfig }

const DIE_W = mm(26), DIE_L = mm(31.3)
const L = (id: string, label: string, materialId: string, thickness: number, w: number, contact = 0, len = w): Layer => ({ id, label, materialId, thickness, width: w, length: len, contact })
const die = () => L('die', 'Processor die', 'si', mm(0.775), DIE_W, 0, DIE_L)
const tim1 = (m = 'grease', t = um(50), c = mm2KW(0.83)) => L('tim1', 'Die interface', m, t, DIE_W, c, DIE_L)
const common = { power: 700, sourceWidth: DIE_W, sourceLength: DIE_L, hotspotShare: 0, hotspotSize: 0.3, coolantTempC: 40, h: 20000, targetTempC: 85, model: '3d' as const }
const cfg = (id: string, name: string, layers: Layer[]): SimulationConfig => ({ id, name, ...common, layers })
const SHARED = ['Die drawn as 26 × 31.3 mm to give the published 814 mm²; the actual outline is not published on the cited page.', 'Heat assumed uniform over the die; memory stacks and board losses are left out.', 'Die thickness of 0.775 mm assumes a full-thickness 300 mm wafer.', 'Coolant at 40 °C with 20,000 W/m²·K referred to the plate base area is an assumption for a finned liquid cold plate.']

export const EXAMPLES: Example[] = [
  { id: 'accelerator', title: 'High-power AI accelerator', summary: '700 W on an 814 mm² die, cooled through a copper lid and copper cold plate with grease at both interfaces.', basis: 'Published power and die area, hypothetical cooling stack', refs: ['nvidia'], assumptions: SHARED,
    config: cfg('ex-accelerator', 'AI accelerator, copper and grease', [die(), tim1(), L('lid', 'Heat spreader', 'cu', mm(2), mm(55)), L('tim2', 'Plate interface', 'grease', um(75), mm(55), mm2KW(0.83)), L('plate', 'Cold plate base', 'cu', mm(4), mm(80))]) },
  { id: 'copper', title: 'Conventional copper cold plate', summary: 'Copper cold plate mounted straight onto the die, with no lid.', basis: 'Hypothetical', refs: ['nvidia'], assumptions: SHARED,
    config: cfg('ex-copper', 'Direct copper cold plate', [die(), tim1(), L('plate', 'Cold plate base', 'cu', mm(5), mm(80))]) },
  { id: 'aluminum', title: 'Lightweight aluminum alternative', summary: 'The same direct-mount design in 6061 aluminum. Much lighter, and hotter.', basis: 'Hypothetical', refs: ['nvidia'], assumptions: [...SHARED, 'Aluminum in a copper coolant loop needs corrosion control, which is not modeled.'],
    config: cfg('ex-aluminum', 'Direct aluminum cold plate', [die(), tim1(), L('plate', 'Cold plate base', 'al6061', mm(5), mm(80))]) },
  { id: 'graphite', title: 'Multilayer graphite heat spreader', summary: 'Two pyrolytic graphite sheets laminated between aluminum plates to spread heat sideways.', basis: 'Hypothetical', refs: ['nvidia', 'panasonic'], assumptions: [...SHARED, 'Each lamination joint adds 2 mm²·K/W, assumed.'],
    config: cfg('ex-graphite', 'Aluminum–graphite laminate', [die(), tim1(), L('al1', 'Lower plate', 'al6061', mm(1.5), mm(80)), L('g1', 'Graphite sheet A', 'pgs100', um(100), mm(80), mm2KW(2)), L('al2', 'Middle plate', 'al6061', mm(1), mm(80), mm2KW(2)), L('g2', 'Graphite sheet B', 'pgs100', um(100), mm(80), mm2KW(2)), L('al3', 'Wetted plate', 'al6061', mm(2.5), mm(80), mm2KW(2))]) },
  { id: 'composite', title: 'High-conductivity composite candidate', summary: 'A copper–chromium–diamond spreader soldered to the die with indium.', basis: 'Hypothetical', refs: ['nvidia', 'cucr'], assumptions: [...SHARED, 'Uses the best laboratory conductivity for the composite. A commercial part measured by Sandia reached only a third of it.'],
    config: cfg('ex-composite', 'Diamond composite and indium', [die(), tim1('indium', um(100), mm2KW(1)), L('lid', 'Heat spreader', 'cudia_cr', mm(2), mm(55)), L('tim2', 'Plate interface', 'grease', um(75), mm(55), mm2KW(0.83)), L('plate', 'Cold plate base', 'cu', mm(4), mm(80))]) },
]
