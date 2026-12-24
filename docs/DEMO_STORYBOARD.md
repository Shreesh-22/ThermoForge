# Demo storyboard

All application footage is the real app. Scenes 1 and 8 use the app's own 3D view with fields solved by its engine. Drawn layer thickness is exaggerated throughout. The optimizer's progress is shown faster or slower than it ran, and its result is unedited.

| Scene | Time | On screen |
|---|---|---|
| 1 | 0:00.0 to 0:16.8 | The 3D stack warms from 0 to 700 W as its real solution updates, then closes up. The ThermoForge name appears. |
| 2 | 0:16.8 to 0:36.6 | Overview, then copper, aluminum and diamond side by side in the Materials Library, then the Studio. |
| 3 | 0:36.6 to 1:01.0 | Load the accelerator, orbit it, raise the power, swap grease for indium, change the joint thickness, pull the stack apart. |
| 4 | 1:01.0 to 1:26.0 | Hover for temperatures, solver details, the peak reading, resistance by layer, then the uncertainty chart. |
| 5 | 1:26.0 to 1:50.4 | Limits, a live optimizer run, then the recommended design. |
| 6 | 1:50.4 to 2:12.2 | Baseline and optimized on one scale, then Impact Analysis before and after choosing a cooling model. |
| 7 | 2:12.2 to 2:32.0 | Copper's sources, the benchmark table, then the stated limits. |
| 8 | 2:32.0 to 2:40.0 | The optimized stack, name and tagline. |

## Rebuilding the video

```bash
npm run build && npm run preview &        # the app on :4173
npx vite --port 5174 &                    # the opening and closing shots
python3 video/timeline.py                 # audio, captions and cue times
node video/capture.mjs                    # films all eight scenes, or pass scene numbers
bash video/assemble.sh                    # joins everything
bash video/recaption.sh                   # only if caption timing changes: redraws captions, then assemble again
```

Needs Python 3 and FFmpeg with libass and libx264. Set `PREVIEW=2` before `capture.mjs` for stills every two seconds.
