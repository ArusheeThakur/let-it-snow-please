import type { Point } from './geometry'

export const floorY = .87
export const globeRadius = 2.77
export const globeCenter = 2.68
export const clouds: { position: Point; scale: number; sling: number }[] = [
  { position: [-.93, 4.36, -.40], scale: .83, sling: .78 },
  { position: [.89, 4.64, -.50], scale: .88, sling: .55 },
]
export const meltLanding: Point = [-.47, floorY + .045, 1.75]

export const cottages = [
  { p: [-1.075, floorY, -.80], turn: .15, scale: 1.045, rise: 1.15, wall: '#ab6459', roof: '#77625c', plaid: true },
  { p: [.038, floorY, -1.42], turn: -.037, scale: 1.13, rise: 1.25, wall: '#977750', roof: '#4d6558' },
  { p: [1.053, floorY, -.69], turn: -.13, scale: 1.115, rise: 1.10, wall: '#bf8c68', roof: '#933645', plaid: true },
] satisfies { p: Point; turn: number; scale: number; rise: number; wall: string; roof: string; plaid?: boolean }[]
