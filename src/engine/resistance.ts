import type { Layer, MaterialMap, SimulationConfig } from './types'

const pos = (name: string, v: number) => {
  if (!Number.isFinite(v) || v <= 0) throw new RangeError(`${name} must be a positive number`)
}
/** R = L / (k A), K/W */
export function conductionResistance(L: number, k: number, A: number) {
  pos('Thickness', L); pos('Conductivity', k); pos('Area', A)
  return L / (k * A)
}
/** R = 1 / (h A), K/W */
export function convectionResistance(h: number, A: number) {
  pos('Heat transfer coefficient', h); pos('Area', A)
  return 1 / (h * A)
}

export interface Series { parts: { id: string; label: string; kind: 'layer' | 'contact' | 'convection'; R: number }[]; total: number }

/**
 * 1D series resistance network.
 * 'none'    : heat stays inside the source footprint (no spreading), an upper bound on mean source temperature.
 * 'perfect' : each layer carries heat uniformly over its full area, a lower bound.
 */
export function seriesNetwork(cfg: SimulationConfig, mats: MaterialMap, spreading: 'none' | 'perfect'): Series {
  const As = cfg.sourceWidth * cfg.sourceLength
  const area = (l: Layer) => (spreading === 'none' ? As : l.width * l.length)
  const parts: Series['parts'] = []
  let prev: Layer | null = null
  for (const l of cfg.layers) {
    const m = mats[l.materialId]
    if (l.contact > 0 && prev) {
      const a = spreading === 'none' ? As : Math.min(prev.width, l.width) * Math.min(prev.length, l.length)
      parts.push({ id: l.id + ':c', label: `${l.label} contact`, kind: 'contact', R: l.contact / a })
    }
    parts.push({ id: l.id, label: l.label, kind: 'layer', R: conductionResistance(l.thickness, m.kz, area(l)) })
    prev = l
  }
  parts.push({ id: 'conv', label: 'Coolant film', kind: 'convection', R: convectionResistance(cfg.h, area(cfg.layers[cfg.layers.length - 1])) })
  return { parts, total: parts.reduce((s, p) => s + p.R, 0) }
}
