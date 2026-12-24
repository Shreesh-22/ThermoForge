import type { MaterialMap, Resolution, SimulationConfig, SimulationResult } from '../engine/types'
import { propagate, simulate, sweepH, sweepThickness, type Sweep, type Uncertainty } from '../engine/simulate'
import { optimize, type OptimizationConfig, type OptimizationResult, type Progress } from '../engine/optimize'

export type Task =
  | { kind: 'simulate'; config: SimulationConfig; mats: MaterialMap; resolution: Resolution }
  | { kind: 'many'; configs: SimulationConfig[]; mats: MaterialMap; resolution: Resolution; uncertainty: boolean }
  | { kind: 'uncertainty'; config: SimulationConfig; mats: MaterialMap }
  | { kind: 'sweeps'; config: SimulationConfig; mats: MaterialMap; layerId: string }
  | { kind: 'optimize'; config: SimulationConfig; mats: MaterialMap; options: OptimizationConfig }
export type Out = {
  simulate: SimulationResult
  many: { results: SimulationResult[]; uncertainty: Uncertainty[] | null }
  uncertainty: Uncertainty
  sweeps: { thickness: Sweep; h: Sweep }
  optimize: OptimizationResult
}
export type ProgressMsg = Parameters<Progress>[0]
export type Msg = { id: number; ok: true; data: unknown } | { id: number; ok: false; error: string } | { id: number; progress: ProgressMsg }

export function handle({ id, task }: { id: number; task: Task }, post: (m: Msg) => void) {
  try { post({ id, ok: true, data: run(task, p => post({ id, progress: p })) }) }
  catch (e) { post({ id, ok: false, error: e instanceof Error ? e.message : 'The calculation failed.' }) }
}
function run(t: Task, onProgress: Progress): unknown {
  switch (t.kind) {
    case 'simulate': return simulate(t.config, t.mats, { resolution: t.resolution })
    case 'many': return { results: t.configs.map(c => simulate(c, t.mats, { resolution: t.resolution })), uncertainty: t.uncertainty ? t.configs.map(c => propagate(c, t.mats)) : null }
    case 'uncertainty': return propagate(t.config, t.mats)
    case 'sweeps': return { thickness: sweepThickness(t.config, t.mats, t.layerId), h: sweepH(t.config, t.mats) }
    case 'optimize': return optimize(t.config, t.mats, t.options, onProgress)
  }
}
