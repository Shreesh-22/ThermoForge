import SolverWorker from './solver.worker?worker&inline'
import { handle, type Msg, type Out, type ProgressMsg, type Task } from './tasks'

type Pending = { resolve: (v: never) => void; reject: (e: Error) => void; onProgress?: (p: ProgressMsg) => void }
class Pool {
  private w: Worker | null = null
  private dead = false
  private n = 0
  private pending = new Map<number, Pending>()
  private start() {
    if (this.w || this.dead) return
    try {
      this.w = new SolverWorker()
      this.w.onmessage = (e: MessageEvent<Msg>) => this.receive(e.data)
      this.w.onerror = () => { this.dead = true; this.w = null; this.pending.forEach(p => p.reject(new Error('The solver worker stopped. Run the calculation again.'))); this.pending.clear() }
    } catch { this.dead = true }
  }
  private receive = (m: Msg) => {
    const p = this.pending.get(m.id); if (!p) return
    if ('progress' in m) { p.onProgress?.(m.progress); return }
    this.pending.delete(m.id)
    if (m.ok) p.resolve(m.data as never); else p.reject(new Error(m.error))
  }
  run<K extends Task['kind']>(task: Extract<Task, { kind: K }>, onProgress?: (p: ProgressMsg) => void): Promise<Out[K]> {
    this.start()
    const id = ++this.n
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as never, reject, onProgress })
      if (this.w) this.w.postMessage({ id, task })
      else setTimeout(() => handle({ id, task }, this.receive), 0) // browsers without workers still get answers
    })
  }
  cancel() { this.w?.terminate(); this.w = null; this.pending.forEach(p => p.reject(new Error('Cancelled'))); this.pending.clear() }
}
export const live = new Pool()
export const background = new Pool()
export const optimizerPool = new Pool()
