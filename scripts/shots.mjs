import { chromium } from '@playwright/test'
const [,, W = '1600', H = '900', out = '/tmp/shots', only] = process.argv
import { mkdirSync } from 'node:fs'; mkdirSync(out, { recursive: true })
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
const p = await b.newPage({ viewport: { width: +W, height: +H } })
p.on('console', m => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 300))); p.on('pageerror', e => console.log('PAGEERROR', e.message))
for (const k of (only ? only.split(',') : ['overview', 'studio', 'materials', 'forge', 'optimize', 'compare', 'impact', 'projects', 'science'])) {
  await p.goto('http://localhost:4173/#/' + k); await p.waitForTimeout(k === 'studio' ? 6000 : 2500)
  if (k === 'optimize') { await p.click('[data-testid=run-opt]'); await p.waitForSelector('[data-testid=reason]', { timeout: 90000 }); await p.waitForTimeout(400) }
  await p.screenshot({ path: `${out}/${k}.png` }); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) console.log(k, 'overflow', o)
}
await b.close()
