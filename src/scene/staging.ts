import type { Point } from './geometry'

export const floorY = .87
export const globeRadius = 2.77
export const globeCenter = 2.68

// Cloud 0 is the original cloud and hangs alone until shake three.
// Cloud 1 is the smaller newcomer, about 70% of the original, that drifts in from the upper right.
// `settled` is where the original moves once the newcomer arrives. `entry` is the pivot where the newcomer starts, scaled down near the glass.
// `region` is the x range of village floor each cloud waters once both are present; they overlap slightly.
export const clouds: {
  position: Point; settled: Point; entry?: Point; scale: number; sling: number; spread: number; region: [number, number]
}[] = [
  { position: [.06, 4.58, -.46], settled: [-.47, 4.62, -.44], scale: .90, sling: .56, spread: .66, region: [-2.05, .38] },
  { position: [1.10, 4.13, -.20], settled: [1.10, 4.13, -.20], entry: [1.47, 4.98, -.30], scale: .62, sling: .80, spread: .42, region: [-.30, 2.05] },
]
export const soloRegion: [number, number] = [-2.05, 2.05]
export const meltLanding: Point = [-.47, floorY + .045, 1.75]

export const cottages = [
  { p: [-1.075, floorY, -.80], turn: .15, scale: 1.045, rise: 1.15, wall: '#ab6459', roof: '#77625c', plaid: true },
  { p: [.038, floorY, -1.42], turn: -.037, scale: 1.13, rise: 1.25, wall: '#977750', roof: '#4d6558' },
  { p: [1.053, floorY, -.69], turn: -.13, scale: 1.115, rise: 1.10, wall: '#bf8c68', roof: '#933645', plaid: true },
] satisfies { p: Point; turn: number; scale: number; rise: number; wall: string; roof: string; plaid?: boolean }[]
