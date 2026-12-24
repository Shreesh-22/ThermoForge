/** Writes docs/MATERIAL_SOURCES.md, data/materials.json and examples/*.json from the app's own data, so they cannot drift. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { LIBRARY } from '../src/data/materials'
import { SOURCES } from '../src/data/sources'
import { EXAMPLES } from '../src/data/examples'
import { serialize } from '../src/lib/project'
const EXCERPT = new Set(['digikey', 'copperorg', 'panasonic05', 'cucr', 'epoxy', 'bnepoxy', 'indium2', 'henkel', 'ioffe', 'egrid', 'muzychka03', 'muzychka04', 'nvidia', 'comsol'])
const n = (v: number | null, u = '') => (v === null ? 'unavailable' : `${+v.toPrecision(4)}${u}`)
writeFileSync('docs/MATERIAL_SOURCES.md', `# Material sources

Generated from \`src/data\` by \`npm run docs\`. Sources were checked on 24 December 2026.

Gaps are left as gaps. "Unavailable" means no figure we were willing to cite was found, not that none exists.

## Properties used

| Material | k through / in plane, W/(m·K) | Uncertainty range | Density, kg/m³ | cp, J/(kg·K) | Limit, °C | Price, $/kg | kg CO₂e/kg |
|---|---|---|---|---|---|---|---|
${LIBRARY.map(m => `| ${m.name} | ${m.kz} / ${m.kxy} | ${Math.round(m.kRange[0] * 100)} to ${Math.round(m.kRange[1] * 100)}% | ${m.density} | ${n(m.cp)} | ${n(m.maxTempC)} | ${n(m.costPerKg)} | ${n(m.carbonPerKg)} |`).join('\n')}

## Origin of each value

${LIBRARY.map(m => `### ${m.name}\n\n${m.sources.map(s => `- ${s.property}: [${SOURCES[s.ref].title}](${SOURCES[s.ref].url}), ${SOURCES[s.ref].publisher}, ${SOURCES[s.ref].date}. ${SOURCES[s.ref].note ?? ''}`).join('\n')}\n- Joint resistance: ${m.contactBasis}\n${m.assumptions.map(a => `- Assumption: ${a}`).join('\n')}`).join('\n\n')}

## How each source was read

"Full" means the document or data page itself was opened. "Excerpt" means only an abstract, search extract or page summary was available, so those are the first to re-check.

| Source | Publisher | Read |
|---|---|---|
${Object.values(SOURCES).map(s => `| [${s.title}](${s.url}) | ${s.publisher} | ${EXCERPT.has(s.id) ? 'Excerpt' : 'Full'} |`).join('\n')}

## Two conflicts worth knowing about

- **Copper–diamond.** Sandia measured a commercial part at 223 W/(m·K), below copper. Mańkowski et al. reached 658 W/(m·K) in the lab with chromium. Both are in the library, because choosing only the flattering one would mislead.
- **Indium price.** USGS lists $370/kg in its table and $390/kg in the text of the same chapter. We use the table.
`)
mkdirSync('data', { recursive: true })
writeFileSync('data/materials.json', JSON.stringify({ note: 'Exported from src/data/materials.ts. SI units; contactDefault in m²·K/W.', materials: LIBRARY, sources: SOURCES }, null, 1))
for (const e of EXAMPLES) writeFileSync(`examples/${e.id}.json`, serialize(e.config, []))
