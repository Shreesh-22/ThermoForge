import type { Layer, Material, SimulationConfig, MaterialMap } from '../engine/types'
import { validateConfig } from '../engine/validate'

export interface ProjectFile { format: 'thermoforge-project'; version: 1; savedAt: string; config: SimulationConfig; customMaterials: Material[] }
const S = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').slice(0, n) : '')
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

export function serialize(config: SimulationConfig, custom: Material[]): string {
  const used = new Set(config.layers.map(l => l.materialId))
  const f: ProjectFile = { format: 'thermoforge-project', version: 1, savedAt: new Date().toISOString(), config, customMaterials: custom.filter(m => used.has(m.id)) }
  return JSON.stringify(f, null, 2)
}
export function cleanMaterial(v: unknown): Material {
  if (!isObj(v)) throw new Error('A custom material is malformed.')
  const n = (k: string) => { const x = v[k]; if (typeof x !== 'number' || !Number.isFinite(x) || x <= 0) throw new Error(`Custom material "${S(v.name, 40)}" has an invalid ${k}.`); return x }
  const opt = (k: string) => (typeof v[k] === 'number' && Number.isFinite(v[k]) && (v[k] as number) >= 0 ? (v[k] as number) : null)
  const kr = Array.isArray(v.kRange) && v.kRange.length === 2 && v.kRange.every(x => typeof x === 'number' && x > 0 && x < 10) ? (v.kRange as [number, number]) : ([0.8, 1.2] as [number, number])
  const roles = Array.isArray(v.roles) ? v.roles.filter((r): r is Material['roles'][number] => ['die', 'tim', 'solid'].includes(r as string)) : []
  return {
    id: S(v.id, 60) || crypto.randomUUID(), name: S(v.name, 60) || 'Custom material', category: (['Metal', 'Carbon', 'Ceramic', 'Semiconductor', 'Interface', 'Composite'] as const).find(c => c === v.category) ?? 'Composite',
    roles: roles.length ? roles : ['solid'], kz: n('kz'), kxy: n('kxy'), kRange: kr, density: n('density'), cp: opt('cp'), maxTempC: opt('maxTempC'),
    electrical: (['conductor', 'semiconductor', 'insulator'] as const).find(c => c === v.electrical) ?? 'conductor', costPerKg: opt('costPerKg'), carbonPerKg: opt('carbonPerKg'),
    contactDefault: opt('contactDefault') ?? 0, contactBasis: S(v.contactBasis, 200), minThickness: n('minThickness'), maxThickness: n('maxThickness'), applications: S(v.applications, 200),
    sources: [], assumptions: Array.isArray(v.assumptions) ? v.assumptions.slice(0, 8).map(a => S(a, 300)).filter(Boolean) : ['User-defined values.'], origin: v.origin === 'forge' ? 'forge' : 'custom',
    color: typeof v.color === 'string' && /^#[0-9a-f]{6}$/i.test(v.color) ? v.color : '#8fa3bf', finish: (['metal', 'matte', 'ceramic', 'paste', 'crystal'] as const).find(c => c === v.finish) ?? 'matte',
  }
}
/** Parses untrusted JSON. Rebuilds every object field by field, so unknown keys never enter the app. */
export function parseProject(text: string, library: MaterialMap): { config: SimulationConfig; customMaterials: Material[] } {
  if (text.length > 1_000_000) throw new Error('This file is too large to be a ThermoForge project.')
  let raw: unknown
  try { raw = JSON.parse(text) } catch { throw new Error('This file is not valid JSON.') }
  if (!isObj(raw) || raw.format !== 'thermoforge-project') throw new Error('This is not a ThermoForge project file.')
  if (raw.version !== 1) throw new Error('This project was saved by an unsupported version.')
  const customMaterials = (Array.isArray(raw.customMaterials) ? raw.customMaterials.slice(0, 50) : []).map(cleanMaterial).filter(m => !library[m.id] || library[m.id].origin !== 'library')
  const c = raw.config
  if (!isObj(c) || !Array.isArray(c.layers)) throw new Error('The project has no simulation configuration.')
  const num = (o: Record<string, unknown>, k: string) => (typeof o[k] === 'number' ? (o[k] as number) : NaN)
  const layers: Layer[] = c.layers.slice(0, 20).map((l, i) => {
    if (!isObj(l)) throw new Error(`Layer ${i + 1} is malformed.`)
    return { id: S(l.id, 60) || `l${i}`, materialId: S(l.materialId, 60), thickness: num(l, 'thickness'), width: num(l, 'width'), length: num(l, 'length'), contact: num(l, 'contact'), label: S(l.label, 40) || `Layer ${i + 1}` }
  })
  if (new Set(layers.map(l => l.id)).size !== layers.length) layers.forEach((l, i) => (l.id = `l${i}`))
  const config: SimulationConfig = {
    id: crypto.randomUUID(), name: S(c.name, 80) || 'Imported project', power: num(c, 'power'), sourceWidth: num(c, 'sourceWidth'), sourceLength: num(c, 'sourceLength'),
    hotspotShare: num(c, 'hotspotShare'), hotspotSize: num(c, 'hotspotSize'), coolantTempC: num(c, 'coolantTempC'), h: num(c, 'h'), targetTempC: num(c, 'targetTempC'), model: c.model === '1d' ? '1d' : '3d', layers,
  }
  const issues = validateConfig(config, { ...library, ...Object.fromEntries(customMaterials.map(m => [m.id, m])) })
  if (issues.length) throw new Error(issues[0])
  return { config, customMaterials }
}
