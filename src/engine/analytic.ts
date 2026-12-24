/**
 * Independent benchmark: Fourier-series solution for a centred, uniform rectangular heat source on a single
 * slab with adiabatic edges and convection on the far face (Muzychka, Culham & Yovanovich, J. Electron. Packag. 125, 2003;
 * orthotropic transform from Muzychka, Yovanovich & Culham, J. Thermophys. Heat Transfer 18, 2004).
 * Shares no code with the finite-volume solver.
 */
export interface SlabCase { Q: number; a: number; b: number; c: number; d: number; t: number; kz: number; kxy: number; h: number }

/** Source a x b (full widths) on a slab c x d (full widths) of thickness t. Returns centre and mean excess temperature, K. */
export function slabSource(p: SlabCase, terms = 400): { centre: number; mean: number } {
  const { Q, a, b, c, d, t, h } = p
  // stretch z so that the medium is isotropic with k = sqrt(kz*kxy)
  const k = Math.sqrt(p.kz * p.kxy)
  const tt = t * Math.sqrt(p.kxy / p.kz)
  const q = Q / (a * b)
  const base = (q * a * b * (t / p.kz + 1 / h)) / (c * d)
  // response of one mode: surface temperature per unit flux amplitude
  const phi = (g: number) => {
    const e = Math.exp(-2 * g * tt), B = h / (k * g)
    // theta(0)/flux = (1/(k g)) * (1 + B tanh)/(tanh + B)... written with exponentials for stability
    const th = (1 - e) / (1 + e)
    return (1 + B * th) / (th + B) / (k * g)
  }
  let centre = base, mean = base
  // Fourier cosine coefficients of the source on the symmetric domain; only even modes survive
  const cx = (m: number) => (2 * Math.sin((m * Math.PI * a) / c)) / (m * Math.PI) // coefficient of cos(2 m pi x / c)
  const cy = (n: number) => (2 * Math.sin((n * Math.PI * b) / d)) / (n * Math.PI)
  const mx = (m: number) => Math.sin((m * Math.PI * a) / c) / ((m * Math.PI * a) / c)
  const my = (n: number) => Math.sin((n * Math.PI * b) / d) / ((n * Math.PI * b) / d)
  for (let m = 1; m <= terms; m++) {
    const g = (2 * m * Math.PI) / c, A = q * cx(m) * (b / d) * phi(g)
    centre += A; mean += A * mx(m)
  }
  for (let n = 1; n <= terms; n++) {
    const g = (2 * n * Math.PI) / d, A = q * cy(n) * (a / c) * phi(g)
    centre += A; mean += A * my(n)
  }
  for (let m = 1; m <= terms; m++) for (let n = 1; n <= terms; n++) {
    const g = 2 * Math.PI * Math.hypot(m / c, n / d), A = q * cx(m) * cy(n) * phi(g)
    centre += A; mean += A * mx(m) * my(n)
  }
  return { centre, mean }
}
