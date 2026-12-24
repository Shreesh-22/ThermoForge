/** Effective-medium estimates for two-phase composites. phi is filler volume fraction. */
export type CompositeModel = 'maxwell' | 'hasselman' | 'series' | 'parallel' | 'laminate'
export interface CompositeInput { km: number; kf: number; rhoM: number; rhoF: number; cpM: number | null; cpF: number | null; phi: number; /** particle radius, m */ radius: number; /** interface conductance, W/(m²·K) */ hInt: number }

const chk = (p: CompositeInput) => {
  if (!(p.phi >= 0 && p.phi <= 1)) throw new RangeError('Volume fraction must be between 0 and 1')
  if (!(p.km > 0 && p.kf > 0 && p.rhoM > 0 && p.rhoF > 0)) throw new RangeError('Constituent properties must be positive')
}
export const parallelK = (km: number, kf: number, phi: number) => (1 - phi) * km + phi * kf
export const seriesK = (km: number, kf: number, phi: number) => 1 / ((1 - phi) / km + phi / kf)
/** Maxwell: isolated spheres, ideal interfaces. */
export const maxwellK = (km: number, kf: number, phi: number) => (km * (kf + 2 * km + 2 * phi * (kf - km))) / (kf + 2 * km - phi * (kf - km))
/** Hasselman-Johnson: Maxwell with a finite filler-matrix interface conductance. */
export function hasselmanK(km: number, kf: number, phi: number, a: number, h: number) {
  const s = kf / km, b = kf / (a * h)
  return (km * (2 * (s - b - 1) * phi + s + 2 * b + 2)) / ((1 - s + b) * phi + s + 2 * b + 2)
}
/** Interface conductance that makes Hasselman-Johnson reproduce a measured conductivity. Null if none does. */
export function calibrateInterface(km: number, kf: number, phi: number, a: number, measured: number): number | null {
  let lo = 1e2, hi = 1e13
  if (measured <= hasselmanK(km, kf, phi, a, lo) || measured >= hasselmanK(km, kf, phi, a, hi)) return null
  for (let i = 0; i < 200; i++) { const m = Math.sqrt(lo * hi); if (hasselmanK(km, kf, phi, a, m) < measured) lo = m; else hi = m }
  return Math.sqrt(lo * hi)
}
export function composite(p: CompositeInput, model: CompositeModel) {
  chk(p)
  const { km, kf, phi } = p
  const bounds = { series: seriesK(km, kf, phi), parallel: parallelK(km, kf, phi) }
  let kz: number, kxy: number
  switch (model) {
    case 'maxwell': kz = kxy = maxwellK(km, kf, phi); break
    case 'hasselman':
      if (!(p.radius > 0 && p.hInt > 0)) throw new RangeError('Particle radius and interface conductance must be positive')
      kz = kxy = hasselmanK(km, kf, phi, p.radius, p.hInt); break
    case 'series': kz = kxy = bounds.series; break
    case 'parallel': kz = kxy = bounds.parallel; break
    case 'laminate': kz = bounds.series; kxy = bounds.parallel; break
  }
  const density = (1 - phi) * p.rhoM + phi * p.rhoF
  const cp = p.cpM !== null && p.cpF !== null ? ((1 - phi) * p.rhoM * p.cpM + phi * p.rhoF * p.cpF) / density : null
  const notes: string[] = []
  if (model === 'maxwell') notes.push('Assumes isolated spheres with perfect interfaces, so it is usually optimistic for diamond in copper.')
  if (model === 'hasselman') notes.push('Interface conductance is the dominant unknown. It depends on carbide formers, surface treatment and processing.')
  if ((model === 'maxwell' || model === 'hasselman') && phi > 0.3) notes.push('Above about 30 vol% particles interact and may touch. Treat the result as indicative only.')
  if (phi > 0.64) notes.push('Above about 64 vol% exceeds random close packing for equal spheres. This needs mixed particle sizes.')
  if (model === 'parallel') notes.push('Upper bound: continuous filler paths along the heat flow. Real particle composites do not reach it.')
  if (model === 'series') notes.push('Lower bound: filler and matrix stacked across the heat flow.')
  if (model === 'laminate') notes.push('Alternating flat sheets: parallel bound in plane, series bound through the thickness.')
  return { kz, kxy, density, cp, bounds, notes }
}
