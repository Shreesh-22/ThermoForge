import type { MaterialMap, SimulationConfig, SimulationResult } from '../engine/types'
import { f1 } from './format'
/** Rule-based reading of the computed numbers. No language model is involved. */
export function explainResult(c: SimulationConfig, r: SimulationResult, mats: MaterialMap): { summary: string; next: string } {
  const total = r.maxTempC - c.coolantTempC
  if (c.power === 0 || total <= 0) return { summary: 'With no heat load the whole stack sits at the coolant temperature.', next: 'Set a heat dissipation above zero.' }
  const by = new Map<string, number>(); r.breakdown.forEach(b => { const k = b.label.replace(/ contact$/, ''); by.set(k, (by.get(k) ?? 0) + b.deltaT) })
  const top = [...by].sort((a, b) => b[1] - a[1]), [n, d] = top[0], pct = Math.round((d / total) * 100)
  const gap = c.targetTempC - r.maxTempC
  const s = `The chip runs ${f1(total)} K above the coolant. ${n} accounts for ${pct}% of that, followed by ${top[1] ? `${top[1][0].toLowerCase()} at ${Math.round((top[1][1] / total) * 100)}%` : 'nothing else'}. ${gap >= 0 ? `The design clears its target by ${f1(gap)} K.` : `The design misses its target by ${f1(-gap)} K.`}`
  const tim = c.layers.find(l => mats[l.materialId].roles.includes('tim') && by.get(l.label)! / total > 0.08 && mats[l.materialId].kz < 20)
  const plate = c.layers[c.layers.length - 1]
  const next = n === 'Coolant film' && mats[plate.materialId].kxy < 300 ? `Heat is not spreading far enough across the ${plate.label.toLowerCase()}. Try a more conductive plate or add a spreader.`
    : tim ? `Try a thinner or more conductive material at the ${tim.label.toLowerCase()}. It costs ${f1(by.get(tim.label)!)} K today.`
    : n === 'Coolant film' ? 'The coolant side dominates. A higher heat transfer coefficient helps more than a better solid here.' : `Work on the ${n.toLowerCase()} first. Other changes will have less effect.`
  return { summary: s, next }
}
