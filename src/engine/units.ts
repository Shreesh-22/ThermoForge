export const mm = (v: number) => v * 1e-3
export const um = (v: number) => v * 1e-6
export const toMm = (m: number) => m * 1e3
export const toUm = (m: number) => m * 1e6
export const cToK = (c: number) => c + 273.15
export const kToC = (k: number) => k - 273.15
/** Area-specific contact resistance: 1 mm²·K/W = 1e-6 m²·K/W. */
export const mm2KW = (v: number) => v * 1e-6
export const toMm2KW = (v: number) => v * 1e6
/** Total contact resistance (K/W) from the area-specific value (m²·K/W). */
export const contactTotal = (areaSpecific: number, area: number) => areaSpecific / area
export const wPerCm2 = (wm2: number) => wm2 * 1e-4
export const centsPerLbToUsdPerKg = (c: number) => (c / 100) / 0.45359237
export const lbPerMWhToKgPerKWh = (v: number) => (v * 0.45359237) / 1000
