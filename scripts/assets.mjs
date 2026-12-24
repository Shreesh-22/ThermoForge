/** Makes screenshots, cover, thumbnail, logo and the architecture diagram. Needs the preview (:4173) and vite dev (:5174) servers. */
import { chromium } from '@playwright/test'
import { copyFileSync, readFileSync } from 'node:fs'
const A = 'submission/assets'
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars'] })
const page = async (w, h, dsf = 2) => (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf })).newPage()
const APP = 'http://localhost:4173/#/'
const p = await page(1600, 900, 1.5)
await p.goto(APP + 'studio'); await p.waitForSelector('[data-testid=peak]'); await p.waitForTimeout(6000); await p.screenshot({ path: `${A}/studio.png` })
await p.getByRole('button', { name: 'Explode' }).click(); await p.getByRole('tab', { name: 'Resistance by layer' }).click(); await p.waitForTimeout(6000); await p.screenshot({ path: `${A}/studio-exploded.png` })
for (const k of ['overview', 'forge', 'materials']) { await p.goto(APP + k); await p.waitForTimeout(3500); await p.screenshot({ path: `${A}/${k}.png` }) }
await p.goto(APP + 'optimize'); await p.getByTestId('run-opt').click(); await p.waitForSelector('[data-testid=reason]', { timeout: 120000 }); await p.waitForTimeout(800); await p.screenshot({ path: `${A}/optimization.png` })
await p.getByRole('button', { name: 'Compare with baseline' }).click(); await p.waitForSelector('[data-testid=cmp-peak-1]', { timeout: 60000 }); await p.waitForTimeout(800); await p.screenshot({ path: `${A}/comparison.png` })
await p.goto(APP + 'impact'); await p.waitForTimeout(2500); await p.getByRole('radio', { name: 'Warmer coolant' }).click(); await p.waitForTimeout(800); await p.screenshot({ path: `${A}/impact.png` })
await p.goto(APP + 'science'); await p.waitForSelector('#validation'); await p.waitForTimeout(500); await p.evaluate(() => document.getElementById('validation').scrollIntoView()); await p.waitForTimeout(600); await p.screenshot({ path: `${A}/methodology.png` })
// cover and thumbnail: the optimized stack, solved by the engine
const film = async (w, h, dsf, state, path) => { const q = await page(w, h, dsf); await q.goto('http://localhost:5174/video/film.html'); await q.waitForTimeout(2500); await q.evaluate(s => window.__film(s), { shot: 'close', power: 700, exploded: false, hud: 0, title: 1, az: 0.42, el: 0.46, ty: 1.2, ...state }); await q.waitForTimeout(4000); await q.screenshot({ path }) }
await film(1440, 810, 4 / 3, { dist: 18 }, `${A}/cover.png`)
await film(1500, 1000, 1, { dist: 24 }, `${A}/thumbnail.png`)
await film(1280, 720, 1.5, { dist: 20 }, 'submission/video/ThermoForge_Thumbnail.png')
const svg = readFileSync('public/logo.svg', 'utf8'); copyFileSync('public/logo.svg', `${A}/logo.svg`)
const l = await page(512, 512, 2); await l.setContent(`<body style="margin:0;background:transparent">${svg.replace('<svg ', '<svg width="512" height="512" ')}</body>`); await l.screenshot({ path: `${A}/logo.png`, omitBackground: true })
const d = await page(1500, 860, 2); await d.setContent(readFileSync('scripts/architecture.html', 'utf8')); await d.waitForTimeout(300); await d.screenshot({ path: `${A}/architecture.png` })
await b.close()
