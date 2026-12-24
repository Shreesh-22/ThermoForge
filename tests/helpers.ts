import type { Layer, Material, SimulationConfig } from '../src/engine/types'
import { LIBRARY, toMap } from '../src/data/materials'
export const mats = toMap(LIBRARY)
export const mat = (o: Partial<Material>): Material => ({ ...LIBRARY[0], id: 'x', name: 'X', kz: 200, kxy: 200, density: 1000, ...o })
export const layer = (o: Partial<Layer> = {}): Layer => ({ id: 'a', materialId: 'x', thickness: 1e-3, width: 0.02, length: 0.02, contact: 0, label: 'Slab', ...o })
export const cfg = (o: Partial<SimulationConfig> = {}): SimulationConfig => ({ id: 't', name: 't', power: 100, sourceWidth: 0.02, sourceLength: 0.02, hotspotShare: 0, hotspotSize: 0.3, coolantTempC: 25, h: 10000, targetTempC: 85, model: '3d', layers: [layer()], ...o })
