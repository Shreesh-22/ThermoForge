import { useEffect, useRef, useState } from 'react'
import type { MaterialMap, SimulationConfig, SimulationResult } from '../engine/types'
import type { Sweep, Uncertainty } from '../engine/simulate'
import { validateConfig } from '../engine/validate'
import { background, live } from '../workers/client'

export type Status = 'solving' | 'refining' | 'done' | 'invalid' | 'failed'
/** Medium grid while the user is editing, fine grid once they pause. Stale answers are dropped. */
export function useSolve(config: SimulationConfig, mats: MaterialMap) {
  const [result, setResult] = useState<SimulationResult | null>(null)
  const [status, setStatus] = useState<Status>('solving')
  const [issues, setIssues] = useState<string[]>([])
  const run = useRef(0)
  const busy = useRef(false)
  const next = useRef<(() => void) | null>(null)
  useEffect(() => {
    const id = ++run.current
    const bad = validateConfig(config, mats)
    setIssues(bad)
    if (bad.length) { setStatus('invalid'); return }
    const fail = (e: Error) => { if (id === run.current) { setIssues([e.message]); setStatus('failed') } }
    const quick = () => {
      if (id !== run.current) return
      busy.current = true; setStatus('solving')
      live.run({ kind: 'simulate', config, mats, resolution: 'medium' }).then(r => {
        if (id === run.current) { if (r.convergence.converged) { setResult(r); setStatus('refining') } }
      }, fail).finally(() => { busy.current = false; const n = next.current; next.current = null; n?.() })
    }
    if (busy.current) next.current = quick; else quick()
    const t = setTimeout(() => {
      if (id !== run.current) return
      live.run({ kind: 'simulate', config, mats, resolution: 'fine' }).then(r => {
        if (id !== run.current) return
        if (r.convergence.converged) { setResult(r); setStatus('done') } else { setIssues([r.warnings[0].text]); setStatus('failed') }
      }, fail)
    }, 280)
    return () => clearTimeout(t)
  }, [config, mats])
  return { result, status, issues }
}
export function useAnalysis(config: SimulationConfig, mats: MaterialMap, layerId: string, enabled: boolean) {
  const [uncFor, setUnc] = useState<{ c: SimulationConfig; u: Uncertainty } | null>(null)
  const [sweeps, setSweeps] = useState<{ thickness: Sweep; h: Sweep } | null>(null)
  useEffect(() => {
    if (!enabled) return
    let on = true
    const t = setTimeout(() => { background.run({ kind: 'uncertainty', config, mats }).then(u => on && setUnc({ c: config, u }), () => {}) }, 500)
    return () => { on = false; clearTimeout(t) }
  }, [config, mats, enabled])
  useEffect(() => {
    if (!enabled) return
    let on = true
    const t = setTimeout(() => { background.run({ kind: 'sweeps', config, mats, layerId }).then(s => on && setSweeps(s), () => {}) }, 350)
    return () => { on = false; clearTimeout(t) }
  }, [config, mats, layerId, enabled])
  // a range computed for an earlier design must never sit beside the current reading
  return { unc: uncFor?.c === config ? uncFor.u : null, sweeps }
}
