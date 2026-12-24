export const f1 = (v: number) => (Number.isFinite(v) ? v.toFixed(1) : '–')
export const f = (v: number, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '–')
export const sig = (v: number, n = 3) => (Number.isFinite(v) ? String(+v.toPrecision(n)) : '–')
export const thick = (m: number) => (m < 1e-3 ? `${sig(m * 1e6)} µm` : `${sig(m * 1e3)} mm`)
export const grams = (kg: number) => (kg >= 1 ? `${sig(kg)} kg` : `${sig(kg * 1e3)} g`)
export const int = (v: number) => Math.round(v).toLocaleString('en-US')
export const big = (v: number) => { const a = Math.abs(v); return a >= 1e9 ? `${sig(v / 1e9)} billion` : a >= 1e6 ? `${sig(v / 1e6)} million` : a >= 1e4 ? int(v) : sig(v, 4) }
export const usd = (v: number) => (Math.abs(v) >= 1e4 ? `$${big(v)}` : `$${v.toFixed(2)}`)
export const signed = (v: number, d = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}`
