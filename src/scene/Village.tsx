import {
  AdditiveBlending, ExtrudeGeometry, MeshBasicMaterial, ShapeGeometry,
} from 'three'
import {
  Button, Contact, Cushion, Disk, Glow, Puff, Seams, cutout, oval, roundedPath,
  stuffedPanel, type FabricPoint, type Point,
} from './geometry'
import { canvasTexture, cloth, palette as c, windowCloth } from './textiles'
import { clouds, cottages, floorY } from './staging'
import { StaticCloth } from './StaticCloth'
import { useLayoutEffect, useMemo } from 'react'
import type { WeatherLevel } from '../weather'

const trim = cloth('#d6b58d', 'knit')
const deepTrim = cloth('#71404a', 'cord')
const windowLight = windowCloth()
const evergreen = ['#344d3b', '#486346', '#536549']
const gold = '#d9a25c'
const burgundy = cloth(c.burgundy, 'knit')
const taupe = cloth('#604037', 'cord')
const lampHalo = new MeshBasicMaterial({
  map: canvasTexture(128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 64)
    gradient.addColorStop(0, 'rgba(255,165,72,.31)')
    gradient.addColorStop(.37, 'rgba(255,132,49,.15)')
    gradient.addColorStop(1, 'rgba(255,120,30,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
  }),
  transparent: true,
  blending: AdditiveBlending,
  depthWrite: false,
  toneMapped: false,
})

function Window({ p, scale = 1 }: { p: Point; scale?: number }) {
  return (
    <group position={p} scale={scale}>
      <Cushion s={[.41, .53, .105]} material={deepTrim} />
      <Cushion s={[.325, .44, .068]} p={[0, 0, .054]} material={windowLight} />
      <Cushion s={[.028, .44, .057]} p={[0, 0, .09]} material={trim} />
      <Cushion s={[.33, .026, .057]} p={[0, -.017, .09]} material={trim} />
      <Cushion s={[.48, .07, .14]} p={[0, -.27, .056]} material={trim} />
      <Seams paths={[roundedPath(.39, .51, .075, .07)]} color="#f2cb91" radius={.009} dash={.027} gap={.03} />
      <Glow p={[0, 0, .107]} width={.88} height={.94} material={lampHalo} />
    </group>
  )
}

function Wreath({ p, scale = 1 }: { p: Point; scale?: number }) {
  return (
    <group position={p} scale={scale}>
      <Seams paths={[oval(.115, .128, 0)]} color="#536543" radius={.037} dash={0} />
      <Seams paths={[oval(.12, .13, .03)]} color="#88905a" radius={.012} dash={.024} gap={.027} />
      <Puff p={[0, -.115, .031]} s={[.05, .032, .029]} material={burgundy} />
      <Puff p={[.041, -.112, .027]} s={[.044, .027, .026]} r={[0, 0, .4]} material={burgundy} />
      <Puff p={[-.042, -.112, .027]} s={[.044, .027, .026]} r={[0, 0, -.4]} material={burgundy} />
    </group>
  )
}

const gable = new ExtrudeGeometry(cutout([[-.55, .85], [.55, .85], [0, 1.52]]), {
  depth: .63, bevelThickness: .037, bevelSize: .042, bevelSegments: 3, steps: 1,
})

export const fairyCloth = ['#d6a45f', '#e2c296', '#c89556'].map((color) => {
  const material = cloth(color, 'linen').clone()
  material.emissive.set(color)
  material.emissiveMap = material.map
  material.emissiveIntensity = .97
  return material
})

const roofPanel = stuffedPanel([
  [-.413, -.521], [.401, -.523], [.513, -.479], [.547, -.335], [.550, .339], [.510, .483],
  [.405, .521], [-.405, .519], [-.513, .470], [-.551, .321], [-.550, -.333], [-.517, -.470],
], [0, 0], .144, 60)

function roofEdge(x: number): Point {
  const z = .517 - .026 * (x / .489) ** 6
  const [, , depth] = roofPanel.face(x, -z, 0)
  return [x, depth, z + .008]
}

function roofCord(x: number): Point {
  const [, y, z] = roofEdge(x)
  return [x, y - .045 - .015 * Math.cos(x * 13), z + .018]
}

const roofStitch = Array.from({ length: 21 }, (_, i) => roofEdge(-.489 + i * .0489))
const fairyCord = Array.from({ length: 21 }, (_, i) => roofCord(-.469 + i * .0469))

function CottageRoof({ color }: { color: string }) {
  const roof = cloth(color, 'knit')
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * .321, 1.268, 0]} rotation={[0, 0, -side * .848]}>
          <mesh geometry={roofPanel.geometry} material={roof} rotation={[-Math.PI / 2, 0, 0]} />
          <Seams paths={[roofStitch]} color="#a57152" radius={.011} dash={0} />
          <Seams paths={[roofStitch.map(([x, y, z]) => [x, y + .011, z + .011])]}
            color={gold} radius={.009} dash={.039} gap={.040} />
          <Seams paths={[fairyCord]}
            color="#85654d" radius={.006} dash={0} />
          {[.145, .304, .465].map((x, i) => {
            const [px, y, z] = roofCord(side * x)
            return <Puff key={x} p={[px + side * .009, y - .010, z + .003]} r={[0, 0, -side * .73]}
              s={[.017, .023, .017]} material={fairyCloth[i]} />
          })}
        </group>
      ))}
      <Puff p={[0, 1.619, .003]} s={[.116, .108, .515]} material={roof} />
      <Button p={[.374, 1.296, .513]} size={.049} color="#bc8c59" />
    </>
  )
}

function Cottage({ p, turn, scale, rise, wall, roof, plaid = false }: {
  p: Point; turn: number; scale: number; rise: number; wall: string; roof: string; plaid?: boolean
}) {
  const front = .37
  const wallMaterial = cloth(wall, plaid ? 'plaid' : 'linen')
  return (
    <group position={p} rotation={[0, turn, 0]} scale={[scale, scale * rise, scale]}>
      <Contact p={[0, .015, .081]} s={[1.62, 1.14]} />
      <Cushion p={[0, .476, 0]} s={[1.12, .95, .75]} material={wallMaterial} />
      <mesh position={[0, 0, -.315]} material={wallMaterial} geometry={gable} />
      <CottageRoof color={roof} />
      <Cushion p={[-.35, 1.44, -.21]} s={[.23, .61, .26]} material={cloth('#853d49', 'cord')} />
      <Cushion p={[-.35, 1.74, -.21]} s={[.28, .105, .31]} material={trim} />
      <Seams paths={[roundedPath(1.02, .857, .07, front + .009).map(([x, y, z]) => [x, y + .475, z])]}
        color="#dfac80" radius={.009} dash={.037} gap={.038} />
      <Cushion p={[-.237, .31, front]} s={[.33, .59, .125]} material={cloth('#65534a', 'cord')} />
      <Seams paths={[roundedPath(.275, .519, .09, .443).map(([x, y, z]) => [x - .237, y + .315, z])]}
        color="#deaa71" radius={.008} dash={.028} gap={.033} />
      <Button p={[-.158, .27, .455]} size={.048} />
      <Window p={[.256, .637, front]} />
      <Window p={[0, 1.199, .366]} scale={.68} />
      <Wreath p={[-.245, .58, .49]} scale={.66} />
      <Cushion p={[-.228, .058, .463]} s={[.48, .10, .29]} material={trim} />
    </group>
  )
}

function starPoints(radius: number): [number, number][] {
  return Array.from({ length: 10 }, (_, i) => {
    const a = Math.PI / 2 + i * Math.PI / 5
    const r = radius * (i % 2 ? .48 : 1)
    return [Math.cos(a) * r, Math.sin(a) * r]
  })
}

const star = starPoints(.18)
const starShape = cutout(star)
const starGeometry = new ExtrudeGeometry(starShape, {
  depth: .039, bevelThickness: .026, bevelSize: .022, bevelSegments: 3, steps: 1,
})

const canopyOutline: FabricPoint[] = [
  [0, .770], [-.103, .667], [-.211, .447], [-.336, .280], [-.477, .136], [-.474, .073],
  [-.388, .035], [-.252, .054], [-.132, .016], [-.009, .040], [.130, .016], [.245, .057],
  [.376, .047], [.470, .087], [.454, .158], [.338, .285], [.199, .480], [.107, .687],
]
const boughs = [.51, .43, .34].map((width, tier) => stuffedPanel(
  canopyOutline.map(([x, y]) => [x * width / .48, y * (1 + tier * .016)]),
  [tier === 1 ? -.016 : .012, .294],
  .236 - tier * .032,
))
const boughStitches: FabricPoint[][] = [
  [[-.012, .095], [0, .234], [-.006, .451]],
  [[-.172, .171], [-.088, .197], [0, .255], [.105, .205], [.173, .172]],
  [[-.110, .313], [-.052, .348], [0, .392], [.059, .359], [.111, .316]],
]
const treeSwag: FabricPoint[] = [
  [-.292, .163], [-.198, .123], [-.085, .107], [.038, .111], [.151, .132], [.264, .174],
]

function CanopyButton({ panel, x, y, size, color }: {
  panel: ReturnType<typeof stuffedPanel>; x: number; y: number; size: number; color: string
}) {
  const sample = .012
  const dx = (panel.face(x + sample, y)[2] - panel.face(x - sample, y)[2]) / (2 * sample)
  const dy = (panel.face(x, y + sample)[2] - panel.face(x, y - sample)[2]) / (2 * sample)
  return <Button p={panel.face(x, y, .011)} r={[Math.atan(dy), -Math.atan(dx), 0]} size={size} color={color} />
}

function Tree({ p, scale, turn, lean, decorated = false }: {
  p: Point; scale: number; turn: number; lean: number; decorated?: boolean
}) {
  return (
    <group position={p} scale={scale} rotation={[0, turn, lean]}>
      <Contact p={[0, .017, .010]} s={[1.24, .99]} />
      <Puff p={[0, .256, 0]} s={[.108, .265, .100]} material={taupe} />
      {[.25, .643, 1.023].map((y, i) => {
        const bough = boughs[i]
        return (
          <group key={y} position={[i % 2 === 0 ? -.013 : .021, y, i === 0 ? .019 : -.031]}
            rotation={[i === 1 ? -.045 : .020, i === 1 ? .12 : 0, i === 1 ? -.056 : .019]}>
            <mesh geometry={bough.geometry} material={cloth(evergreen[i], 'felt')} />
            <Seams paths={[bough.seam(1)]} color="#697151" radius={.012} dash={0} />
            <Seams paths={[bough.seam(.909, .009)]} color="#c7a778" radius={.009} dash={.032} gap={.043} />
            <Seams paths={boughStitches.map((branch) => branch.map(([x, y]) => bough.face(x * (1 - i * .13), y, .011)))}
              color="#bda97f" radius={.010} dash={0} />
            <CanopyButton panel={bough} x={i % 2 === 0 ? .181 : -.140} y={.178} size={.052 - i * .002}
              color={i % 2 ? '#b9824b' : '#9c5150'} />
            {decorated && i === 0 && <>
              <CanopyButton panel={bough} x={-.250} y={.207} size={.043} color="#c19863" />
              <Seams paths={[treeSwag.map(([x, y]) => bough.face(x, y, .018))]} color="#9e8258" radius={.009} dash={0} />
              {treeSwag.slice(1, -1).map(([x, y], index) => (
                <Puff key={x} p={bough.face(x, y - .015, .030)} s={[.020, .024, .016]}
                  material={fairyCloth[index % fairyCloth.length]} />
              ))}
            </>}
          </group>
        )
      })}
      <group position={[-.015, 1.835, .105]} rotation={[0, -.035, lean * -.65]}>
        <mesh geometry={starGeometry} material={cloth('#cb9144', 'felt')} />
        <Seams paths={[[...star, star[0]].map(([x, y]) => [x * .82, y * .82, .069])]}
          color="#f0cd8b" radius={.012} dash={.030} gap={.022} />
        <Button p={[0, 0, .07]} size={.034} color="#e2bd71" />
      </group>
    </group>
  )
}

function Lamp({ p }: { p: Point }) {
  return (
    <group position={p} scale={.97}>
      <Contact p={[0, .008, 0]} s={[.56, .56]} />
      <Disk p={[0, .045, 0]} s={[.172, .09, .172]} material={taupe} />
      <Disk p={[0, .69, 0]} s={[.06, 1.34, .06]} material={taupe} />
      <Seams paths={[Array.from({ length: 74 }, (_, i): Point => {
        const angle = i * .51
        return [.067 * Math.sin(angle), .11 + i * .0158, .067 * Math.cos(angle)]
      })]} color="#c59763" radius={.009} dash={0} />
      <Puff p={[0, 1.348, 0]} s={[.17, .087, .17]} material={taupe} />
      <mesh position={[0, 1.58, 0]} material={windowLight}>
        <cylinderGeometry args={[.179, .115, .36, 6]} />
      </mesh>
      {Array.from({ length: 6 }, (_, i) => {
        const angle = i * Math.PI / 3
        return <Seams key={i} paths={[[[.117 * Math.sin(angle), 1.405, .117 * Math.cos(angle)],
          [.185 * Math.sin(angle), 1.76, .185 * Math.cos(angle)]]]} color="#734b39" radius={.022} dash={0} />
      })}
      <mesh position={[0, 1.83, 0]} material={cloth('#8c4350', 'knit')}>
        <cylinderGeometry args={[.062, .255, .21, 24, 3]} />
      </mesh>
      <Puff p={[0, 1.746, 0]} s={[.257, .042, .252]} material={taupe} />
      <Puff p={[0, 1.956, 0]} s={[.062, .062, .062]} material={trim} />
      <Glow p={[0, 1.60, .183]} width={.85} height={.85} material={lampHalo} />
      <pointLight position={[.12, 1.55, .23]} color="#ffb466" intensity={1.78} distance={2.6} decay={2} />
    </group>
  )
}

function Fence({ p, turn }: { p: Point; turn: number }) {
  return (
    <group position={p} rotation={[0, turn, 0]}>
      {[-.31, 0, .31].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <Cushion p={[0, .225, 0]} s={[.132, .45, .125]} material={trim} />
          <Puff p={[0, .428, 0]} s={[.068, .076, .065]} material={trim} />
          <Seams paths={[[[-.026, .055, .064], [-.026, .41, .064]], [[.028, .055, .064], [.028, .41, .064]]]}
            color="#9f7557" radius={.0065} dash={.032} gap={.027} />
          <Button p={[0, .28, .1]} size={.044} color={x === 0 ? '#a4544f' : '#c99859'} />
        </group>
      ))}
      {[.123, .276].map((y) => <Cushion key={y} p={[0, y, .045]} s={[.83, .086, .09]} material={trim} />)}
    </group>
  )
}

export function Sprig({ p, scale = 1, turn = 0 }: { p: Point; scale?: number; turn?: number }) {
  const foliage = cloth('#596342', 'felt')
  return (
    <group position={p} scale={scale} rotation={[0, turn, 0]}>
      {[-1.02, -.55, .22, .85].map((angle, i) => (
        <group key={angle} rotation={[.09 * (i % 2), 0, angle]}>
          <Puff p={[0, .13, 0]} r={[0, 0, .09]} s={[.073, .165, .045]} material={foliage} />
          <Seams paths={[[[0, .03, .045], [0, .25, .044]], [[-.043, .138, .042], [0, .17, .049], [.043, .141, .041]]]}
            color="#b89b63" radius={.008} dash={0} />
        </group>
      ))}
      {[[-.064, .04], [.044, .049], [-.009, .1]].map(([x, y]) => (
        <Puff key={x} p={[x, y, .061]} s={[.046, .05, .038]} material={burgundy} />
      ))}
    </group>
  )
}

const buntingCloth = ['#a3464f', '#cd9c5e', '#496381', '#b75b54', '#d1a068']
const flagOutline: [number, number][] = [[-.162, 0], [.162, 0], [.018, -.269], [-.015, -.273]]
const flagGeometry = new ShapeGeometry(cutout(flagOutline))
const buntingPosition = (x: number) => 3.56 + .30 * (x / 1.65) ** 2 + .042 * x
const buntingDepth = -1.15
const buntingPivot: Point = [0, 3.64, buntingDepth]

function Bunting() {
  const line = Array.from({ length: 25 }, (_, i): Point => {
    const x = -1.74 + i * .145
    return [x, buntingPosition(x), buntingDepth]
  })
  return (
    <group name="bunting-pivot" position={buntingPivot}>
      <group position={buntingPivot.map((axis) => -axis) as Point}>
        <Seams paths={[[[-2.10, 3.99, buntingDepth], line[0]], [line[line.length - 1], [2.04, 4.10, buntingDepth]]]}
          color="#a28970" radius={.011} dash={0} />
        <Seams paths={[line]} color="#ac8d6f" radius={.016} dash={0} />
        <Seams paths={[line.map(([x, y, z]) => [x, y + .005, z + .018])]}
          color="#ceb58f" radius={.007} dash={.045} gap={.043} />
        {[-1.34, -.90, -.46, 0, .46, .9, 1.34].map((x, i) => (
          <group key={x} position={[x, buntingPosition(x) - .005, buntingDepth + .018]} rotation={[.10, -.13, x * .14]} scale={.82}>
            <mesh geometry={flagGeometry} material={cloth(buntingCloth[i % buntingCloth.length], i % 3 === 1 ? 'plaid' : 'felt')} />
            <Seams paths={[[...flagOutline, flagOutline[0]].map(([px, y]) => [px * .83, y * .9 - .01, .01])]}
              color="#ead1a9" radius={.0075} dash={.022} gap={.022} />
            {i % 2 === 0 && <Seams paths={[[[0, -.177, .01], [0, -.064, .01]],
              [[-.05, -.093, .012], [.05, -.145, .012]], [[.05, -.093, .012], [-.05, -.145, .012]]]}
              color="#f3d5a4" radius={.0073} dash={0} />}
          </group>
        ))}
      </group>
    </group>
  )
}

const cloud = stuffedPanel([
  [-.820, -.033], [-.761, .101], [-.616, .169], [-.508, .158], [-.478, .302], [-.351, .418],
  [-.190, .430], [-.050, .362], [.027, .336], [.154, .483], [.302, .535], [.440, .501],
  [.553, .388], [.592, .239], [.704, .219], [.816, .125], [.853, .008], [.792, -.111],
  [.652, -.175], [.441, -.181], [.250, -.166], [.007, -.194], [-.259, -.204], [-.472, -.201], [-.694, -.153],
], [.011, .051], .204, 72)

const smallCloud = stuffedPanel([
  [-.77, -.07], [-.73, .08], [-.56, .17], [-.39, .18], [-.28, .34],
  [-.13, .41], [.05, .37], [.18, .24], [.32, .29], [.49, .26], [.57, .14],
  [.72, .09], [.77, -.04], [.69, -.15], [.49, -.19], [.18, -.19], [-.13, -.21], [-.46, -.19], [-.66, -.16],
], [0, .028], .18, 62)
const skyCloth = ['#9cabb9', '#929eae', '#8795aa', '#728399', '#647285']

function Cloud({ index, level }: { index: number; level: WeatherLevel }) {
  const { position, scale, sling } = clouds[index]
  const original = index === 0
  const textile = original ? cloud : smallCloud
  const material = useMemo(() => cloth(skyCloth[0], 'felt').clone(), [])
  useLayoutEffect(() => () => material.dispose(), [material])
  // The newcomer is cut from a slightly stormier felt than the original.
  material.color.set(skyCloth[Math.min(4, level + (original ? 0 : 1))])
  return (
    <group name={`cloud-pivot-${index}`} position={[position[0], position[1] + sling, position[2]]} visible={original}>
      <group position={[0, -sling, 0]} rotation={[.02, original ? -.08 : .16, original ? .05 : -.10]} scale={scale}>
        <group name={`rain-emitter-${index}`} position={[0, -.19, 0]} />
        <Seams paths={[[[-.32, original ? .40 : .315, -.045], [-.40, sling / scale, -.070]],
          [[.33, original ? .47 : .252, -.045], [.42, sling / scale * .92, -.068]]]}
          color="#a49b8d" radius={.008 / Math.sqrt(scale)} dash={0} />
        <mesh geometry={textile.geometry} material={material} />
        <Seams paths={[textile.seam(1)]} color="#7b818c" radius={.014} dash={0} />
        <Seams paths={[textile.seam(.923, .009)]} color={original ? '#d9c8b2' : '#c9b7a6'} radius={.010} dash={.040} gap={.034} />
        <Seams paths={(original ? [[[-.59, -.025], [-.52, .001], [-.43, .006], [-.36, -.014]],
          [[.18, .179], [.26, .205], [.35, .195]]] : [[[-.52, -.03], [-.43, -.004], [-.33, -.012]],
          [[.06, .14], [.14, .17], [.24, .15]], [[.40, .03], [.49, .06], [.57, .04]]])
          .map((line) => line.map(([x, y]) => textile.face(x, y, .005)))}
          color="#858d99" radius={.008} dash={.023} gap={.017} />
      </group>
    </group>
  )
}

export function Village({ level }: { level: WeatherLevel }) {
  return (
    <>
      <StaticCloth>
        {cottages.map((cottage) => <Cottage key={cottage.roof} {...cottage} />)}
        <Tree p={[-1.65, floorY, -.29]} scale={1.11} turn={.33} lean={.063} decorated />
        <Tree p={[1.67, floorY, -.23]} scale={.84} turn={-.28} lean={-.079} decorated />
        <Tree p={[-.97, floorY, -1.52]} scale={1.47} turn={.10} lean={.065} />
        <Tree p={[.98, floorY, -1.39]} scale={1.25} turn={-.13} lean={-.076} />
        <Tree p={[1.78, floorY, .46]} scale={.58} turn={.24} lean={.048} />
        <Lamp p={[-1.51, floorY, .68]} />
        <Fence p={[-1.50, floorY, 1.12]} turn={.56} />
        <Fence p={[1.51, floorY, 1.032]} turn={-.64} />
        <Sprig p={[-1.12, floorY, 1.58]} scale={.82} turn={.14} />
        <Sprig p={[1.27, floorY, 1.49]} scale={.91} turn={-.3} />
        <Sprig p={[-1.73, floorY, .98]} scale={.67} />
        <Sprig p={[1.75, floorY, .80]} scale={.73} />
      </StaticCloth>
      <Bunting />
      {clouds.map((_, index) => <Cloud key={index} index={index} level={level} />)}
      <pointLight position={[1.04, 2.10, -.10]} color="#ffc07b" intensity={1.65} distance={2.17} decay={2} />
      <pointLight position={[-.92, 1.56, -.22]} color={c.amber} intensity={.6} distance={2.3} decay={2} />
    </>
  )
}
