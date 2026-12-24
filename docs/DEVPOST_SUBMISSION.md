# Devpost submission

*Paste each section into the matching Devpost field. Lines in [brackets] need you.*

**Project name:** ThermoForge

**Tagline:** Engineer the materials that cool the future of AI.

**Tracks:** Computational Materials Science (primary). Also Nanotechnology & Smart Materials, Sustainable Materials, Advanced Manufacturing.

**Links:** [GitHub repository URL] · [Live demo URL] · [Video URL]

---

## Inspiration

Every time you ask an AI a question, a chip somewhere gets really hot. One of today's accelerators puts out 700 watts from a piece of silicon a little bigger than a postage stamp.

All that heat has to pass through a thin stack of materials before it reaches the coolant, and choosing that stack is harder than it sounds. The best conductors are heavy, expensive, or barely exist outside a lab. The tools that can answer the question properly take training and money. We wanted something a student or a small team could open in a browser and learn from in five minutes.

## The problem

Picking cooling materials means juggling conductivity, thickness, joint quality, weight, cost and supply, all before anyone has built a prototype. The obvious answer is often wrong. A sheet of graphite conducts almost twice as well as copper sideways, but about 26 times worse straight through. A real copper–diamond part tested by Sandia turned out to conduct heat *worse* than plain copper.

## What it does

ThermoForge is a thermal materials lab that runs entirely in your browser.

- **Simulation Studio:** build a stack, and a 3D heat-conduction solver updates the temperatures as you drag. Slice it open, pull it apart, or hover to read any point.
- **AI Optimization:** set limits on temperature, weight and thickness, and it tests thousands of designs with the same physics. This is numerical search, not a language model.
- **Comparison Lab:** designs side by side on one temperature scale, with a warning if the comparison isn't fair.
- **Material Forge:** mix a new composite and see what the physics allows, including the weak bond between particles that so often spoils the result.
- **Materials Library:** 15 materials, with every value linked to where it came from.
- **Impact Analysis:** what a change could mean across a data center, without claiming savings it can't support.

## A real result

We used the published power and die size of an NVIDIA H100 SXM5 (700 W, 814 mm²) with a cooling stack of our own.

| | Starting design | Optimized |
|---|---|---|
| Peak temperature | 92.9 °C | 84.3 °C |
| Mass | 286 g | 131 g |
| Thickness | 6.90 mm | 3.38 mm |

The optimizer didn't reach for anything exotic. It switched both joints from grease to indium and made the copper much thinner. That uses 54% less mass overall, and it still ran 8.6 °C cooler, because the joints were the real bottleneck.

We should also say that it only just clears the 85 °C limit. Once we account for uncertainty in the inputs, it stays under in 53% of samples. The app shows you that too.

## The science

Heat follows Fourier's law. We solve steady conduction in three dimensions, with different conductivity along and through each layer, resistance at every joint, and convection into the coolant. Composite materials use the Maxwell and Hasselman–Johnson models.

To check ourselves, we wrote a second, separate calculation from a published analytical solution. On our finest grid, peak temperature agrees within 0.25%.

## How we built it

TypeScript, React, Three.js and React Three Fiber. The solver uses finite volumes and conjugate gradients, with typed arrays, inside Web Workers. There is no server, no login and no API key. The colors in the 3D view come straight from the solved temperatures.

## Challenges

**Very thin layers.** A 50-micron joint next to a 4-millimetre plate makes the equations painfully stiff. Solving each vertical column exactly, as a preconditioner, is what made it fast enough to run live.

**Trusting the data.** Sources disagree. One study of copper–diamond reports 658 W/m·K and another measured 223. We kept both and built a tool to explain the gap.

**Not overselling.** It would have been easy to turn a cooler chip into a big energy-savings number. That isn't how it works, so the app won't do it unless you say how your cooling plant responds.

## What we're proud of

- A 3D solver that runs live in a browser and holds up against published theory
- 54 engine tests and 12 full browser tests, all passing
- An optimizer whose winners are re-solved on a finer grid and re-checked against every limit
- Saying "unavailable" where we couldn't find a trustworthy number

## Real-world impact

ThermoForge can help a team rule out weak ideas before paying for samples, and help a student see why a joint can matter more than a metal. Using less copper for the same job saves material as well. In our example, the copper parts go from about 1.0 to 0.45 kg CO₂e, using published cradle-to-gate figures. That is a small number per chip and only part of the footprint, since we have no figure for indium.

It's an early computational prototype. Nothing in it has been tested on real hardware, and it doesn't replace validated simulation or measurement.

## What we learned

The metal gets all the attention, but the joints often decide the result. A model that shows its uncertainty is also more useful than one that hides it.

## What's next

- Compare predictions with a real test rig
- Conductivity that changes with temperature
- Thermal expansion and stress, so the optimizer knows which joints would crack
- Several chips on one cold plate

## Built with

`typescript` `react` `three.js` `react-three-fiber` `vite` `web-workers` `zustand` `jspdf` `vitest` `playwright` `ffmpeg` `elevenlabs`

## Credits

Material data and references are listed in `docs/MATERIAL_SOURCES.md`, including NIST, USGS, Sandia National Laboratories, the International Copper Association, the International Aluminium Institute, the U.S. Department of Energy and manufacturer datasheets. The analytical benchmark is by Muzychka, Culham and Yovanovich. Video narration was generated with ElevenLabs (elevenlabs.io). Claude, an AI assistant by Anthropic, helped write the code, documentation and video. All other libraries are open source.
