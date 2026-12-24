import { expect, test, type Page } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'

const errors: string[] = []
test.beforeEach(({ page }) => { errors.length = 0; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text())) })
test.afterEach(() => expect(errors).toEqual([]))
const peak = async (p: Page) => { await expect(p.getByTestId('status')).toContainText(/Converged|closed form/, { timeout: 20000 }); return parseFloat(await p.getByTestId('peak').innerText()) }

test('configure, solve, inspect', async ({ page }) => {
  await page.goto('/#/studio')
  const a = await peak(page); expect(a).toBeCloseTo(92.9, 0)
  await page.getByLabel('Heat dissipation', { exact: true }).fill('350')
  await expect.poll(async () => peak(page)).toBeCloseTo(66.4, 0) // linear model: 40 + 52.9 / 2
  await page.getByLabel('Heat dissipation', { exact: true }).fill('700')
  await page.getByLabel('Die interface material').selectOption('indium')
  await expect.poll(async () => peak(page)).toBeLessThan(a - 4)
  await expect(page.locator('.likely')).not.toContainText('92.0 to 98.7') // never beside a different design's reading
  await expect(page.locator('.likely')).toContainText('Likely', { timeout: 15000 })
  await page.getByRole('button', { name: 'Restore' }).click()
  await expect.poll(async () => peak(page)).toBeCloseTo(a, 1)
  for (const t of ['Resistance by layer', 'Power', 'Thickness', 'Coolant film', 'Uncertainty']) { await page.getByRole('tab', { name: t, exact: true }).click(); await expect(page.locator('.dock-body svg, .dock-body .brow').first()).toBeVisible({ timeout: 20000 }) }
  for (const b of ['Explode', 'Section', 'Heat flow', 'Isotherms', 'Labels']) await page.getByRole('button', { name: b, exact: true }).click()
  await page.getByRole('radio', { name: 'Material' }).click(); await page.getByRole('button', { name: 'Reset camera' }).click()
  await page.getByRole('radio', { name: 'Temperature' }).click()
  const box = (await page.locator('.viewport canvas').boundingBox())!; await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await expect(page.locator('.tip3d')).toContainText('°C')
  await page.getByRole('radio', { name: '1D series' }).click(); await expect.poll(async () => peak(page)).toBeGreaterThan(110)
})
test('add, reorder, hide and remove layers with undo', async ({ page }) => {
  await page.goto('/#/studio'); const a = await peak(page), n = page.locator('.layer')
  await expect(n).toHaveCount(5); await page.getByRole('button', { name: 'Add layer' }).click(); await expect(n).toHaveCount(6); await peak(page)
  await page.getByRole('button', { name: 'Toward chip' }).click(); await expect(n.nth(1)).toContainText('Layer 6'); await peak(page)
  await page.getByRole('button', { name: 'Hide Layer 6' }).click(); await page.getByRole('button', { name: 'Show Layer 6' }).click()
  await page.getByRole('button', { name: 'Remove', exact: true }).click(); await expect(n).toHaveCount(5); await expect.poll(async () => peak(page)).toBeCloseTo(a, 1)
  await page.getByRole('button', { name: 'Undo' }).click(); await expect(n).toHaveCount(6)
})
test('invalid input is explained and never solved', async ({ page }) => {
  await page.goto('/#/studio'); const a = await peak(page), f = page.getByLabel('Heat dissipation', { exact: true })
  for (const v of ['-50', 'abc', '', '99999']) { await f.fill(v); await expect(page.locator('.num-field.bad small').first()).toBeVisible() }
  expect(await peak(page)).toBeCloseTo(a, 1)
  await page.getByLabel('Source width', { exact: true }).fill('60') // valid number, impossible geometry
  await expect(page.locator('.vp-issues')).toContainText('must fit inside'); await expect(page.getByTestId('peak')).toHaveCount(0)
})
test('optimize, load, compare', async ({ page }) => {
  await page.goto('/#/optimize'); await page.getByTestId('run-opt').click()
  await expect(page.getByRole('progressbar')).toBeVisible(); await expect(page.getByTestId('reason')).toBeVisible({ timeout: 90000 })
  await expect(page.getByTestId('reason')).toContainText('falls'); await expect(page.getByTestId('opt-diag')).toContainText('feasible')
  await page.getByRole('button', { name: 'Compare with baseline' }).click()
  await expect(page.getByTestId('cmp-peak-1')).toBeVisible({ timeout: 30000 })
  const b = parseFloat(await page.getByTestId('cmp-peak-0').innerText()), o = parseFloat(await page.getByTestId('cmp-peak-1').innerText()); expect(o).toBeLessThan(b); expect(o).toBeLessThanOrEqual(85)
  await page.getByLabel(/^Heat dissipation/).uncheck(); await expect(page.locator('.mismatch')).toHaveCount(0)
  await page.getByRole('button', { name: 'Add swap' }).click(); await expect(page.getByTestId('cmp-peak-2')).toBeVisible({ timeout: 30000 })
  await page.getByRole('button', { name: /Open .*optimized in Studio/ }).click(); expect(await peak(page)).toBeCloseTo(o, 1)
})
test('mismatched conditions are called out', async ({ page }) => {
  await page.goto('/#/studio'); await peak(page); await page.getByLabel('Heat dissipation', { exact: true }).fill('500'); await peak(page); await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.cmp-col').first()).toBeVisible({ timeout: 30000 }); await page.getByLabel(/^Heat dissipation/).uncheck(); await expect(page.locator('.mismatch')).toContainText('heat dissipation')
})
test('impossible limits give a clear answer', async ({ page }) => {
  await page.goto('/#/optimize'); await page.getByLabel('Peak temperature', { exact: true }).fill('45'); await page.getByLabel('Evaluation budget').fill('200'); await page.getByTestId('run-opt').click(); await expect(page.getByText('No candidate satisfied every constraint').first()).toBeVisible({ timeout: 60000 })
})
test('materials: search, filter, detail, custom', async ({ page }) => {
  await page.goto('/#/materials'); const r = page.locator('tbody tr'); await expect(r).toHaveCount(15)
  await page.getByLabel('Search materials').fill('diamond'); await expect(r).toHaveCount(3); await page.getByLabel('Search materials').fill('')
  await page.getByLabel('Electrical insulators only').check(); await expect(r).toHaveCount(5); await page.getByLabel('Electrical insulators only').uncheck()
  await page.getByRole('button', { name: 'Copper C11000' }).click(); await expect(page.getByRole('dialog')).toContainText('DigiKey', { ignoreCase: true }).catch(() => expect(page.getByRole('dialog')).toContainText('Thermal Conductivity')); await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Add material' }).click(); await page.getByLabel('Name').fill('Test foam'); await page.getByRole('dialog').getByRole('button', { name: 'Add material' }).click(); await expect(r).toHaveCount(16)
  await page.getByLabel('Select Copper C11000').check(); await page.getByLabel('Select Test foam').check(); await page.getByRole('button', { name: /side by side/ }).click(); await expect(page.getByRole('dialog')).toContainText('Conductivity per density')
})
test('forge a composite and test it in the Studio', async ({ page }) => {
  await page.goto('/#/forge'); const k = page.getByTestId('forge-k'); await expect(k).toContainText('657')
  await page.getByRole('radio', { name: /^Maxwell/ }).check(); await expect(k).toContainText('827')
  await page.getByRole('button', { name: 'Use this value' }).click(); await expect(k).toContainText('223')
  await page.getByRole('button', { name: 'Save and test in Studio' }).click(); await peak(page); await expect(page.locator('.warns')).toContainText('predicted composite')
})
test('impact claims nothing until a relationship is chosen', async ({ page }) => {
  await page.goto('/#/impact'); await expect(page.getByTestId('it-energy')).toContainText('61.3 million'); await expect(page.getByText('no saving is claimed')).toBeVisible(); await expect(page.getByText('Scenario result')).toHaveCount(0)
  await page.getByRole('radio', { name: 'Warmer coolant' }).click(); await expect(page.getByText('Scenario result')).toBeVisible(); await expect(page.locator('.statement')).toContainText('your assumption')
})
test('save, reload, rename, duplicate, export, import, delete', async ({ page }) => {
  await page.goto('/#/studio'); await peak(page); await page.locator('header.bar').getByLabel('Project name').fill('E2E design'); await page.getByRole('button', { name: 'Save', exact: true }).click(); await page.reload(); expect(await peak(page)).toBeCloseTo(92.9, 0)
  await page.goto('/#/projects'); const rows = page.locator('.proj'); await expect(rows).toHaveCount(1); await rows.getByLabel('Project name').fill('Renamed'); await page.getByRole('button', { name: 'Duplicate' }).click(); await expect(rows).toHaveCount(2)
  const get = async (n: string) => { const [d] = await Promise.all([page.waitForEvent('download'), rows.last().getByRole('button', { name: n, exact: true }).click()]); return { name: d.suggestedFilename(), path: await d.path() } }
  const js = await get('JSON'); const json = readFileSync(js.path, 'utf8'); expect(JSON.parse(json).format).toBe('thermoforge-project')
  const csv = await get('CSV'); expect(readFileSync(csv.path, 'utf8')).toContain('Peak temperature'); const pdf = await get('PDF report'); const b = readFileSync(pdf.path); expect(b.subarray(0, 5).toString()).toBe('%PDF-'); writeFileSync('/tmp/thermoforge-report.pdf', b)
  await page.getByTestId('import').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(json) }); await expect(rows).toHaveCount(3)
  await page.getByTestId('import').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"thermoforge-project","version":1,"config":{"layers":[{}]}}') }); await expect(page.getByRole('alert')).toBeVisible(); await expect(rows).toHaveCount(3)
  await rows.first().getByRole('button', { name: 'Delete' }).click(); await expect(rows).toHaveCount(2); await page.getByRole('button', { name: 'Undo' }).click(); await expect(rows).toHaveCount(3)
})
test('corrupt storage does not break the app', async ({ page }) => {
  await page.goto('/'); await page.evaluate(() => localStorage.setItem('thermoforge-v1', JSON.stringify({ state: { config: { layers: 'x' }, projects: [{}, null], compare: [1], custom: [{}] }, version: 0 }))); await page.reload(); await page.goto('/#/studio'); expect(await peak(page)).toBeCloseTo(92.9, 0)
})
test('every page fits desktop and phone widths and has labeled controls', async ({ page }) => {
  for (const [w, h] of [[1366, 768], [390, 844]]) { await page.setViewportSize({ width: w, height: h }); for (const k of ['overview', 'studio', 'materials', 'forge', 'optimize', 'compare', 'impact', 'projects', 'science']) { await page.goto('/#/' + k); await page.waitForTimeout(500)
    const r = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, bad: [...document.querySelectorAll('button,input,select')].filter(e => { const x = e as HTMLInputElement; return !(x.getAttribute('aria-label') || x.textContent?.trim() || x.labels?.length || x.hidden || x.title) }).map(e => e.outerHTML.slice(0, 90)) })); expect(r, `${k} at ${w}`).toEqual({ over: 0, bad: [] }) } }
})
