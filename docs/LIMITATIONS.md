# Limitations

Please read this before using a number from ThermoForge for anything that matters.

## The model

- **Steady state only.** No warm-up, throttling or power bursts. Transient simulation was left out on purpose, because several materials have no verified specific heat.
- **No fluid dynamics.** The coolant is one uniform coefficient. Channel shape, pressure drop, flow imbalance and the coolant warming along the plate are not modeled.
- **Constant properties.** Silicon and diamond conduct less when hot, so real peaks would be somewhat higher.
- **Simple shapes.** Flat, centred rectangles. No fins, bolts, curved lids, voids, warpage or ageing.
- **Insulated edges and board.** A little heat really leaves that way.

## The data

- Joint resistance is often the least certain input. Several defaults are assumptions, and each says so.
- Most values are for room temperature, and some come from a single supplier.
- Prices cover raw copper, aluminum and indium only, not finished parts.
- Embodied carbon covers primary copper and aluminum only.
- Some sources were read only as excerpts. [MATERIAL_SOURCES.md](MATERIAL_SOURCES.md) marks which.

## The optimizer

- It chooses only from the materials and thicknesses it is given.
- When the search space is larger than the budget, the answer is the best found, not a proven optimum.
- It knows nothing about stress, thermal expansion mismatch, corrosion, wetting or supply. Thin copper and indium joints would all need those checks.
- Designs land close to their limits. In the demo, the winner meets 85 °C in only 53% of uncertainty samples. Set a tighter limit if you need margin.

## Impact Analysis

These are scenarios, not forecasts. The link between coolant temperature and cooling energy is a percentage you supply.

## Validation

The equations are checked. The predictions are not. No physical assembly has been measured.
