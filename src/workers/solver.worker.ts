import { handle } from './tasks'
self.onmessage = (e: MessageEvent) => handle(e.data, m => (self as unknown as Worker).postMessage(m))
