import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Material, MaterialMap, SimulationConfig } from '../engine/types'
import type { OptimizationResult } from '../engine/optimize'
import { LIBRARY, toMap } from '../data/materials'
import { EXAMPLES } from '../data/examples'
import { cleanMaterial } from '../lib/project'
import { validateConfig } from '../engine/validate'

export type Page = 'overview' | 'studio' | 'materials' | 'forge' | 'optimize' | 'compare' | 'impact' | 'projects' | 'science'
export interface Saved { id: string; config: SimulationConfig; savedAt: string; peakC: number | null; massKg: number | null; note?: string }
export interface OptRun { result: OptimizationResult; base: SimulationConfig; at: string }

export const LIB_MAP = toMap(LIBRARY)
const clone = <T,>(v: T): T => structuredClone(v)

interface State {
  config: SimulationConfig
  origin: SimulationConfig
  custom: Material[]
  projects: Saved[]
  compare: SimulationConfig[]
  opt: OptRun | null
  navOpen: boolean
  toast: { text: string; undo?: () => void } | null
  setConfig: (c: SimulationConfig) => void
  patch: (p: Partial<SimulationConfig>) => void
  load: (c: SimulationConfig) => void
  restore: () => void
  addMaterial: (m: Material) => void
  removeMaterial: (id: string) => void
  save: (peakC: number | null, massKg: number | null) => void
  updateProjects: (p: Saved[]) => void
  setCompare: (c: SimulationConfig[]) => void
  setOpt: (o: OptRun | null) => void
  setNav: (o: boolean) => void
  say: (text: string, undo?: () => void) => void
  hush: () => void
}
const first = clone(EXAMPLES[0].config)
export const useStore = create<State>()(persist((set, get) => ({
  config: first, origin: clone(first), custom: [], projects: [], compare: [clone(EXAMPLES[0].config), clone(EXAMPLES[4].config)], opt: null, navOpen: true, toast: null,
  setConfig: config => set({ config }),
  patch: p => set(s => ({ config: { ...s.config, ...p } })),
  load: c => set({ config: clone(c), origin: clone(c) }),
  restore: () => set(s => ({ config: clone(s.origin) })),
  addMaterial: m => set(s => ({ custom: [...s.custom.filter(x => x.id !== m.id), m] })),
  removeMaterial: id => set(s => ({ custom: s.custom.filter(m => m.id !== id) })),
  save: (peakC, massKg) => {
    const { config, projects } = get(), i = projects.findIndex(p => p.id === config.id)
    const isExample = config.id.startsWith('ex-')
    const c = isExample || i < 0 ? { ...clone(config), id: isExample ? crypto.randomUUID() : config.id } : clone(config)
    const row: Saved = { id: c.id, config: c, savedAt: new Date().toISOString(), peakC, massKg }
    set({ config: c, origin: clone(c), projects: [row, ...projects.filter(p => p.id !== c.id)] })
    get().say(`Saved "${c.name}"`)
  },
  updateProjects: projects => set({ projects }),
  setCompare: compare => set({ compare: compare.slice(0, 4) }),
  setOpt: opt => set({ opt }),
  setNav: navOpen => set({ navOpen }),
  say: (text, undo) => set({ toast: { text, undo } }),
  hush: () => set({ toast: null }),
}), {
  name: 'thermoforge-v1',
  partialize: s => ({ config: s.config, origin: s.origin, custom: s.custom, projects: s.projects, compare: s.compare, navOpen: s.navOpen }),
  // stored data is re-validated so a corrupt entry can never crash the app
  merge: (p, cur) => {
    const v = (p ?? {}) as Partial<State>
    let custom: Material[] = []
    try { custom = (v.custom ?? []).map(cleanMaterial) } catch { custom = [] }
    const mats = { ...LIB_MAP, ...toMap(custom) }
    const ok = (c: unknown): c is SimulationConfig => { try { return !!c && validateConfig(c as SimulationConfig, mats).length === 0 } catch { return false } }
    return { ...cur, custom, config: ok(v.config) ? v.config : cur.config, origin: ok(v.origin) ? v.origin : cur.origin, projects: (v.projects ?? []).filter(x => ok(x?.config)), compare: (v.compare ?? []).filter(ok).length >= 1 ? (v.compare ?? []).filter(ok) : cur.compare, navOpen: v.navOpen ?? true }
  },
}))
let cacheKey: Material[] | null = null, cacheMap: MaterialMap = LIB_MAP
export function materialMap(custom: Material[]): MaterialMap { if (custom !== cacheKey) { cacheKey = custom; cacheMap = { ...LIB_MAP, ...toMap(custom) } } return cacheMap }
export const useMats = () => materialMap(useStore(s => s.custom))
export const go = (p: Page) => { location.hash = '#/' + p }
