/**
 * Films the real application, frame by frame, at 30 fps. The page clock is stepped 1/30 s per frame, so motion is smooth
 * however slowly the machine draws. Solver work still runs in real time in its worker.
 *   node video/capture.mjs [scene ...]     (npm run preview on :4173 and `npx vite --port 5174` must be running)
 */
import { chromium } from '@playwright/test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
const FPS = 30, OUT = process.env.OUT || 'video/build', APP = 'http://localhost:4173/', FILM = 'http://localhost:5174/video/film.html'
const PREVIEW = process.env.PREVIEW ? +process.env.PREVIEW : 0 // seconds between stills instead of video
mkdirSync(OUT, { recursive: true })
const TL = JSON.parse(readFileSync('video/timeline.json', 'utf8'))
const ease = u => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2)
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars'] })
const CURSOR = `(() => { if (window.__cur) return; const c = document.createElement('div'); c.style.cssText='position:fixed;left:0;top:0;z-index:99999;pointer-events:none;will-change:transform'; c.innerHTML='<svg width="26" height="30" viewBox="0 0 26 30" style="position:absolute;left:-3px;top:-2px;filter:drop-shadow(0 2px 4px #000a)"><path d="M3 2v21l5.6-5 3.7 8.6 3.9-1.7-3.7-8.4 7.6-.6z" fill="#fff" stroke="#0a121e" stroke-width="1.6" stroke-linejoin="round"/></svg><i style="position:absolute;left:-20px;top:-20px;width:40px;height:40px;border-radius:50%;border:3px solid #28D9E8;opacity:0"></i>'; document.documentElement.append(c); const ring=c.querySelector('i'); const r=document.getElementById('root'); r.style.transformOrigin='0 0'; window.__cur=(x,y,k,z,zx,zy,show)=>{ c.style.transform='translate('+x+'px,'+y+'px)'; c.style.opacity=show; ring.style.opacity=k>0?k:0; ring.style.scale=String(1.35-k*0.75); r.style.transform= z===1?'none':'translate('+zx+'px,'+zy+'px) scale('+z+')'; }; })()`

class Shot {
  constructor(n) { this.n = n; this.t = 0; this.c = { x: 900, y: 620, k: 0, z: 1, zx: 0, zy: 0, show: 1 }; this.tracks = []; this.stills = 0 }
  async open(url, size = { width: 1440, height: 738 }, dsf = 4 / 3) {
    this.ctx = await browser.newContext({ viewport: size, deviceScaleFactor: dsf, reducedMotion: 'no-preference' }); this.p = await this.ctx.newPage(); this.film = url === FILM
    this.p.on('pageerror', e => console.log('PAGE', e.message)); await this.p.clock.install({ time: new Date('2026-12-24T12:00:00') })
    await this.p.goto(url); await this.p.waitForTimeout(600)
    for (let i = 0; i < 40; i++) { await this.p.clock.runFor(50); await this.p.waitForTimeout(25) }
    if (!this.film) await this.p.evaluate(CURSOR)
    if (!PREVIEW) { this.tmp = `${OUT}/s${this.n}.part.mp4`; this.ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-vf', `pad=1920:1080:0:0:color=0x060A11,ass=video/build/s${this.n}.ass,format=yuv420p`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-r', String(FPS), '-video_track_timescale', '15360', this.tmp], { stdio: ['pipe', 'inherit', 'inherit'] }) }
  }
  async settle(ms = 1200) { for (let i = 0; i < ms / 50; i++) { await this.p.clock.runFor(33); await this.p.waitForTimeout(25) } }
  async frame() {
    const c = this.c; for (const tr of this.tracks) tr.step(this.t); this.tracks = this.tracks.filter(x => !x.done)
    if (!this.film) await this.p.evaluate(a => window.__cur(...a), [c.x, c.y, c.k, c.z, c.zx, c.zy, c.show])
    await this.p.clock.runFor(Math.round((this.f0 = (this.f0 || 0) + 1) * 1000 / FPS) - Math.round((this.f0 - 1) * 1000 / FPS))
    if (PREVIEW) { if (this.t >= this.stills * PREVIEW) { this.stills++; await this.p.screenshot({ path: `${OUT}/p${this.n}_${this.t.toFixed(1).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 80 }) } }
    else { const b = await this.p.screenshot({ type: 'jpeg', quality: 93 }); this.last = b; if (!this.ff.stdin.write(b)) await once(this.ff.stdin, 'drain') }
    this.t += 1 / FPS
  }
  /** Repeats the last frame: used only where nothing on screen moves. */
  async hold(to) { while (this.t < to - 1e-6) { if (PREVIEW) { this.t += 1 / FPS; continue } if (!this.ff.stdin.write(this.last)) await once(this.ff.stdin, 'drain'); this.t += 1 / FPS } }
  async until(to) { while (this.t < to - 1e-6) await this.frame() }
  tween(from, to, dur, set) { const t0 = this.t; this.tracks.push({ done: false, step(t) { const u = Math.min(1, (t - t0) / dur); set(from.map((v, i) => v + (to[i] - v) * ease(u))); if (u >= 1) this.done = true } }) }
  async point(sel, fx = 0.5, fy = 0.5) { const b = typeof sel === 'string' ? await this.p.locator(sel).first().boundingBox() : await sel.boundingBox(); if (!b) throw new Error('no box ' + sel); return [b.x + b.width * fx, b.y + b.height * fy] }
  async go(sel, dur = 0.8, fx, fy) { const q = Array.isArray(sel) ? sel : await this.point(sel, fx, fy); const from = [this.c.x, this.c.y], t0 = this.t; while (this.t < t0 + dur) { const u = ease(Math.min(1, (this.t - t0 + 1 / FPS) / dur)); this.c.x = from[0] + (q[0] - from[0]) * u; this.c.y = from[1] + (q[1] - from[1]) * u + Math.sin(u * Math.PI) * -18; await this.p.mouse.move(this.c.x, this.c.y); await this.frame() } }
  ring() { this.tween([1], [0], 0.45, ([k]) => (this.c.k = k)) }
  async click(sel, dur, fx, fy) { await this.go(sel, dur, fx, fy); this.ring(); await this.p.mouse.down(); await this.frame(); await this.frame(); await this.p.mouse.up(); await this.frame() }
  async drag(dx, dy, dur) { const a = [this.c.x, this.c.y], t0 = this.t; await this.p.mouse.down(); while (this.t < t0 + dur) { const u = ease(Math.min(1, (this.t - t0 + 1 / FPS) / dur)); this.c.x = a[0] + dx * u; this.c.y = a[1] + dy * u; await this.p.mouse.move(this.c.x, this.c.y); await this.frame() } await this.p.mouse.up() }
  async select(sel, value, dur) { await this.click(sel, dur); await this.p.locator(sel).first().selectOption(value); await this.frame() }
  /** Eases a CSS zoom of the page so that box `sel` fills the frame. */
  async zoom(sel, pad = 1.15, dur = 1, maxZ = 2.2) {
    const { width: W, height: H } = this.p.viewportSize(), c = this.c; let to = [1, 0, 0]
    if (sel) { const b = await this.p.locator(sel).first().boundingBox(); const x = (b.x - c.zx) / c.z, y = (b.y - c.zy) / c.z, w = b.width / c.z, h = b.height / c.z; const z = Math.min(maxZ, W / (w * pad), H / (h * pad)); to = [z, Math.min(0, Math.max(W - W * z, W / 2 - (x + w / 2) * z)), Math.min(0, Math.max(H - H * z, H / 2 - (y + h / 2) * z))] }
    // the cursor keeps pointing at the same place in the app
    const ax = (c.x - c.zx) / c.z, ay = (c.y - c.zy) / c.z
    this.tween([c.z, c.zx, c.zy], to, dur, ([z, x, y]) => { c.z = z < 1.002 ? 1 : z; c.zx = x; c.zy = y; c.x = ax * z + x; c.y = ay * z + y }); await this.until(this.t + dur + 1 / FPS)
  }
  async close(end) { await this.until(end); if (this.ff) { this.ff.stdin.end(); const [code] = await once(this.ff, 'close'); if (code) throw new Error('ffmpeg ' + code); renameSync(this.tmp, `${OUT}/s${this.n}.mp4`) } await this.ctx.close(); console.log(`scene ${this.n}: ${this.t.toFixed(2)} s`) }
}
/** Scene time at which a phrase is spoken. */
const cue = (n, p) => { const w = TL.scenes[n - 1].words, k = p.split(' '), i = w.findIndex((_, j) => k.every((q, m) => w[j + m]?.[0].replace('…', '') === q)); if (i < 0) throw new Error(`scene ${n}: "${p}" is not in the narration`); return w[i][1] }, len = n => TL.scenes[n - 1].length
const nav = l => `nav[aria-label=Main] a:has-text("${l}")`
const S = {
  async 1() {
    const s = new Shot(1); await s.open(FILM)
    const set = p => s.p.evaluate(x => window.__film(x), p), L = len(1), tEx = cue(1, 'what if')
    await set({ shot: 'open', power: 0, exploded: true, az: 0.35, el: 0.42, dist: 22, ty: 3.2 }); await s.settle(2500)
    while (s.t < L - 1e-6) {
      const t = s.t, pw = 700 * ease(Math.min(1, Math.max(0, (t - 2.0) / 4.4))), q = ease(Math.min(1, Math.max(0, (t - tEx) / 2.2))), ti = ease(Math.min(1, Math.max(0, (t - (L - 1.9)) / 0.8)))
      await set({ power: Math.round(pw / 10) * 10, exploded: t <= tEx, az: 0.35 + t * 0.028, el: 0.42 + 0.06 * q, dist: 22 - 3.2 * q, ty: 3.2 - 1.9 * q, title: ti, hud: 1 - ti }); await s.frame()
    }
    await s.close(L)
  },
  async 2() {
    const s = new Shot(2); await s.open(APP + '#/overview'); s.c.x = 980; s.c.y = 560
    await s.until(1.2); await s.go('.section2d', 1.2, 0.5, 0.86); await s.go('.section2d', 1.1, 0.72, 0.3)
    await s.until(cue(2, 'Because picking') - 0.8); await s.click(nav('Materials Library'), 0.7); await s.settle(300)
    await s.click('input[aria-label="Select Copper C11000"]', 0.7); await s.click('input[aria-label="Select Aluminum 6061-T6"]', 0.5); await s.click('input[aria-label="Select CVD diamond TM180"]', 0.55)
    await s.click('button:has-text("side by side")', 0.6); await s.until(cue(2, 'too heavy,') - 0.2); await s.go('.drawer tbody tr:nth-child(4) td', 0.6, 0.6); await s.until(cue(2, 'too expensive.') - 0.4); await s.go('.drawer tbody tr:nth-child(9) td', 0.6, 0.6)
    await s.until(cue(2, 'ThermoForge lets') - 0.5); await s.click('.drawer button[aria-label=Close]', 0.6); await s.click(nav('Simulation Studio'), 0.7); await s.settle(600); await s.go('.viewport canvas', 1.0, 0.5, 0.45); await s.close(len(2))
  },
  async 3() {
    const s = new Shot(3); await s.open(APP + '#/studio'); await s.p.locator('select[aria-label="Load an example"]').selectOption('copper'); await s.settle(2500); s.c.x = 760; s.c.y = 300
    await s.until(0.3); await s.select('select[aria-label="Load an example"]', 'accelerator', 0.8); await s.until(cue(3, 'The power') - 0.5)
    await s.go('.viewport canvas', 0.7, 0.4, 0.8); await s.drag(110, 6, 1.5); await s.drag(-110, -6, 1.5)
    const q = '.num-field:has(label:text-is("Heat dissipation")) input[type=range]'
    await s.until(cue(3, 'You can change') - 0.1); await s.go(q, 0.8, 700 / 1500); const w = (await s.p.locator(q).boundingBox()).width; await s.until(cue(3, 'Turn up')); s.ring(); await s.drag((w * 300) / 1500, 0, 0.9); await s.until(s.t + 0.15); await s.drag((-w * 300) / 1500, 0, 0.6)
    await s.p.getByLabel('Heat dissipation', { exact: true }).fill('700')
    for (let i = 0; i < 12; i++) { await s.p.locator('aside.left').evaluate(e => { e.scrollTop += 35 }); await s.frame() }
    await s.until(cue(3, 'Swap the') - 0.2); await s.select('select[aria-label="Die interface material"]', 'indium', 0.6)
    const th = '.layer.open .num-field:has(label:text-is("Thickness")) input[type=range]'; await s.until(cue(3, 'Change how') - 0.4); await s.go(th, 0.5, 0.02); s.ring(); await s.drag(110, 0, 1.0); await s.drag(-70, 0, 0.7)
    await s.until(cue(3, 'if you') - 0.4); await s.click('button.toggle:has-text("Explode")', 0.7); await s.until(s.t + 0.9); await s.go('.viewport canvas', 0.8, 0.42, 0.62); await s.go('.viewport canvas', 0.8, 0.48, 0.36); await s.close(len(3))
  },
  async 4() {
    const s = new Shot(4); await s.open(APP + '#/studio'); await s.settle(3000); s.c.x = 760; s.c.y = 330
    await s.go('.viewport canvas', 0.9, 0.45, 0.66); await s.go('.viewport canvas', 1.1, 0.52, 0.4); await s.until(cue(4, 'in three') - 0.6); await s.go('.viewport canvas', 1.0, 0.68, 0.36)
    await s.zoom('.vp-note', 1.5, 0.9, 1.7); await s.until(cue(4, 'Our starting') - 0.7); await s.zoom(null, 1, 0.7)
    await s.go('.peak strong', 0.5, 0.7, 0.8); await s.zoom('.peak', 1.6, 0.9, 2.2); await s.until(cue(4, "So where's") - 0.6); await s.zoom(null, 1, 0.7)
    await s.click('button[role=tab]:has-text("Resistance by layer")', 0.6); await s.zoom('.dock', 1.04, 0.8, 1.8); await s.go('.dock .brow:last-child .bar-t', 0.8, 0.7); await s.until(cue(4, 'And because') - 0.2)
    await s.click('button[role=tab]:has-text("Uncertainty")', 0.6); await s.close(len(4))
  },
  async 5() {
    const s = new Shot(5); await s.open(APP + '#/optimize'); await s.settle(1500); s.c.x = 900; s.c.y = 330
    await s.until(0.8); await s.zoom('.opt > .stack:first-child', 1.05, 0.8, 1.5); await s.until(cue(5, 'how hot,') - 0.5); await s.go('.limit:nth-of-type(1) .num-box', 0.5); await s.go('.limit:nth-of-type(2) .num-box', 0.45); await s.go('.limit:nth-of-type(3) .num-box', 0.45); await s.until(cue(5, 'Then the') - 0.9); await s.zoom(null, 1, 0.6)
    await s.click('[data-testid=run-opt]', 0.6); await s.go('.opt > .stack:nth-child(2) .chart svg, .opt > .stack:nth-child(2) .chart-empty', 1.0, 0.7, 0.3)
    while (!(await s.p.locator('[data-testid=reason]').count()) && s.t < cue(5, "And here's") - 0.1) await s.frame()
    let guard = 0; while (!(await s.p.locator('[data-testid=reason]').count()) && guard++ < 900) { await s.p.clock.runFor(33); await s.p.waitForTimeout(50) }
    await s.until(cue(5, "And here's")); await s.go('.opt .stack:nth-child(3) .strata', 0.7); await s.zoom('.opt > .stack:nth-child(3) .panel', 1.12, 0.9, 1.65); await s.until(cue(5, 'It runs')); await s.go('.delta > div:nth-child(1) em', 0.6); await s.until(cue(5, 'and it') - 0.2); await s.go('.delta > div:nth-child(2) em', 0.6); await s.close(len(5))
  },
  async 6() {
    const s = new Shot(6); await s.open(APP + '#/optimize'); await s.p.locator('[data-testid=run-opt]').click(); for (let i = 0; i < 900 && !(await s.p.locator('[data-testid=reason]').count()); i++) { await s.p.clock.runFor(50); await s.p.waitForTimeout(40) } await s.settle(800); await s.p.locator('button:has-text("Compare with baseline")').click(); await s.settle(4000); s.c.x = 1000; s.c.y = 480
    await s.until(0.6); await s.zoom('.cmp', 1.06, 0.9, 1.35); await s.go('.cmp-col:nth-child(1) .section2d', 0.8, 0.5, 0.85); await s.go('.cmp-col:nth-child(1) .section2d', 1.5, 0.68, 0.25); await s.go('.cmp-peak >> nth=1', 0.9, 0.3)
    await s.until(cue(6, 'So what') - 0.9); await s.zoom(null, 1, 0.6); await s.click(nav('Impact Analysis'), 0.6); await s.settle(1500); await s.go('.impact-out strong', 0.8, 0.7); await s.until(cue(6, 'A cooler') - 0.2)
    await s.go('.statement', 0.6, 0.4); await s.zoom('.impact > .stack:nth-child(2)', 1.05, 0.8, 1.4); await s.until(cue(6, 'until you')); await s.click('button[role=radio]:has-text("Warmer coolant")', 0.6); await s.until(s.t + 0.4); await s.go('.statement', 0.7, 0.5); await s.close(len(6))
  },
  async 7() {
    const s = new Shot(7); await s.open(APP + '#/materials'); await s.settle(400); s.c.x = 760; s.c.y = 300
    await s.until(cue(7, 'Every material') - 0.9); await s.click('button.link:has-text("Copper C11000")', 0.6); await s.until(s.t + 0.2); for (let i = 0; i < 16; i++) { await s.p.locator('.drawer-body').evaluate(e => { e.scrollTop += 34 }); await s.frame() } await s.go('.srcs a', 0.5)
    await s.until(cue(7, 'And we') - 0.2); await s.p.keyboard.press('Escape'); await s.click(nav('Scientific Method'), 0.55); await s.p.waitForSelector('#validation'); await s.settle(200); await s.p.evaluate(() => { document.getElementById('validation').scrollIntoView() }); await s.settle(300); await s.go('#validation tbody tr:nth-child(9) td:last-child', 0.6, 0.3); await s.zoom('#validation .table-wrap', 1.2, 0.8, 1.5)
    await s.until(cue(7, "It's still") - 0.4); await s.zoom(null, 1, 0.5); const d = await s.p.evaluate(() => document.getElementById('limits').getBoundingClientRect().top - 40); const N = 24; let prev = 0; for (let i = 1; i <= N; i++) { const v = Math.round(d * ease(i / N)); await s.p.evaluate(x => { document.querySelector('main').scrollTop += x }, v - prev); prev = v; await s.frame() } await s.zoom('#limits', 1.15, 0.9, 1.45); await s.close(len(7))
  },
  async 8() {
    const s = new Shot(8); await s.open(FILM); const set = p => s.p.evaluate(x => window.__film(x), p), L = len(8)
    await set({ shot: 'close', power: 700, exploded: false, hud: 0, az: 0.2, el: 0.46, dist: 19, ty: 1.2, url: TL.url || '' }); await s.settle(2500)
    while (s.t < L - 1e-6) { const t = s.t; await set({ az: 0.2 + t * 0.045, title: ease(Math.min(1, t / 1.0)) }); await s.frame() } await s.close(L)
  },
}
const want = process.argv.slice(2).map(Number); for (const n of want.length ? want : [1, 2, 3, 4, 5, 6, 7, 8]) { const t = Date.now(); await S[n](); console.log(`  took ${((Date.now() - t) / 1000).toFixed(0)} s`) }
await browser.close()
