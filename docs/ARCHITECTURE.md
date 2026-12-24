# Architecture

![Architecture](../submission/assets/architecture.png)

Everything runs in the browser. There is no backend, so there is no server to trust with a design and nothing to keep running after the competition.

| Folder | Holds | Depends on |
|---|---|---|
| `src/engine` | Physics, composites, optimizer, impact arithmetic. Plain TypeScript with no React. | nothing |
| `src/data` | Materials, sources, examples, benchmark results | `engine` types |
| `src/workers` | Runs engine tasks off the main thread, with a fallback if workers are blocked | `engine` |
| `src/state` | Active design, saved projects, live solve loop | `engine`, `workers` |
| `src/components`, `src/pages` | Everything you see | all of the above |

## Life of an edit

1. A slider changes the active configuration in the store.
2. `useSolve` checks it. Bad input stops here and is explained on screen.
3. A worker solves the medium grid and the view updates. After a 280 ms pause it solves the fine grid.
4. Answers to superseded edits are dropped, and a result that did not converge is never drawn.
5. The 3D view colors each vertex from the solved field. Nothing is animated or invented.

Three separate workers handle live solves, background analysis and optimization, so a long search never blocks the sliders.

## Decisions

- **3D instead of 2D.** Quarter symmetry and a column preconditioner made a full 3D conduction solve fast enough to run live, and it can be checked against a published 3D solution.
- **Lumped coolant.** One heat transfer coefficient stands in for the flow. Simulating the flow properly is a different product.
- **Hand-written charts and CSS** instead of Recharts and Tailwind, to keep the bundle small and the charts specific to this data.
- **No language model.** The explanations are rules applied to computed numbers. The app works fully offline once loaded.

## Safety

A content security policy blocks outside scripts and connections. Imported projects are rebuilt field by field, checked against physical limits and stripped of markup. CSV cells that could run as formulas are escaped. Stored data is re-checked on every load. No secrets are used.
