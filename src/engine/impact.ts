/**
 * Scenario arithmetic for facility energy. Nothing here infers savings from chip temperature on its own:
 * a saving appears only when the user supplies a relationship between cooling design and cooling energy.
 */
export type CoolingModel =
  | { kind: 'none' }
  /** user-supplied cooling overhead, kWh of cooling per kWh of IT, for each design */
  | { kind: 'overhead'; alternative: number }
  /** thermal headroom spent on warmer coolant; user-supplied cooling-energy change per kelvin */
  | { kind: 'setpoint'; headroomK: number; usedShare: number; percentPerK: number }
export interface ImpactInput { processors: number; wattsEach: number; hours: number; pricePerKWh: number; overhead: number; carbonKgPerKWh: number | null; model: CoolingModel; uncertainty: number }
export interface ImpactResult {
  itKWh: number; coolingBaseKWh: number; coolingAltKWh: number; savedKWh: number; savedLow: number; savedHigh: number
  costBase: number; costAlt: number; savedCost: number; carbonSavedKg: number | null; setpointRiseK: number; statement: string
}
export function impact(p: ImpactInput): ImpactResult {
  for (const [n, v] of Object.entries({ processors: p.processors, watts: p.wattsEach, hours: p.hours, price: p.pricePerKWh, overhead: p.overhead })) if (!Number.isFinite(v) || v < 0) throw new RangeError(`${n} must be zero or greater`)
  if (p.hours > 8784) throw new RangeError('A year has at most 8,784 hours')
  const it = (p.processors * p.wattsEach * p.hours) / 1000
  const base = it * p.overhead
  let alt = base, rise = 0, statement = 'No cooling-energy relationship is selected, so no saving is claimed. A cooler chip alone does not reduce facility energy.'
  if (p.model.kind === 'overhead') { alt = it * p.model.alternative; statement = 'Saving follows entirely from the two cooling overheads you entered.' }
  if (p.model.kind === 'setpoint') {
    rise = Math.max(0, p.model.headroomK) * p.model.usedShare
    alt = base * Math.pow(1 - p.model.percentPerK / 100, rise)
    statement = `Assumes the coolant is run ${rise.toFixed(1)} K warmer at the same chip temperature, and that each kelvin trims cooling energy by ${p.model.percentPerK}%. That percentage is your assumption.`
  }
  const saved = base - alt, u = p.uncertainty
  return { itKWh: it, coolingBaseKWh: base, coolingAltKWh: alt, savedKWh: saved, savedLow: saved * (1 - u), savedHigh: saved * (1 + u), costBase: (it + base) * p.pricePerKWh, costAlt: (it + alt) * p.pricePerKWh, savedCost: saved * p.pricePerKWh, carbonSavedKg: p.carbonKgPerKWh === null ? null : saved * p.carbonKgPerKWh, setpointRiseK: rise, statement }
}
