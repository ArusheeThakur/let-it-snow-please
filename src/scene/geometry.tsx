import { useEffect, useMemo } from 'react'
import {
  BufferGeometry, CatmullRomCurve3, CylinderGeometry, Material, MeshBasicMaterial,
  PlaneGeometry, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { shadowMaterial, thread } from './textiles'

export type Point = [number, number, number]
type Form = {
  p?: Point
  r?: Point
  s: Point
  material: Material
}

const ballGeometry = new SphereGeometry(1, 24, 16)
const boxGeometry = new RoundedBoxGeometry(1, 1, 1, 3, .17)
const cylinderGeometry = new CylinderGeometry(1, 1, 1, 48, 1)
const planeGeometry = new PlaneGeometry(1, 1)

export function Puff({ p, r, s, material }: Form) {
  return <mesh position={p} rotation={r} scale={s} material={material} geometry={ballGeometry} />
}

export function Cushion({ p, r, s, material }: Form) {
  return <mesh position={p} rotation={r} scale={s} material={material} geometry={boxGeometry} />
}

export function Disk({ p, r, s, material }: Form) {
  return <mesh position={p} rotation={r} scale={s} material={material} geometry={cylinderGeometry} />
}

export function Contact({ p, s }: { p: Point; s: [number, number] }) {
  return (
    <mesh position={p} rotation={[-Math.PI / 2, 0, 0]}
      scale={[s[0], s[1], 1]} geometry={planeGeometry} material={shadowMaterial()} />
  )
}

export function oval(rx: number, ry: number, z: number, count = 32, center: Point = [0, 0, 0]): Point[] {
  return Array.from({ length: count + 1 }, (_, i) => {
    const angle = i * Math.PI * 2 / count
    return [center[0] + rx * Math.cos(angle), center[1] + ry * Math.sin(angle), center[2] + z]
  })
}

export function roundedPath(w: number, h: number, radius: number, z: number): Point[] {
  const corners = [[w / 2 - radius, h / 2 - radius], [-w / 2 + radius, h / 2 - radius],
    [-w / 2 + radius, -h / 2 + radius], [w / 2 - radius, -h / 2 + radius]]
  const points: Point[] = []
  corners.forEach(([x, y], i) => {
    for (let j = 0; j <= 5; j++) {
      const angle = (i + j / 5) * Math.PI / 2
      points.push([x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, z])
    }
  })
  return [...points, points[0]]
}

function positionAt(points: Vector3[], distances: number[], length: number) {
  let i = 1
  while (i < distances.length - 1 && distances[i] < length) i++
  const span = distances[i] - distances[i - 1]
  return points[i - 1].clone().lerp(points[i], span ? (length - distances[i - 1]) / span : 0)
}

function seamGeometry(paths: Point[][], radius: number, dash: number, gap: number) {
  const pieces: BufferGeometry[] = []
  for (const path of paths) {
    const points = path.map(([x, y, z]) => new Vector3(x, y, z))
    if (points.length < 2) continue
    if (dash === 0) {
      const curve = new CatmullRomCurve3(points)
      pieces.push(new TubeGeometry(curve, Math.min(96, Math.max(4, points.length * 2)), radius, 6))
      continue
    }
    const lengths = [0]
    points.slice(1).forEach((point, i) => lengths.push(lengths[i] + point.distanceTo(points[i])))
    const total = lengths[lengths.length - 1]
    for (let at = gap * .45; at + dash * .45 < total; at += dash + gap) {
      const start = positionAt(points, lengths, at)
      const end = positionAt(points, lengths, Math.min(at + dash, total))
      const middle = start.clone().lerp(end, .5)
      middle.z += radius * .46
      pieces.push(new TubeGeometry(new CatmullRomCurve3([start, middle, end]), 3, radius, 5))
    }
  }
  if (!pieces.length) return new BufferGeometry()
  const merged = mergeGeometries(pieces)
  pieces.forEach((piece) => piece.dispose())
  return merged
}

export function Seams({ paths, color, radius = .009, dash = .042, gap = .032 }: {
  paths: Point[][]
  color: string
  radius?: number
  dash?: number
  gap?: number
}) {
  const geometry = useMemo(() => seamGeometry(paths, radius, dash, gap), [paths, radius, dash, gap])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh material={thread(color)}><primitive object={geometry} attach="geometry" /></mesh>
}

const buttonRim = new TorusGeometry(.78, .13, 6, 18)
const buttonFace = new SphereGeometry(1, 18, 10)

export function Button({ p, size = .08, color = '#c89155', yarn = '#65363a' }: {
  p: Point; size?: number; color?: string; yarn?: string
}) {
  return (
    <group position={p} scale={size}>
      <mesh geometry={buttonFace} scale={[1, 1, .31]} material={thread(color)} />
      <mesh geometry={buttonRim} position={[0, 0, .23]} material={thread(color)} />
      <Seams paths={[[[-.29, -.31, .32], [.29, .31, .32]], [[-.29, .31, .32], [.29, -.31, .32]]]}
        color={yarn} radius={.09} dash={0} />
    </group>
  )
}

export function cutout(outline: [number, number][]) {
  const shape = new Shape()
  outline.forEach(([x, y], i) => i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y))
  shape.closePath()
  return shape
}

export function Glow({ p, width, height, material }: {
  p: Point; width: number; height: number; material: MeshBasicMaterial
}) {
  return <mesh position={p} scale={[width, height, 1]} geometry={planeGeometry} material={material} />
}
