import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, MeshStandardMaterial, ShaderMaterial, SphereGeometry,
} from 'three'
import { Button, Contact, Disk, Puff, Seams, cutout, type Point } from './geometry'
import { canvasTexture, cloth, palette as c, randomFrom } from './textiles'
import { floorY } from './Village'

const globeRadius = 2.77
const globeCenter = 2.68
const floorRadius = Math.sqrt(globeRadius ** 2 - (globeCenter - floorY) ** 2)
const shellGeometry = new SphereGeometry(globeRadius, 112, 72, 0, Math.PI * 2, 0,
  Math.acos((floorY - globeCenter) / globeRadius))

const glass = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  toneMapped: false,
  vertexShader: `
    varying vec3 worldNormal;
    varying vec3 viewNormal;
    void main() {
      worldNormal = normalize(mat3(modelMatrix) * normal);
      viewNormal = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    varying vec3 worldNormal;
    varying vec3 viewNormal;

    float reflection(vec3 ray, vec3 light, vec3 tangent, vec2 size) {
      light = normalize(light);
      tangent = normalize(tangent - light * dot(light, tangent));
      vec3 up = cross(light, tangent);
      vec2 offset = vec2(dot(ray, tangent), dot(ray, up)) / size;
      if (dot(ray, light) < 0.0) return 0.0;
      return exp(-dot(offset, offset) * 2.4);
    }
    float glint(vec2 normal, vec2 center, vec2 tangent, vec2 size) {
      vec2 shift = normal - center;
      vec2 axis = normalize(tangent);
      vec2 local = vec2(dot(shift, axis), dot(shift, vec2(-axis.y, axis.x))) / size;
      return exp(-dot(local, local) * 2.1);
    }
    void main() {
      vec3 n = normalize(worldNormal);
      vec3 v = normalize(vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]));
      vec3 rimNormal = normalize(viewNormal);
      float edge = clamp(dot(n, v), 0.0, 1.0);
      float rim = pow(1.0 - edge, 6.5);
      float hairline = pow(1.0 - edge, 22.0);
      vec3 ray = reflect(-v, n);
      float warm = reflection(ray, vec3(-.82,.68,-.34), vec3(.70,.76,.06), vec2(.71,.032));
      float broad = reflection(ray, vec3(-.75,.75,-.24), vec3(.72,.72,.10), vec2(.55,.131));
      float cool = reflection(ray, vec3(.83,.49,-.27), vec3(-.36,.9,.01), vec2(.65,.042));
      float top = reflection(ray, vec3(.23,1.0,-.57), vec3(1.0,-.12,.0), vec2(.55,.059));
      float studio = glint(rimNormal.xy, vec2(-.622,.657), vec2(.79,.61), vec2(.21,.013));
      float studioBleed = glint(rimNormal.xy, vec2(-.622,.657), vec2(.79,.61), vec2(.266,.043));
      float studioEcho = glint(rimNormal.xy, vec2(-.685,.634), vec2(.76,.65), vec2(.15,.007));
      float side = glint(rimNormal.xy, vec2(.86,.354), vec2(-.35,.96), vec2(.133,.012));
      float low = reflection(ray, vec3(.5,-.48,-.84), vec3(.92,.43,.0), vec2(.47,.043));
      float warmEdge = smoothstep(-.14, .78, -rimNormal.x + .3 * rimNormal.y);
      float rimVariation = .57 + .43 * pow(abs(rimNormal.x * .70 - rimNormal.y * .5), .6);
      vec3 tint = mix(vec3(.47,.66,.92), vec3(.96,.69,.48), warmEdge * .78);
      vec3 color = tint * (.013 + rim * .27 * rimVariation + hairline * .30)
        + vec3(1.0,.72,.44) * (warm * .28 + broad * .13 + low * .24 + studio * .71 + studioEcho * .32 + studioBleed * .37)
        + vec3(.72,.86,1.0) * (cool * .22 + top * .24 + side * .45);
      float alpha = .015 + rim * .25 * rimVariation + hairline * .53
        + warm * .35 + broad * .16 + cool * .29 + top * .29 + low * .25
        + studio * .80 + studioEcho * .36 + studioBleed * .37 + side * .53;

      gl_FragColor = vec4(color / max(.05, alpha), min(.91, alpha));
      #include <colorspace_fragment>
    }
  `,
})

function meshGeometry(vertices: Point[], uvs: [number, number][], indices: number[]) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices.flat(), 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs.flat(), 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

const baseProfile = [
  [.055, 2.111], [.084, 2.175], [.154, 2.223], [.301, 2.264], [.455, 2.25],
  [.604, 2.189], [.727, 2.105], [.799, 2.091],
]

function baseRadius(y: number) {
  const i = baseProfile.findIndex(([at]) => y < at)
  if (i < 0) return baseProfile[baseProfile.length - 1][1]
  if (i === 0) return baseProfile[0][1]
  const [low, rLow] = baseProfile[i - 1]
  const [high, rHigh] = baseProfile[i]
  const n = (y - low) / (high - low)
  return rLow + n * (rHigh - rLow)
}

function around(a: number, y: number, radius: number): Point {
  return [Math.sin(a) * radius, y, Math.cos(a) * radius]
}

function bandPatch(a0: number, a1: number, bottom: number, top: number) {
  const vertices: Point[] = []
  const uvs: [number, number][] = []
  const indices: number[] = []
  const columns = 14
  const rows = 6
  for (let j = 0; j <= rows; j++) {
    const v = j / rows
    const y = bottom + (top - bottom) * v
    for (let i = 0; i <= columns; i++) {
      const u = i / columns
      const a = a0 + (a1 - a0) * u
      const stuffing = .028 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI)
      vertices.push(around(a, y, baseRadius(y) + stuffing))
      uvs.push([u, v])
      const index = j * (columns + 1) + i
      if (j < rows && i < columns) indices.push(index, index + 1, index + columns + 2,
        index, index + columns + 2, index + columns + 1)
    }
  }
  return meshGeometry(vertices, uvs, indices)
}

const baseColors = ['#8a3b4b', '#bc8f61', '#4d6179', '#8b464d', '#6c5b58', '#ca9457', '#6a7259', '#a05059']
const rowSpan = [[.076, .416], [.416, .791]]
const panelCount = 16
const panels = rowSpan.flatMap(([bottom, top], row) => Array.from({ length: panelCount }, (_, i) => {
  const step = Math.PI * 2 / panelCount
  const a0 = (i + row * .35) * step
  const a1 = a0 + step
  const color = baseColors[(i * 3 + row * 3) % baseColors.length]
  return {
    geometry: bandPatch(a0, a1, bottom, top),
    material: cloth(color, (['plaid', 'knit', 'cord', 'linen'] as const)[(i + row) % 4]),
    seam: Array.from({ length: 12 }, (_, j) => {
      const y = bottom + .02 + (top - bottom - .04) * j / 11
      return around(a0 + .008, y, baseRadius(y) + .012)
    }),
  }
}))

function ring(y: number, radius: number): Point[] {
  return Array.from({ length: 121 }, (_, i) => around(i * Math.PI * 2 / 120, y, radius))
}

const floorFabrics = [
  cloth('#94604d', 'cord'), cloth('#965359', 'plaid'), cloth('#b28b66', 'linen'),
  cloth('#576a76', 'plaid'), cloth('#807858', 'linen'), cloth('#a77653', 'cord'),
]

type FlatPoint = [number, number]
const floorOutline: FlatPoint[] = Array.from({ length: 96 }, (_, i) => {
  const a = i * Math.PI * 2 / 96
  return [Math.cos(a) * floorRadius, Math.sin(a) * floorRadius]
})

function crop(points: FlatPoint[], axis: 0 | 1, limit: number, direction: number) {
  const cropped: FlatPoint[] = []
  points.forEach((end, i) => {
    const start = points[(i + points.length - 1) % points.length]
    const keepStart = (start[axis] - limit) * direction >= 0
    const keepEnd = (end[axis] - limit) * direction >= 0
    if (keepStart !== keepEnd) {
      const t = (limit - start[axis]) / (end[axis] - start[axis])
      cropped.push([start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t])
    }
    if (keepEnd) cropped.push(end)
  })
  return cropped
}

const tiles: { geometry: BufferGeometry; material: MeshStandardMaterial; seam: Point[] }[] = []
for (let zi = -4; zi < 4; zi++) {
  for (let xi = -4; xi < 4; xi++) {
    const size = .56
    const x = (xi + .20 * (zi % 2)) * size
    const z = zi * size + .16
    const polygon = crop(crop(crop(crop(floorOutline, 0, x, 1), 0, x + size, -1), 1, z, 1), 1, z + size, -1)
    if (polygon.length < 3) continue
    const mid: FlatPoint = [
      polygon.reduce((sum, point) => sum + point[0], 0) / polygon.length,
      polygon.reduce((sum, point) => sum + point[1], 0) / polygon.length,
    ]
    const coords = [mid, ...polygon]
    const vertices = coords.map(([xx, zz], i): Point => [xx, floorY + (i === 0 ? .012 : -.012), zz])
    const indices = polygon.flatMap((_, i) => [0, (i + 1) % polygon.length + 1, i + 1])
    const geometry = meshGeometry(vertices, coords.map(([xx, zz]) => [(xx - x) / size, (zz - z) / size]), indices)
    const pathColor = Math.abs(mid[0]) < .38 + Math.max(mid[1], 0) * .2 ? 2 : Math.abs(xi * 3 + zi * 7 + xi * zi) % floorFabrics.length
    const seam: Point[] = [...polygon, polygon[0]].map(([xx, zz]) => [
      mid[0] + (xx - mid[0]) * .89, floorY + .002, mid[1] + (zz - mid[1]) * .89,
    ])
    tiles.push({ geometry, material: floorFabrics[pathColor], seam })
  }
}

const labelWidth = 2.53
const labelHeight = .586
const labelY = .419
function curvedLabel(x: number, y: number, thickness: number): Point {
  return [x, y + labelY, Math.sqrt((baseRadius(y + labelY) + thickness) ** 2 - x * x)]
}

function labelEdge(a: number): FlatPoint {
  const x = Math.cos(a)
  const y = Math.sin(a)
  return [Math.sign(x) * Math.abs(x) ** .63 * labelWidth / 2, Math.sign(y) * Math.abs(y) ** .63 * labelHeight / 2]
}

const labelSteps = 80
const labelRings = 9
const plaque = (() => {
  const vertices: Point[] = []
  const uvs: [number, number][] = []
  const indices: number[] = []
  for (let j = 0; j <= labelRings; j++) {
    const factor = Math.max(.00001, j / labelRings)
    for (let i = 0; i <= labelSteps; i++) {
      const [ex, ey] = labelEdge(i * Math.PI * 2 / labelSteps)
      const x = ex * factor
      const y = ey * factor
      vertices.push(curvedLabel(x, y, .035 + .039 * (1 - factor ** 3)))
      uvs.push([x / labelWidth + .5, y / labelHeight + .5])
      const vi = j * (labelSteps + 1) + i
      if (j < labelRings && i < labelSteps) indices.push(vi, vi + labelSteps + 1, vi + labelSteps + 2,
        vi, vi + labelSteps + 2, vi + 1)
    }
  }
  return meshGeometry(vertices, uvs, indices)
})()

const labelOutline = Array.from({ length: 84 }, (_, i) => {
  const [x, y] = labelEdge(i * Math.PI * 2 / 83)
  return curvedLabel(x, y, .042)
})
const labelStitch = labelOutline.map(([x, y]) => curvedLabel(x * .949, (y - labelY) * .823, .067))

const labelTexture = canvasTexture(1024, (ctx) => {
  const random = randomFrom(29)
  const pixels = ctx.createImageData(1024, 1024)
  for (let y = 0; y < 1024; y++) {
    for (let x = 0; x < 1024; x++) {
      const offset = (y * 1024 + x) * 4
      const cross = ((x >> 2) + (y >> 4)) % 2 === 0
      const grain = (random() - .5) * 51 + (cross ? 14 * Math.sin(x * 1.52) : 18 * Math.sin(y * .49))
      pixels.data[offset] = 223 + grain
      pixels.data[offset + 1] = 194 + grain
      pixels.data[offset + 2] = 150 + grain
      pixels.data[offset + 3] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
  ctx.save()
  ctx.scale(1, 4.3)
  ctx.font = '600 italic 81px "Cormorant Garamond", Georgia, serif'
  ctx.textAlign = 'center'
  ctx.lineJoin = 'round'
  ctx.shadowColor = '#774539'
  ctx.shadowBlur = 2
  ctx.shadowOffsetY = 2
  ctx.fillStyle = '#7e333d'
  ctx.fillText('Let it snow, please.', 512, 135)
  ctx.shadowBlur = 0
  ctx.shadowOffsetY = 0
  ctx.strokeStyle = '#9d4d52'
  ctx.lineWidth = .62
  ctx.strokeText('Let it snow, please.', 512, 135)
  ctx.restore()
})
const labelMaterial = new MeshStandardMaterial({
  map: labelTexture, bumpMap: labelTexture, bumpScale: .017, roughness: .95, side: DoubleSide,
})

function Label() {
  const left = curvedLabel(-1.12, .005, .086)
  const right = curvedLabel(1.12, .005, .086)
  return (
    <>
      <mesh geometry={plaque} material={labelMaterial} />
      <Seams paths={[labelOutline]} color="#b7936c" radius={.035} dash={0} />
      <Seams paths={[labelStitch]} color="#943e4b" radius={.012} dash={.048} gap={.036} />
      <Button p={left} size={.069} />
      <Button p={right} size={.069} />
      <group position={[0, .228, 2.336]}>
        <Seams paths={[-1, 1].flatMap((side) => [
          [[0, 0, 0], [side * .20, .012, -.005], [side * .34, .052, -.018]],
          ...[.11, .18, .247].map((x): Point[] => [[side * (x - .035), .007, -.005],
            [side * x, .049, -.009], [side * (x + .043), .058, -.012]]),
          ...[.10, .17, .24].map((x): Point[] => [[side * (x - .025), .011, -.005],
            [side * x, -.020, -.012], [side * (x + .044), -.027, -.015]]),
        ])} color="#62704a" radius={.014} dash={0} />
        {[-.043, .014, .057].map((x, i) =>
          <Puff key={x} p={[x, i === 1 ? .04 : .003, .006]} s={[.028, .033, .019]} material={cloth('#a4444c', 'felt')} />)}
      </group>
    </>
  )
}

const ribbonCloth = cloth('#91394f', 'velvet')
const tail: FlatPoint[] = [[-.06, .035], [.24, .025], [.53, -.101], [.468, -.255], [.367, -.193], [.287, -.218], [.185, -.106], [-.023, -.078]]

function Ribbon() {
  return (
    <group position={[0, .810, 2.146]}>
      {[-1, 1].map((side) => (
        <group key={side} scale={[side, 1, 1]}>
          <mesh position={[0, 0, -.015]} material={ribbonCloth}>
            <extrudeGeometry args={[cutout(tail), {
              depth: .041, bevelThickness: .022, bevelSize: .018, bevelSegments: 3, steps: 1,
            }]} />
          </mesh>
          <Seams paths={[[...tail, tail[0]].map(([x, y]) => [x * .93, y * .88, .05])]}
            color="#c88c66" dash={.029} gap={.032} radius={.009} />
          <Puff p={[.313, .076, .039]} r={[.07, -.12, .224]} s={[.336, .131, .091]} material={ribbonCloth} />
          <Puff p={[.348, .054, .115]} r={[.045, -.12, .21]} s={[.229, .049, .021]} material={cloth('#622c40', 'velvet')} />
          <Seams paths={[[[.025, .014, .092], [.134, .02, .107], [.276, .01, .138], [.436, .024, .142], [.582, .092, .115]],
            [[.06, .052, .097], [.208, .157, .10], [.392, .211, .084], [.553, .173, .079]]]}
            color="#da9d6a" dash={.038} gap={.032} radius={.010} />
        </group>
      ))}
      <Puff p={[0, .048, .11]} s={[.124, .115, .079]} material={ribbonCloth} />
      <Button p={[0, .036, .183]} size={.111} color="#ce9755" />
    </group>
  )
}

export function Plinth() {
  return (
    <>
      <Contact p={[0, -.035, .13]} s={[6.5, 5.15]} />
      <Disk p={[0, .079, 0]} s={[2.127, .14, 2.127]} material={cloth('#4b2c39', 'knit')} />
      {panels.map(({ geometry, material }, i) => <mesh key={i} geometry={geometry} material={material} />)}
      <Seams paths={panels.map(({ seam }) => seam)} color="#c79365" radius={.012} dash={.042} gap={.033} />
      <Seams paths={[ring(.416, 2.268)]} color="#d0996e" radius={.012} dash={.052} gap={.046} />
      <Seams paths={[ring(.093, 2.159)]} color="#643044" radius={.054} dash={0} />
      <Seams paths={[ring(.112, 2.205)]} color="#be855b" radius={.017} dash={.055} gap={.051} />
      <Disk p={[0, .783, 0]} s={[2.108, .15, 2.108]} material={cloth('#723342', 'knit')} />
      <mesh position={[0, .78, 0]} rotation={[-Math.PI / 2, 0, 0]} material={cloth('#8e4052', 'cord')}>
        <torusGeometry args={[2.111, .077, 12, 128]} />
      </mesh>
      <Seams paths={[ring(.763, 2.188)]} color="#ad6d64" radius={.011} dash={.023} gap={.024} />
      <Seams paths={[ring(.843, 2.085)]} color="#c39a71" radius={.035} dash={0} />
      <Seams paths={[ring(.858, 2.11)]} color="#e1b988" radius={.021} dash={.042} gap={.025} />
      {tiles.map(({ geometry, material }, i) => <mesh key={i} geometry={geometry} material={material} />)}
      <Seams paths={tiles.map(({ seam }) => seam)} color="#cbaa7e" radius={.007} dash={.033} gap={.034} />
      <Label />
      <Ribbon />
    </>
  )
}

export function Glass() {
  return <mesh position={[0, globeCenter, 0]} geometry={shellGeometry} material={glass} renderOrder={6} />
}
