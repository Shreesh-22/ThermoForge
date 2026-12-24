/** Temperature scale: blue and cyan are cool, yellow and orange elevated, red hot. Always shown with a numeric legend. */
export const STOPS: [number, string][] = [[0, '#2350C8'], [0.2, '#3E8DF5'], [0.4, '#28D9E8'], [0.58, '#E9E36A'], [0.78, '#FF9A46'], [1, '#FF3B3B']]
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const S = STOPS.map(([t, h]) => [t, rgb(h)] as const)
export function heat(t: number): [number, number, number] {
  t = Math.max(0, Math.min(1, t))
  for (let i = 1; i < S.length; i++) if (t <= S[i][0]) { const [a, ca] = S[i - 1], [b, cb] = S[i], u = (t - a) / (b - a); return [0, 1, 2].map(k => ca[k] + (cb[k] - ca[k]) * u) as [number, number, number] }
  return S[S.length - 1][1] as [number, number, number]
}
export const heatCss = (t: number) => `rgb(${heat(t).map(Math.round).join(',')})`
export const gradientCss = (dir = 'to top') => `linear-gradient(${dir}, ${STOPS.map(([t, h]) => `${h} ${t * 100}%`).join(', ')})`
export const SERIES = ['#4C92FF', '#E0812F', '#1FA98A', '#B86FD0']
export function niceStep(range: number, target = 6) { const r = range / target, p = Math.pow(10, Math.floor(Math.log10(r || 1))), m = r / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p }
export function ticks(lo: number, hi: number, n = 5) { if (!(hi > lo)) return [lo]; const s = niceStep(hi - lo, n), out: number[] = []; for (let v = Math.ceil(lo / s - 1e-9) * s; v <= hi + s * 1e-6; v += s) out.push(+v.toPrecision(10)); return out }
