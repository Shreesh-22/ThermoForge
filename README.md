<img src="public/logo.svg" width="64" alt="">

# ThermoForge

**Engineer the materials that cool the future of AI.**

ThermoForge is a thermal materials lab that runs in your browser. You stack up the layers that sit between a hot chip and its coolant, and it solves how heat moves through them in 3D. Then it searches for a better stack.

![Simulation Studio](submission/assets/studio.png)

## Try it

```bash
npm install
npm run dev        # http://localhost:5173
```

Node 20 or newer. There is no server, account or API key.

```bash
npm test           # physics, optimizer, data and import tests
npx playwright install chromium && npm run test:e2e
npm run validate   # re-runs the benchmarks and rewrites docs/VALIDATION_REPORT.md
npm run build      # static site in dist/
```

Pushing to `main` on GitHub runs the tests and publishes to GitHub Pages, once Pages is set to "GitHub Actions" in the repository settings.

## What it does

- **Simulation Studio.** Edit the chip, the coolant and every layer. A 3D finite-volume solver updates the temperature field as you go. Slice it, explode it, or hover to read a temperature.
- **AI Optimization.** Tests thousands of material and thickness combinations against your limits, using the same solver. It is numerical search. No language model is involved.
- **Comparison Lab.** Two to four designs on one temperature scale, with a warning if their conditions differ.
- **Material Forge.** Predicts composite properties, including the imperfect bond that often ruins them, and can calibrate that bond from a measurement.
- **Materials Library.** 15 materials, each value linked to its source.
- **Impact Analysis.** Facility-scale scenarios that claim no saving until you say how your cooling plant responds.
- **Projects & Reports.** Save locally, then export JSON, CSV or a PDF report.

## One worked result

A 700 W accelerator on an 814 mm² die (published), under a cooling stack we made up, with 40 °C coolant:

| | Peak | Mass | Thickness | Likely range |
|---|---|---|---|---|
| Copper and grease | 92.9 °C | 286 g | 6.90 mm | 92.0 to 98.7 °C |
| Optimized: indium joints, thinner copper | 84.3 °C | 131 g | 3.38 mm | 81.2 to 89.4 °C |

The optimized design meets the 85 °C limit on nominal properties. Once uncertainty is included it does so in 53% of samples, though it beats the baseline in all of them. A real project would ask for more margin.

## How far to trust it

The solver matches a published analytical solution for peak temperature within 0.25% on its fine grid. That shows the equations are solved correctly. It does not show that a real assembly behaves this way, because nothing here has been tested on hardware. See [Limitations](docs/LIMITATIONS.md).

## Documentation

[Product requirements](docs/PRD.md) · [Architecture](docs/ARCHITECTURE.md) · [Scientific method](docs/SCIENTIFIC_METHODOLOGY.md) · [Material sources](docs/MATERIAL_SOURCES.md) · [Validation report](docs/VALIDATION_REPORT.md) · [Limitations](docs/LIMITATIONS.md) · [Devpost text](docs/DEVPOST_SUBMISSION.md) · [Demo script](docs/DEMO_SCRIPT.md) · [Storyboard](docs/DEMO_STORYBOARD.md)

## Credits

Built with React, Three.js, React Three Fiber, Zustand, jsPDF and Vite. Type is Geist. Video narration uses an ElevenLabs voice. The software and its documentation were developed with AI assistance from Claude. Data sources are listed in [Material sources](docs/MATERIAL_SOURCES.md). MIT license.
