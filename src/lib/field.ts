import type { Field, SimulationConfig, SimulationResult } from '../engine/types'

/** Drawn thickness (scene units). Compressed so that 50 µm and 5 mm layers are both visible; the view says so. */
export const drawHeight = (t: number) => Math.max(0.2, 0.52 * Math.sqrt(t * 1e3))
export const SCALE = 100 // 1 scene unit = 10 mm laterally

const cell = (e: Float64Array, v: number, n: number) => { let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (e[m] <= v) lo = m; else hi = m - 1 } return lo }
/** Temperature at a lateral position (m, from centre) and fraction u through a layer (0 = chip side). NaN outside. */
export function sample(f: Field, cfg: SimulationConfig, li: number, x: number, y: number, u: number): number {
  const l = cfg.layers[li]; x = Math.abs(x); y = Math.abs(y)
  if (!l || x > l.width / 2 + 1e-9 || y > l.length / 2 + 1e-9) return NaN
  const [i0, i1, a] = lerpCell(f.xe, x, f.nx, l.width / 2), [j0, j1, b] = lerpCell(f.ye, y, f.ny, l.length / 2)
  const at = (i: number, j: number) => column(f, li, i + f.nx * j, u)
  return (1 - b) * ((1 - a) * at(i0, j0) + (a ? a * at(i1, j0) : 0)) + (b ? b * ((1 - a) * at(i0, j1) + (a ? a * at(i1, j1) : 0)) : 0)
}
/** Neighbouring cell indices and weight. Clamped at the symmetry plane and at the layer's own edge, where the gradient is zero. */
function lerpCell(e: Float64Array, v: number, n: number, edge: number): [number, number, number] {
  const i = cell(e, v, n), c = (k: number) => 0.5 * (e[k] + e[k + 1]), m = c(i), o = v >= m ? i + 1 : i - 1
  if (o < 0 || o >= n || c(o) >= edge) return [i, i, 0]
  return [i, o, (v - m) / (c(o) - m)]
}
function column(f: Field, li: number, p: number, u: number): number {
  const { k0, nz, zf } = f.layers[li], b = f.bottom[li][p], t = f.top[li][p]
  if (u <= zf[0]) return b + ((f.T[p + f.nx * f.ny * k0] - b) * u) / zf[0]
  for (let k = 1; k < nz; k++) if (u <= zf[k]) { const a = f.T[p + f.nx * f.ny * (k0 + k - 1)], c = f.T[p + f.nx * f.ny * (k0 + k)]; return a + ((c - a) * (u - zf[k - 1])) / (zf[k] - zf[k - 1]) }
  const a = f.T[p + f.nx * f.ny * (k0 + nz - 1)]
  return a + ((t - a) * (u - zf[nz - 1])) / (1 - zf[nz - 1])
}
/** In 1D mode the field is a straight line through each layer. */
export function sampleResult(r: SimulationResult, cfg: SimulationConfig, li: number, x: number, y: number, u: number): number {
  if (r.field) return sample(r.field, cfg, li, x, y, u)
  const b = r.boundaries[li]; return b ? b.chipSideC + (b.coolantSideC - b.chipSideC) * u : NaN
}
