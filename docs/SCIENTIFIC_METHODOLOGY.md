# Scientific methodology

The app's Scientific Method page covers the same ground with diagrams. References are in [MATERIAL_SOURCES.md](MATERIAL_SOURCES.md).

## Governing equation

Steady conduction with constant, possibly anisotropic conductivity and no heat generated inside the layers:

$$\frac{\partial}{\partial x}\left(k_{xy}\frac{\partial T}{\partial x}\right)+\frac{\partial}{\partial y}\left(k_{xy}\frac{\partial T}{\partial y}\right)+\frac{\partial}{\partial z}\left(k_{z}\frac{\partial T}{\partial z}\right)=0$$

## Boundary conditions

- **Chip face:** uniform flux Q/A over the source, with an optional central hotspot holding a chosen share of the power.
- **Coolant face:** q = h (T − T_coolant), with h referred to the flat base area.
- **Joints:** a temperature jump of q R″, where R″ is in m²·K/W. Total joint resistance is R″/A in K/W.
- **Everything else:** insulated.

## 1D model and the bracket

R_layer = L/(kA), R_joint = R″/A, R_film = 1/(hA), and T_source = T_coolant + Q ΣR.

Confining heat to the source footprint gives an upper limit on the mean source temperature. Letting it fill each layer perfectly gives a lower one. For uniform heating the 3D mean must fall between them. The app shows this check beside each result.

## 3D solver

Finite volumes on a quarter domain, with cells clustered at the source and layer edges. Face conductances use the series resistance of both half cells plus any joint. The system is symmetric and positive definite, and is solved by conjugate gradients. The preconditioner solves each vertical column exactly, which removes the stiffness from micrometre-thin layers. The stopping rule is a relative residual of 10⁻⁸.

## Composites

- Series and parallel bounds, for perfectly bonded phases.
- Maxwell: isolated spheres, perfect bond.
- Hasselman–Johnson: Maxwell plus a finite interface conductance.
- Laminate: parallel bound in plane, series bound through the thickness.
- Density by rule of mixtures. Specific heat weighted by mass.

Above about 30% filler the sphere models are only indicative.

## Optimizer

Each free layer has a list of allowed material and thickness pairs. If all combinations fit the budget, every one is tested. Otherwise a seeded evolutionary search samples them, with tournament selection, uniform crossover, mutation and elitism. Mass, thickness, cost and insulation limits are applied before solving. Survivors are solved in 3D on the coarse grid. The best 12 are solved again on the fine grid and every limit is re-checked. The score is a weighted sum of temperature rise, mass, thickness and cost, each divided by the baseline's value.

## Uncertainty

200 seeded samples. Conductivity is drawn uniformly across each material's range, joint resistance log-uniformly from half to double, and h within ±20%. Compared designs share the same draws. This covers uncertain inputs, not errors in the model itself.
