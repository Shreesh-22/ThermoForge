import type { Convergence, Field, MaterialMap, Resolution, SimulationConfig } from './types'

/**
 * Steady 3D heat conduction, finite volume, quarter symmetry.
 *   d/dx(kxy dT/dx) + d/dy(kxy dT/dy) + d/dz(kz dT/dz) = 0
 * Bottom face: prescribed flux over the heat source. Top face of the last layer: q = h (T - Tcoolant).
 * All other faces adiabatic. Interfaces may carry an area-specific contact resistance.
 * Linear system solved by conjugate gradients with a z-line (tridiagonal) preconditioner, which removes
 * the stiffness that micrometre-thin interface layers introduce.
 */
const RES = {
  coarse: { seg: 4, zMin: 2, zMax: 3 },
  medium: { seg: 7, zMin: 3, zMax: 5 },
  fine: { seg: 14, zMin: 4, zMax: 9 },
} as const

export interface SolveOptions { resolution?: Resolution; tolerance?: number; maxIterations?: number; refine?: number; keepField?: boolean }

/** Edges from 0 to the last break, each break on a grid line, cells clustered toward breaks. */
function gridEdges(breaks: number[], n: number): Float64Array {
  const b = [...new Set(breaks.map(v => Math.round(v * 1e9) / 1e9))].sort((a, c) => a - c)
  const out = [0]
  let prev = 0
  const total = b[b.length - 1]
  b.forEach((e, s) => {
    const len = e - prev
    if (len <= 1e-9) return
    const m = Math.max(2, Math.round(n * Math.min(1.25, 0.5 + (len / total) * 1.2)))
    const last = s === b.length - 1
    for (let i = 1; i <= m; i++) {
      const t = i / m
      // first segment clusters toward its outer edge, last toward its inner edge, middle ones toward both
      const g = s === 0 && !last ? Math.sin((t * Math.PI) / 2) : last && s > 0 ? 1 - Math.cos((t * Math.PI) / 2) : last ? t : (1 - Math.cos(t * Math.PI)) / 2
      out.push(prev + len * (0.35 * t + 0.65 * g))
    }
    out[out.length - 1] = e
    prev = e
  })
  return Float64Array.from(out)
}

export interface RawSolution {
  field: Field
  convergence: Convergence
  /** °C at the source plane centre, and area-weighted mean over the source */
  maxSource: number
  meanSource: number
  topCentre: number
  layerMax: number[]
  layerMin: number
}

export function solve3D(cfg: SimulationConfig, mats: MaterialMap, opt: SolveOptions = {}): RawSolution {
  const t0 = now()
  const { seg, zMin, zMax } = RES[opt.resolution ?? 'medium']
  const n = Math.round(seg * (opt.refine ?? 1))
  const L = cfg.layers
  const hs = cfg.hotspotShare > 0
  const xb = [cfg.sourceWidth / 2, ...L.map(l => l.width / 2)]
  const yb = [cfg.sourceLength / 2, ...L.map(l => l.length / 2)]
  if (hs) { xb.push((cfg.sourceWidth * cfg.hotspotSize) / 2); yb.push((cfg.sourceLength * cfg.hotspotSize) / 2) }
  const xe = gridEdges(xb, n), ye = gridEdges(yb, n)
  const nx = xe.length - 1, ny = ye.length - 1

  // z grid
  const nzL = L.map(l => {
    const base = l.thickness < 2e-4 ? zMin : l.thickness < 1e-3 ? Math.round((zMin + zMax) / 2) : zMax
    return Math.max(2, Math.round(base * (opt.refine ?? 1)))
  })
  const nz = nzL.reduce((a, b) => a + b, 0)
  const ze = new Float64Array(nz + 1)
  const lay = new Int32Array(nz)
  const k0: number[] = []
  let k = 0, z = 0
  L.forEach((l, li) => {
    k0.push(k)
    for (let c = 0; c < nzL[li]; c++) { lay[k] = li; ze[k + 1] = z + (l.thickness * (c + 1)) / nzL[li]; k++ }
    z += l.thickness; ze[k] = z
  })
  const dx = diff(xe), dy = diff(ye), dz = diff(ze)
  const xc = mid(xe), yc = mid(ye)
  const inside = (li: number, i: number, j: number) => xc[i] < L[li].width / 2 && yc[j] < L[li].length / 2

  // storage ordered z-fastest so line solves are contiguous
  const N = nx * ny * nz
  const id = (i: number, j: number, kk: number) => kk + nz * (i + nx * j)
  const D = new Float64Array(N), Ux = new Float64Array(N), Uy = new Float64Array(N), Uz = new Float64Array(N), b = new Float64Array(N)
  const on = new Uint8Array(N)
  const kz = L.map(l => mats[l.materialId].kz), kxy = L.map(l => mats[l.materialId].kxy)
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (let kk = 0; kk < nz; kk++) if (inside(lay[kk], i, j)) on[id(i, j, kk)] = 1

  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const A = dx[i] * dy[j]
    for (let kk = 0; kk < nz; kk++) {
      const p = id(i, j, kk)
      if (!on[p]) { D[p] = 1; continue }
      const li = lay[kk]
      if (i + 1 < nx && on[id(i + 1, j, kk)]) {
        const g = (kxy[li] * dy[j] * dz[kk]) / (0.5 * (dx[i] + dx[i + 1]))
        Ux[p] = g; D[p] += g; D[id(i + 1, j, kk)] += g
      }
      if (j + 1 < ny && on[id(i, j + 1, kk)]) {
        const g = (kxy[li] * dx[i] * dz[kk]) / (0.5 * (dy[j] + dy[j + 1]))
        Uy[p] = g; D[p] += g; D[id(i, j + 1, kk)] += g
      }
      if (kk + 1 < nz && on[p + 1]) {
        const lj = lay[kk + 1]
        const r = dz[kk] / (2 * kz[li]) + dz[kk + 1] / (2 * kz[lj]) + (lj !== li ? L[lj].contact : 0)
        const g = A / r
        Uz[p] = g; D[p] += g; D[p + 1] += g
      }
      if (kk === nz - 1) D[p] += A / (1 / cfg.h + dz[kk] / (2 * kz[li]))
    }
  }
  // source flux on the quarter domain
  const As = cfg.sourceWidth * cfg.sourceLength
  const Ah = As * cfg.hotspotSize ** 2
  const qBase = (cfg.power * (1 - (hs ? cfg.hotspotShare : 0))) / As
  const qHot = hs ? (cfg.power * cfg.hotspotShare) / Ah : 0
  const q = new Float64Array(nx * ny)
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    let v = 0
    if (xc[i] < cfg.sourceWidth / 2 && yc[j] < cfg.sourceLength / 2) v = qBase
    if (hs && xc[i] < (cfg.sourceWidth * cfg.hotspotSize) / 2 && yc[j] < (cfg.sourceLength * cfg.hotspotSize) / 2) v += qHot
    q[i + nx * j] = v
    b[id(i, j, 0)] += v * dx[i] * dy[j]
  }

  // z-line factorisation (LDL^T)
  const Lf = new Float64Array(N), Di = new Float64Array(N)
  for (let c = 0; c < N; c += nz) {
    let d = D[c]; Di[c] = 1 / d
    for (let kk = 1; kk < nz; kk++) { const p = c + kk; const u = -Uz[p - 1]; Lf[p] = u / d; d = D[p] - Lf[p] * u; Di[p] = 1 / d }
  }
  const precond = (r: Float64Array, out: Float64Array) => {
    for (let c = 0; c < N; c += nz) {
      out[c] = r[c]
      for (let p = c + 1; p < c + nz; p++) out[p] = r[p] - Lf[p] * out[p - 1]
      const e = c + nz - 1
      out[e] *= Di[e]
      for (let p = e - 1; p >= c; p--) out[p] = out[p] * Di[p] - Lf[p + 1] * out[p + 1]
    }
  }
  const sx = nz, sy = nz * nx
  const apply = (v: Float64Array, out: Float64Array) => {
    for (let p = 0; p < N; p++) out[p] = D[p] * v[p]
    for (let p = 0; p < N; p++) {
      const vp = v[p]
      const a = Ux[p]; if (a) { out[p] -= a * v[p + sx]; out[p + sx] -= a * vp }
      const c = Uy[p]; if (c) { out[p] -= c * v[p + sy]; out[p + sy] -= c * vp }
      const g = Uz[p]; if (g) { out[p] -= g * v[p + 1]; out[p + 1] -= g * vp }
    }
  }
  // CG on theta = T - Tcoolant
  const tol = opt.tolerance ?? 1e-8, maxIt = opt.maxIterations ?? 2000
  const x = new Float64Array(N), r = Float64Array.from(b), zv = new Float64Array(N), pv = new Float64Array(N), Ap = new Float64Array(N)
  const bn = Math.sqrt(dot(b, b))
  let it = 0, res = 0
  if (bn > 0) {
    precond(r, zv); pv.set(zv)
    let rz = dot(r, zv)
    res = 1
    while (it < maxIt) {
      apply(pv, Ap)
      const al = rz / dot(pv, Ap)
      for (let p = 0; p < N; p++) { x[p] += al * pv[p]; r[p] -= al * Ap[p] }
      it++
      res = Math.sqrt(dot(r, r)) / bn
      if (!(res > tol)) break
      precond(r, zv)
      const rz2 = dot(r, zv), be = rz2 / rz; rz = rz2
      for (let p = 0; p < N; p++) pv[p] = zv[p] + be * pv[p]
    }
  }

  // post-process
  const T = new Float32Array(N).fill(NaN)
  const Tc = cfg.coolantTempC
  const at = (i: number, j: number, kk: number) => i + nx * (j + ny * kk)
  const bottom = L.map(() => new Float32Array(nx * ny).fill(NaN)), top = L.map(() => new Float32Array(nx * ny).fill(NaN))
  let out = 0, maxS = -Infinity, sumS = 0, areaS = 0
  const layerMax = L.map(() => -Infinity)
  let layerMin = Infinity
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const A = dx[i] * dy[j]
    for (let kk = 0; kk < nz; kk++) if (on[id(i, j, kk)]) T[at(i, j, kk)] = x[id(i, j, kk)] + Tc
    for (let li = 0; li < L.length; li++) {
      const kb = k0[li], kt = k0[li] + nzL[li] - 1
      const pb = id(i, j, kb), pt = id(i, j, kt)
      if (!on[pb]) continue
      const fluxIn = kb === 0 ? q[i + nx * j] : on[pb - 1] ? ((x[pb - 1] - x[pb]) * Uz[pb - 1]) / A : 0
      const tb = x[pb] + (fluxIn * dz[kb]) / (2 * kz[li]) + Tc
      let fluxOut = 0
      if (kt === nz - 1) { fluxOut = x[pt] / (1 / cfg.h + dz[kt] / (2 * kz[li])); out += fluxOut * A }
      else if (on[pt + 1]) fluxOut = ((x[pt] - x[pt + 1]) * Uz[pt]) / A
      const tt = x[pt] - (fluxOut * dz[kt]) / (2 * kz[li]) + Tc
      bottom[li][i + nx * j] = tb; top[li][i + nx * j] = tt
      layerMax[li] = Math.max(layerMax[li], tb, tt); layerMin = Math.min(layerMin, tb, tt)
      if (li === 0 && q[i + nx * j] > 0) { maxS = Math.max(maxS, tb); sumS += tb * A; areaS += A }
    }
  }
  const qIn = cfg.power / 4
  const field: Field = {
    nx, ny, nz, xe, ye, ze, T: opt.keepField === false ? new Float32Array(0) : T, bottom, top,
    layers: L.map((l, li) => ({ layerId: l.id, k0: k0[li], nz: nzL[li], zf: Float64Array.from({ length: nzL[li] }, (_, c) => (c + 0.5) / nzL[li]) })),
  }
  if (cfg.power === 0) { maxS = Tc; sumS = Tc; areaS = 1 }
  return {
    field, layerMax, layerMin, maxSource: maxS, meanSource: sumS / areaS, topCentre: top[L.length - 1][0],
    convergence: { converged: res <= tol && Number.isFinite(maxS), iterations: it, residual: res, tolerance: tol, energyImbalance: qIn > 0 ? Math.abs(out - qIn) / qIn : 0, cells: N, ms: now() - t0 },
  }
}
const diff = (e: Float64Array) => Float64Array.from({ length: e.length - 1 }, (_, i) => e[i + 1] - e[i])
const mid = (e: Float64Array) => Float64Array.from({ length: e.length - 1 }, (_, i) => 0.5 * (e[i + 1] + e[i]))
const dot = (a: Float64Array, b: Float64Array) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s }
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())
