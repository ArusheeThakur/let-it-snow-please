import { useMemo } from 'react'
import {
  AdditiveBlending, ExtrudeGeometry, MeshBasicMaterial, ShapeGeometry, Vector3,
} from 'three'
import {
  Button, Contact, Cushion, Disk, Glow, Puff, Seams, cutout, oval, roundedPath, type Point,
} from './geometry'
import { canvasTexture, cloth, palette as c, windowCloth } from './textiles'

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
    gradient.addColorStop(0, 'rgba(255,176,83,.33)')
    gradient.addColorStop(.37, 'rgba(255,139,55,.17)')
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

function Cottage({ p, turn, scale, wall, roof, plaid = false }: {
  p: Point; turn: number; scale: number; wall: string; roof: string; plaid?: boolean
}) {
  const front = .37
  const wallMaterial = cloth(wall, plaid ? 'plaid' : 'linen')
  const roofMaterial = cloth(roof, 'knit')
  const gable = useMemo(() => new ExtrudeGeometry(cutout([[-.55, .85], [.55, .85], [0, 1.52]]), {
    depth: .63, bevelThickness: .037, bevelSize: .042, bevelSegments: 3, steps: 1,
  }), [])
  const eaves: Point[][] = [
    [[-.67, .88, .549], [0, 1.63, .549]],
    [[0, 1.63, .55], [.67, .88, .55]],
  ]
  return (
    <group position={p} rotation={[0, turn, 0]} scale={scale}>
      <Contact p={[0, .018, 0]} s={[1.72, 1.15]} />
      <Cushion p={[0, .476, 0]} s={[1.12, .95, .75]} material={wallMaterial} />
      <mesh position={[0, 0, -.315]} material={wallMaterial}>
        <primitive object={gable} attach="geometry" />
      </mesh>
      <Cushion p={[.32, 1.24, 0]} r={[0, 0, -.855]} s={[1.05, .19, 1.01]} material={roofMaterial} />
      <Cushion p={[-.32, 1.24, 0]} r={[0, 0, .855]} s={[1.05, .19, 1.01]} material={roofMaterial} />
      <Puff p={[0, 1.61, .003]} s={[.105, .087, .53]} material={roofMaterial} />
      {[.29, -.29].map((x) => (
        <group key={x} position={[x, 1.255, .506]} rotation={[0, 0, x > 0 ? -.855 : .855]}>
          <Puff s={[.49, .064, .046]} material={roofMaterial} />
          <Seams paths={[[[-.48, 0, .047], [.48, 0, .047]]]} color={gold} radius={.0105} dash={.048} gap={.052} />
        </group>
      ))}
      <Seams paths={eaves} color={roof} radius={.032} dash={0} />
      <Seams paths={eaves.map((path) => path.map(([x, y, z]) => [x, y, z + .028]))}
        color={gold} radius={.009} dash={.047} gap={.059} />
      <Cushion p={[-.35, 1.44, -.21]} s={[.23, .61, .26]} material={cloth('#853d49', 'cord')} />
      <Cushion p={[-.35, 1.74, -.21]} s={[.28, .105, .31]} material={trim} />
      <Seams paths={[roundedPath(1.02, .857, .07, front + .009).map(([x, y, z]) => [x, y + .475, z])]}
        color="#dfac80" radius={.009} dash={.037} gap={.038} />
      <Cushion p={[-.237, .31, front]} s={[.33, .59, .125]} material={cloth('#65534a', 'cord')} />
      <Seams paths={[roundedPath(.275, .519, .09, .443).map(([x, y, z]) => [x - .237, y + .315, z])]}
        color="#deaa71" radius={.008} dash={.028} gap={.033} />
      <Button p={[-.158, .27, .455]} size={.048} />
      <Window p={[.232, .57, front]} />
      <Window p={[0, 1.164, .366]} scale={.64} />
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

function Tree({ p, scale, turn = 0 }: { p: Point; scale: number; turn?: number }) {
  return (
    <group position={p} scale={scale} rotation={[0, turn, .025]}>
      <Contact p={[0, .016, 0]} s={[1.34, 1.09]} />
      <Disk p={[0, .26, 0]} s={[.109, .53, .104]} material={taupe} />
      {[.28, .66, 1.01].map((y, i) => {
        const width = [.51, .43, .34][i]
        const outline: [number, number][] = [[-width, .096], [-width * .71, .34], [-width * .34, .58],
          [-.025, .76], [.108, .64], [width * .58, .39], [width, .103], [width * .7, .005],
          [width * .32, .045], [0, -.005], [-width * .43, .03], [-width * .76, 0]]
        const front = width * .51
        const branches: Point[][] = [
          [[0, .08, front + .035], [0, .46, front + .035]],
          [[-.21, .17, front + .032], [0, .27, front + .038], [.21, .17, front + .032]],
          [[-.13, .33, front + .032], [0, .41, front + .039], [.13, .33, front + .032]],
        ]
        return (
          <group key={y} position={[0, y, 0]}>
            <mesh position={[0, 0, -front]} material={cloth(evergreen[i], 'felt')}>
              <extrudeGeometry args={[cutout(outline), {
                depth: front * 2, bevelThickness: .045, bevelSize: .051, bevelSegments: 3, steps: 1,
              }]} />
            </mesh>
            <Seams paths={[[...outline, outline[0]].map(([x, yy]) => [x * .975, yy, front + .039])]}
              color="#c7a778" radius={.01} dash={.043} gap={.059} />
            <Seams paths={branches} color="#cab78a" radius={.013} dash={0} />
            <Button p={[width * (i % 2 ? -.47 : .49), .18, front + .042]} size={.067}
              color={i % 2 ? '#b9824b' : '#9c5150'} />
          </group>
        )
      })}
      <group position={[0, 1.84, .11]}>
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
      <pointLight position={[.08, 1.59, .24]} color={c.amber} intensity={.8} distance={2.7} decay={2} />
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
const buntingPosition = (x: number) => 3.78 + .37 * (x / 1.65) ** 2 + .045 * x

function Bunting() {
  const line = Array.from({ length: 25 }, (_, i): Point => {
    const x = -1.74 + i * .145
    return [x, buntingPosition(x), -.54]
  })
  return (
    <group>
      <Seams paths={[[[-2.19, 4.18, -.53], line[0]], [line[line.length - 1], [2.09, 4.31, -.53]]]}
        color="#a28970" radius={.011} dash={0} />
      <Seams paths={[line]} color="#b89874" radius={.022} dash={0} />
      <Seams paths={[line.map(([x, y, z]) => [x, y + .005, z + .018])]}
        color="#ebcf9e" radius={.009} dash={.045} gap={.043} />
      {[-1.34, -.90, -.46, 0, .46, .9, 1.34].map((x, i) => (
        <group key={x} position={[x, buntingPosition(x) - .011, -.518]} rotation={[.10, -.13, x * .17]}>
          <mesh geometry={flagGeometry} material={cloth(buntingCloth[i % buntingCloth.length], i % 3 === 1 ? 'plaid' : 'felt')} />
          <Seams paths={[[...flagOutline, flagOutline[0]].map(([px, y]) => [px * .83, y * .9 - .01, .01])]}
            color="#ead1a9" radius={.0075} dash={.022} gap={.022} />
          {i % 2 === 0 && <Seams paths={[[[0, -.177, .01], [0, -.064, .01]],
            [[-.05, -.093, .012], [.05, -.145, .012]], [[.05, -.093, .012], [-.05, -.145, .012]]]}
            color="#f3d5a4" radius={.0073} dash={0} />}
        </group>
      ))}
    </group>
  )
}

const cloudOutline: [number, number][] = [
  [-.8, -.04], [-.76, .08], [-.65, .17], [-.53, .17], [-.48, .32], [-.34, .43], [-.2, .44],
  [-.07, .39], [.015, .32], [.105, .48], [.26, .56], [.425, .54], [.56, .43], [.61, .26],
  [.74, .23], [.84, .12], [.86, -.012], [.79, -.12], [.65, -.18], [.45, -.195], [.22, -.18],
  [.01, -.20], [-.2, -.22], [-.46, -.21], [-.665, -.17], [-.77, -.11],
]
const cloudGeometry = new ExtrudeGeometry(cutout(cloudOutline), {
  depth: .13, bevelThickness: .075, bevelSize: .068, bevelSegments: 4, steps: 1,
})

function Cloud() {
  return (
    <group position={[.43, 4.46, -.35]} rotation={[.02, -.065, .08]} scale={.94}>
      <Seams paths={[[[-.41, .30, -.05], [-.44, .967, -.07]], [[.35, .49, -.05], [.33, .94, -.07]]]}
        color="#8c8784" radius={.008} dash={0} />
      <mesh geometry={cloudGeometry} material={cloth('#8792a2', 'felt')} />
      <Seams paths={[[...cloudOutline, cloudOutline[0]].map(([x, y]) => [x * .983, y, .205])]}
        color="#e0cdb5" radius={.012} dash={.043} gap={.037} />
      <Seams paths={[[[-.59, -.016, .205], [-.53, .028, .206], [-.43, .035, .205], [-.34, -.014, .206]],
        [[.26, .19, .205], [.325, .25, .206], [.429, .248, .205], [.49, .195, .205]]]}
        color="#777a86" radius={.012} dash={0} />
    </group>
  )
}

export const floorY = .87

export function Village() {
  return (
    <>
      <Cottage p={[-1.01, floorY, -.9]} scale={1.08} turn={.20} wall="#ab6459" roof="#77625c" plaid />
      <Cottage p={[.015, floorY, -1.39]} scale={1.20} turn={-.075} wall="#977750" roof="#4d6558" />
      <Cottage p={[1.05, floorY, -.88]} scale={1.15} turn={-.23} wall="#bf8c68" roof="#933645" plaid />
      <Tree p={[-1.61, floorY, -.29]} scale={1.16} turn={.28} />
      <Tree p={[1.66, floorY, -.17]} scale={.89} turn={-.21} />
      <Tree p={[-.94, floorY, -1.48]} scale={1.57} turn={.08} />
      <Tree p={[.92, floorY, -1.42]} scale={1.31} turn={-.22} />
      <Tree p={[1.77, floorY, .49]} scale={.62} turn={.17} />
      <Lamp p={[-1.51, floorY, .68]} />
      <Fence p={[-1.50, floorY, 1.12]} turn={.56} />
      <Fence p={[1.51, floorY, 1.032]} turn={-.64} />
      <Sprig p={[-1.12, floorY, 1.58]} scale={.82} turn={.14} />
      <Sprig p={[1.27, floorY, 1.49]} scale={.91} turn={-.3} />
      <Sprig p={[-1.73, floorY, .98]} scale={.67} />
      <Sprig p={[1.75, floorY, .80]} scale={.73} />
      <Bunting />
      <Cloud />
      <pointLight position={new Vector3(.85, 1.62, -.22)} color={c.amber} intensity={.9} distance={2.8} decay={2} />
      <pointLight position={[-.92, 1.56, -.22]} color={c.amber} intensity={.6} distance={2.3} decay={2} />
    </>
  )
}
