/** All engine quantities are SI (m, W, K, kg) unless the name says otherwise. Temperatures at the API boundary are °C. */
export type Role = 'die' | 'tim' | 'solid'
export type Electrical = 'conductor' | 'semiconductor' | 'insulator'
export type Category = 'Metal' | 'Carbon' | 'Ceramic' | 'Semiconductor' | 'Interface' | 'Composite'

export interface SourceRef { id: string; title: string; publisher: string; date: string; url: string; note?: string }

export interface Material {
  id: string
  name: string
  category: Category
  roles: Role[]
  /** Through-plane conductivity, W/(m·K): the direction heat leaves the chip. */
  kz: number
  /** In-plane conductivity, W/(m·K). Equal to kz for isotropic materials. */
  kxy: number
  /** Plausible multiplicative range on conductivity used for uncertainty propagation, e.g. [0.92, 1.05]. */
  kRange: [number, number]
  density: number
  /** J/(kg·K); null when no verified value was found. Not used by the steady-state solver. */
  cp: number | null
  maxTempC: number | null
  maxTempNote?: string
  electrical: Electrical
  /** Raw-material price in USD/kg; null when no traceable figure exists. */
  costPerKg: number | null
  /** Cradle-to-gate kg CO2e per kg; null when no credible figure was found. */
  carbonPerKg: number | null
  /** Default area-specific contact resistance, m²·K/W, applied at the face toward the chip. */
  contactDefault: number
  contactBasis: string
  minThickness: number
  maxThickness: number
  applications: string
  sources: { property: string; ref: string }[]
  assumptions: string[]
  origin: 'library' | 'custom' | 'forge'
  color: string
  finish: 'metal' | 'matte' | 'ceramic' | 'paste' | 'crystal'
}

export interface Layer {
  id: string
  materialId: string
  /** m */
  thickness: number
  /** Lateral size, m. */
  width: number
  length: number
  /** Area-specific contact resistance at the face toward the chip, m²·K/W. */
  contact: number
  label: string
}

export interface SimulationConfig {
  id: string
  name: string
  /** W */
  power: number
  /** Heat-source footprint on the active face, m. */
  sourceWidth: number
  sourceLength: number
  /** Share of power released in a central hotspot (0 to 0.9). */
  hotspotShare: number
  /** Hotspot side as a fraction of the source side. */
  hotspotSize: number
  coolantTempC: number
  /** Effective, base-area-referenced heat transfer coefficient, W/(m²·K). */
  h: number
  targetTempC: number
  layers: Layer[]
  model: '3d' | '1d'
  notes?: string
}

export type Resolution = 'coarse' | 'medium' | 'fine'

export interface LayerField {
  layerId: string
  /** z cell-centre fractions within the layer, 0 at the chip side. */
  zf: Float64Array
  /** first z index in the global grid */
  k0: number
  nz: number
}

export interface Field {
  nx: number; ny: number; nz: number
  /** cell edges on the quarter domain, m, from the centre outward */
  xe: Float64Array; ye: Float64Array; ze: Float64Array
  /** °C, index i + nx*(j + ny*k); NaN outside material */
  T: Float32Array
  /** °C on the chip-side and coolant-side faces of each layer: [layer][i + nx*j] */
  bottom: Float32Array[]
  top: Float32Array[]
  layers: LayerField[]
}

export interface Breakdown { id: string; label: string; kind: 'layer' | 'contact' | 'convection'; resistance: number; deltaT: number }

export interface Convergence { converged: boolean; iterations: number; residual: number; tolerance: number; energyImbalance: number; cells: number; ms: number }

export interface SimulationResult {
  model: '3d' | '1d'
  /** °C, highest temperature on the heat-source plane */
  maxTempC: number
  meanSourceTempC: number
  /** K/W, (Tmax - Tcoolant)/Q */
  totalResistance: number
  /** W/m² averaged over the source footprint */
  heatFlux: number
  /** K, source peak minus coolant-side surface at the centreline */
  assemblyDeltaT: number
  /** centreline profile through the stack: depth in m, °C */
  profile: { z: number; T: number }[]
  /** centreline temperature either side of each layer */
  boundaries: { layerId: string; label: string; chipSideC: number; coolantSideC: number }[]
  breakdown: Breakdown[]
  massKg: number
  thickness: number
  cost: number | null
  costCoverage: { priced: number; total: number }
  carbonKg: number | null
  minTempC: number
  meetsTarget: boolean
  /** Analytical bracket for uniform heating: perfect spreading (lower) and no spreading (upper), °C on source mean */
  bounds: { lowerC: number; upperC: number } | null
  convergence: Convergence
  field: Field | null
  warnings: Warning[]
}
export interface Warning { level: 'error' | 'warn' | 'info'; text: string }
export type MaterialMap = Record<string, Material>
