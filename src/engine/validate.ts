import type { MaterialMap, SimulationConfig, Warning } from './types'
import { toMm2KW, toUm } from './units'

export const LIMITS = {
  power: [0, 5000], source: [0.5e-3, 0.2], h: [5, 1e6], coolant: [-50, 150], target: [0, 400],
  thickness: [1e-6, 0.05], lateral: [0.5e-3, 0.3], contact: [0, 1e-2], hotspotShare: [0, 0.9], hotspotSize: [0.1, 0.9],
} as const

/** Hard errors. A configuration with any of these is never solved. */
export function validateConfig(c: SimulationConfig, mats: MaterialMap): string[] {
  const e: string[] = []
  const chk = (n: string, v: number, [lo, hi]: readonly [number, number], unit: string, s = 1) => {
    if (typeof v !== 'number' || !Number.isFinite(v)) e.push(`${n} is not a number.`)
    else if (v < lo || v > hi) e.push(`${n} must be between ${+(lo * s).toPrecision(4)} and ${+(hi * s).toPrecision(4)} ${unit}.`)
  }
  chk('Heat dissipation', c.power, LIMITS.power, 'W')
  chk('Heat source width', c.sourceWidth, LIMITS.source, 'mm', 1e3)
  chk('Heat source length', c.sourceLength, LIMITS.source, 'mm', 1e3)
  chk('Heat transfer coefficient', c.h, LIMITS.h, 'W/m²K')
  chk('Coolant temperature', c.coolantTempC, LIMITS.coolant, '°C')
  chk('Target temperature', c.targetTempC, LIMITS.target, '°C')
  chk('Hotspot share', c.hotspotShare, LIMITS.hotspotShare, '')
  chk('Hotspot size', c.hotspotSize, LIMITS.hotspotSize, '')
  if (!Array.isArray(c.layers) || c.layers.length < 1) { e.push('Add at least one layer.'); return e }
  if (c.layers.length > 12) e.push('Use at most 12 layers.')
  c.layers.forEach((l, i) => {
    const n = l.label || `Layer ${i + 1}`
    const m = mats[l.materialId]
    if (!m) { e.push(`${n}: material not found.`); return }
    if (![m.kz, m.kxy, m.density].every(v => Number.isFinite(v) && v > 0)) e.push(`${n}: ${m.name} has a non-positive property.`)
    chk(`${n} thickness`, l.thickness, LIMITS.thickness, 'mm', 1e3)
    chk(`${n} width`, l.width, LIMITS.lateral, 'mm', 1e3)
    chk(`${n} length`, l.length, LIMITS.lateral, 'mm', 1e3)
    chk(`${n} contact resistance`, l.contact, LIMITS.contact, 'mm²K/W', 1e6)
  })
  const f = c.layers[0]
  if (f && (c.sourceWidth > f.width + 1e-9 || c.sourceLength > f.length + 1e-9)) e.push('The heat source must fit inside the first layer.')
  return e
}

/** Engineering cautions that do not block the solve. */
export function reviewConfig(c: SimulationConfig, mats: MaterialMap, layerMaxC?: number[]): Warning[] {
  const w: Warning[] = []
  c.layers.forEach((l, i) => {
    const m = mats[l.materialId]; if (!m) return
    const prev = i ? mats[c.layers[i - 1].materialId] : null
    if (l.thickness < m.minThickness * 0.999 || l.thickness > m.maxThickness * 1.001)
      w.push({ level: 'warn', text: `${l.label}: ${m.name} is normally used between ${fmtT(m.minThickness)} and ${fmtT(m.maxThickness)}.` })
    if (prev && !prev.roles.includes('tim') && !m.roles.includes('tim') && l.contact <= 0)
      w.push({ level: 'warn', text: `${c.layers[i - 1].label} meets ${l.label} with zero contact resistance. Real joints add some.` })
    if (m.roles.length === 1 && m.roles[0] === 'tim' && i === c.layers.length - 1)
      w.push({ level: 'warn', text: `${m.name} is an interface material and cannot be the wetted cold-plate surface.` })
    if (layerMaxC && m.maxTempC !== null && layerMaxC[i] > m.maxTempC)
      w.push({ level: 'error', text: `${l.label} reaches ${layerMaxC[i].toFixed(0)} °C, above the ${m.maxTempC} °C limit listed for ${m.name}.` })
    if (m.origin === 'forge') w.push({ level: 'info', text: `${m.name} is a predicted composite. Its conductivity is a model estimate, not a measurement.` })
  })
  if (c.layers.some(l => l.contact > 0 && toMm2KW(l.contact) > 200)) w.push({ level: 'info', text: 'A contact resistance above 200 mm²K/W suggests a dry or poorly loaded joint.' })
  return w
}
const fmtT = (m: number) => (m < 1e-3 ? `${+toUm(m).toPrecision(3)} µm` : `${+(m * 1e3).toPrecision(3)} mm`)
