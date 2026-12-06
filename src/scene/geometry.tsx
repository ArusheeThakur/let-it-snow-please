import { useEffect, useMemo } from 'react'
import {
  BufferGeometry, CatmullRomCurve3, CylinderGeometry, Float32BufferAttribute, Material, MeshBasicMaterial,
  PlaneGeometry, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { shadowMaterial, thread } from './textiles'

export type Point = [number, number, number]
export type FabricPoint = [number, number]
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
const cushionPower = .68
const stuffedGeometry = new SphereGeometry(1, 32, 20)
const stuffedPositions = stuffedGeometry.attributes.position
const stuffedNormals = stuffedGeometry.attributes.normal

function signedPower(value: number, power: number) {
  return Math.sign(value) * Math.abs(value) ** power
}

for (let i = 0; i < stuffedPositions.count; i++) {
  const x = stuffedPositions.getX(i)
  const y = stuffedPositions.getY(i)
  const z = stuffedPositions.getZ(i)
  stuffedPositions.setXYZ(i, signedPower(x, cushionPower), signedPower(y, cushionPower), signedPower(z, cushionPower))
  const normal = new Vector3(signedPower(x, 2 - cushionPower), signedPower(y, 2 - cushionPower), signedPower(z, 2 - cushionPower)).normalize()
  stuffedNormals.setXYZ(i, normal.x, normal.y, normal.z)
}

export function stuffedDepth(x: number, y: number) {
  return Math.max(0, 1 - Math.abs(x) ** (2 / cushionPower) - Math.abs(y) ** (2 / cushionPower)) ** (cushionPower / 2)
}

export function Puff({ p, r, s, material }: Form) {
  return <mesh position={p} rotation={r} scale={s} material={material} geometry={ballGeometry} />
}

export function Cushion({ p, r, s, material }: Form) {
  return <mesh position={p} rotation={r} scale={s} material={material} geometry={boxGeometry} />
}

export function Stuffed({ p, r, s, material }: Form) {
  return <mesh position={p} rotation={r} scale={s} material={material} geometry={stuffedGeometry} />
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

export function Button({ p, r, size = .08, color = '#c89155', yarn = '#65363a' }: {
  p: Point; r?: Point; size?: number; color?: string; yarn?: string
}) {
  return (
    <group position={p} rotation={r} scale={size}>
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

// The cloth is fullest in the middle and tapers to the seam where its two sides meet.
export function stuffedPanel(outline: FabricPoint[], center: FabricPoint, thickness: number, detail = 48) {
  const curve = new CatmullRomCurve3(outline.map(([x, y]) => new Vector3(x, y, 0)), true)
  const border = curve.getPoints(detail).slice(0, -1)
  const minX = Math.min(...border.map(({ x }) => x))
  const minY = Math.min(...border.map(({ y }) => y))
  const width = Math.max(...border.map(({ x }) => x)) - minX
  const height = Math.max(...border.map(({ y }) => y)) - minY
  const [cx, cy] = center
  const vertices: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const shelves = 9

  function depth(fraction: number) {
    return thickness * Math.max(0, 1 - fraction ** 2) ** .58
  }

  function addVertex(x: number, y: number, z: number) {
    vertices.push(x, y, z)
    uvs.push((x - minX) / width, (y - minY) / height)
  }

  const clockwise = border.reduce((area, p, i) => {
    const next = border[(i + 1) % detail]
    return area + p.x * next.y - next.x * p.y
  }, 0) < 0

  for (const side of [1, -1]) {
    const first = vertices.length / 3
    const reverse = (side === -1) !== clockwise
    function triangle(a: number, b: number, c: number) {
      indices.push(a, reverse ? c : b, reverse ? b : c)
    }
    addVertex(cx, cy, side * thickness)
    for (let shelf = 1; shelf <= shelves; shelf++) {
      const fraction = Math.sin(shelf * Math.PI / (shelves * 2))
      border.forEach(({ x, y }, i) => {
        const at = first + 1 + (shelf - 1) * detail + i
        const next = first + 1 + (shelf - 1) * detail + (i + 1) % detail
        addVertex(cx + (x - cx) * fraction, cy + (y - cy) * fraction, side * depth(fraction))
        if (shelf === 1) triangle(first, at, next)
        else {
          triangle(at - detail, at, next)
          triangle(at - detail, next, next - detail)
        }
      })
    }
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()

  function seam(fraction: number, lift = 0): Point[] {
    return [...border, border[0]].map(({ x, y }) => [cx + (x - cx) * fraction, cy + (y - cy) * fraction, depth(fraction) + lift])
  }

  function face(x: number, y: number, lift = .01): Point {
    const dx = x - cx
    const dy = y - cy
    const tolerance = .000001
    if (Math.hypot(dx, dy) < tolerance) return [x, y, thickness + lift]
    let fraction = 1
    for (let i = 0; i < detail; i++) {
      const start = border[i]
      const end = border[(i + 1) % detail]
      const sx = end.x - start.x
      const sy = end.y - start.y
      const cross = dx * sy - dy * sx
      if (Math.abs(cross) < tolerance) continue
      const t = ((start.x - cx) * dy - (start.y - cy) * dx) / cross
      const edge = ((start.x - cx) * sy - (start.y - cy) * sx) / cross
      if (t >= 0 && t <= 1 && edge > 0) {
        fraction = 1 / edge
        break
      }
    }
    return [x, y, depth(fraction) + lift]
  }

  return { geometry, seam, face }
}

export function Glow({ p, width, height, material }: {
  p: Point; width: number; height: number; material: MeshBasicMaterial
}) {
  return <mesh position={p} scale={[width, height, 1]} geometry={planeGeometry} material={material} />
}
