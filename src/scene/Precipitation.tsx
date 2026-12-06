import { useFrame, useThree } from '@react-three/fiber'
import { gsap } from 'gsap'
import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import {
  BufferAttribute, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, MeshBasicMaterial, Object3D,
  RingGeometry, ShaderMaterial, Vector2, Vector3, Mesh,
} from 'three'
import { rainEases, type Payoff, type WeatherLevel } from '../weather'
import { cloth, randomFrom } from './textiles'
import { Seams, stuffedPanel, type Point } from './geometry'
import { clouds, cottages, floorY, globeCenter, globeRadius, soloRegion } from './staging'

const shower = [
  { count: 0, speed: 0, wind: 0, length: 0, opacity: 0, width: 0 },
  { count: 104, speed: 3.0, wind: .04, length: .19, opacity: .84, width: 1.9 },
  { count: 200, speed: 3.9, wind: .10, length: .25, opacity: .88, width: 2.1 },
  { count: 352, speed: 5.08, wind: .22, length: .31, opacity: .92, width: 2.3 },
  { count: 600, speed: 5.9, wind: .38, length: .40, opacity: .97, width: 2.65 },
  // The deluge after the last snowflake melts: the wettest moment of the run.
  { count: 760, speed: 6.3, wind: .46, length: .44, opacity: 1, width: 2.85 },
] as const
// Index into `shower`: the weather level, or 5 for the deluge that follows the payoff.
type Intensity = WeatherLevel | 5

const maximumDrops = shower[5].count
const splashCount = 210
const innerRadiusSquared = (globeRadius - .051) ** 2
const splashY = floorY + .029
// Landing targets stay on the quilt well inside the glass.
const floorReach = 1.86

const roofBounds = cottages.map(({ p, turn, scale, rise }) => ({
  p, cosine: Math.cos(turn), sine: Math.sin(turn), scale, rise,
}))

const eaves = roofBounds.flatMap(({ p, cosine, sine, scale, rise }) => [-1, 1].flatMap((side) =>
  [-.30, .04, .36].map((z) => ({
    x: p[0] + (side * .625 * cosine + z * sine) * scale,
    z: p[2] + (-side * .625 * sine + z * cosine) * scale,
    y: floorY + .90 * scale * rise,
  })),
))

type Cover = { position: Vector3; radius: number; active: boolean }
export type RainSource = { position: Vector3; spread: number; region: [number, number] }

function collisionHeight(x: number, z: number, covers: Cover[]) {
  let height = splashY
  for (const roof of roofBounds) {
    const dx = x - roof.p[0]
    const dz = z - roof.p[2]
    const width = Math.abs(dx * roof.cosine - dz * roof.sine) / roof.scale
    const depth = Math.abs(dx * roof.sine + dz * roof.cosine) / roof.scale
    if (width < .62 && depth < .52) height = Math.max(height, floorY + (1.70 - width * 1.14) * roof.scale * roof.rise)
  }
  for (const cover of covers) {
    if (!cover.active) continue
    const { x: ux, y: uy, z: uz } = cover.position
    const radius = (x - ux) ** 2 + (z - uz) ** 2
    if (radius < cover.radius ** 2) height = Math.max(height, uy - .057 - radius * .58)
  }
  return height
}

function inside(x: number, y: number, z: number) {
  return y >= splashY - .009 && x * x + z * z + (y - globeCenter) ** 2 < innerRadiusSquared
}

function createStorm() {
  let random = randomFrom(745)
  const drops = Array.from({ length: maximumDrops }, () => ({
    x: 0, y: 0, z: 0, top: 0, speed: 1, vx: 0, vz: 0, length: 0, glint: 0, delay: 0,
  }))
  const splashes = Array.from({ length: splashCount }, () => ({ x: 0, y: 0, z: 0, age: 1, lean: 0, size: 1 }))
  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3))
  geometry.setIndex([0, 1, 2, 2, 1, 3])
  const count = maximumDrops + splashCount * 3 + eaves.length
  const starts = new InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage)
  const ends = new InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage)
  const finish = new InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage)
  geometry.setAttribute('dropStart', starts)
  geometry.setAttribute('dropEnd', ends)
  geometry.setAttribute('dropStyle', finish)
  geometry.instanceCount = 0
  let index = 0
  let splashIndex = 0
  let splashClock = 0
  let elapsed = 0
  let activeDrops = 0

  // Each drop leaves the underside of its cloud and is aimed at a point on the quilt inside that
  // cloud's share of the village, so the shower fans out over every character rather than a column.
  function spawn(drop: typeof drops[number], source: RainSource, region: [number, number], level: Intensity, delay: number) {
    const preset = shower[level]
    const cloud = source.position
    let tx = 0
    let tz = 0
    for (let attempt = 0; attempt < 8; attempt++) {
      tx = region[0] + random() * (region[1] - region[0])
      // Most drops land in the open front of the village, where the camera can see them.
      tz = random() < .78 ? .15 + random() * 1.72 : -1.5 + random() * 1.65
      if (tx * tx + tz * tz < floorReach * floorReach) break
    }
    // Start halfway between the cloud and the landing point, so the shower is already wide as it leaves the cloud.
    drop.x = tx + (cloud.x - tx) * .5 + (random() - .5) * source.spread * .5
    const overhang = Math.max(0, Math.abs(drop.x - cloud.x) - source.spread * .8)
    drop.y = cloud.y - random() * .073 - overhang * .9
    drop.top = drop.y + .019 + random() * .05
    drop.z = cloud.z + .3 + random() * .45
    if (!inside(drop.x, drop.y, drop.z)) drop.z = cloud.z + .1
    drop.speed = .82 + random() * .40
    const fall = Math.max(.2, (drop.y - floorY) / (drop.speed * Math.max(preset.speed, 1)))
    drop.vx = (tx - drop.x) / fall + preset.wind * (random() * .6 + .2)
    drop.vz = (tz - drop.z) / fall
    drop.length = .72 + random() * .60
    drop.glint = .58 + random() * .42
    drop.delay = random() * delay
  }

  function segment(x: number, y: number, z: number, endX: number, endY: number, endZ: number, opacity: number, thickness: number, tail: number) {
    starts.setXYZ(index, x, y, z)
    ends.setXYZ(index, endX, endY, endZ)
    finish.setXYZ(index++, opacity, thickness, tail)
  }

  function reset() {
    random = randomFrom(745)
    activeDrops = splashIndex = splashClock = elapsed = 0
    for (const splash of splashes) splash.age = 1
    geometry.instanceCount = 0
  }

  function frame(level: Intensity, delta: number, sources: RainSource[], covers: Cover[], calm: boolean, onSplash?: () => void, moving = true) {
    if (sources.length === 0) return
    const preset = shower[level]
    const active = Math.floor(preset.count * (calm ? .25 : 1))
    const regionOf = (i: number) => sources.length > 1 ? sources[i % sources.length].region : soloRegion
    const sourceOf = (i: number) => sources[i % sources.length]
    index = 0
    elapsed += delta
    splashClock += delta
    for (let i = activeDrops; i < active; i++) {
      const drop = drops[i]
      spawn(drop, sourceOf(i), regionOf(i), level, .18)
      if (i % 5 < 3) {
        // Start part of a new shower mid-fall so the first frame is not an empty sky.
        const head = .09 + random() * .45
        const time = head / (drop.speed * preset.speed)
        drop.delay = 0
        drop.y -= head
        drop.x += drop.vx * time
        drop.z += drop.vz * time
      }
    }
    activeDrops = active
    // A slow, uneven gust keeps the slant from looking mechanical.
    const gust = (Math.sin(elapsed * .9) + Math.sin(elapsed * 2.3 + 1.1) * .5) * preset.wind * .35

    for (let i = 0; i < active; i++) {
      const drop = drops[i]
      if (drop.delay > 0) {
        drop.delay -= delta
        continue
      }
      const speed = drop.speed * preset.speed
      drop.x += (drop.vx + gust) * delta
      drop.y -= speed * delta
      drop.z += drop.vz * delta

      const height = collisionHeight(drop.x, drop.z, covers)
      if (drop.y <= height || !inside(drop.x, drop.y, drop.z)) {
        if (drop.y <= height && inside(drop.x, height + .010, drop.z) && moving && random() < (level > 2 ? .86 : .74)) {
          const splash = splashes[splashIndex++ % splashCount]
          splash.x = drop.x
          splash.y = height + .012
          splash.z = drop.z
          splash.age = 0
          splash.lean = random() * 2 - 1
          // Roof and umbrella hits throw a larger crown than the quilt.
          splash.size = height > splashY + .05 ? 1.35 : 1
          if (height === splashY && splashClock > .73 - level * .085 && onSplash && !calm) {
            splashClock = 0
            onSplash()
          }
        }
        spawn(drop, sourceOf(i), regionOf(i), level, .095)
        continue
      }

      const length = preset.length * drop.length
      const dt = Math.min(length, drop.top - drop.y) / speed
      const x = drop.x - (drop.vx + gust) * dt
      const y = drop.y + speed * dt
      const z = drop.z - drop.vz * dt
      if (dt > .004 && inside(x, y, z)) {
        segment(drop.x, drop.y, drop.z, x, y, z, preset.opacity * drop.glint * (calm ? .63 : 1), preset.width, .30)
      }
    }

    if (moving && !calm) {
      for (const splash of splashes) {
        splash.age += delta
        if (splash.age >= .28) continue
        const phase = splash.age / .28
        const spread = (.026 + phase * (.074 + level * .016)) * splash.size
        const lift = Math.sin(phase * Math.PI) * (.098 + level * .018) * splash.size
        const opacity = (1 - phase) ** .6 * (.74 + level * .06)
        for (let ray = -1; ray <= 1; ray++) {
          const x = splash.x + ray * spread + lift * splash.lean * .18
          const y = splash.y + lift * (ray === 0 ? 1 : .69)
          const z = splash.z + spread * (.38 * ray + splash.lean * .48)
          if (inside(x, y, z)) segment(x, y, z, splash.x, splash.y, splash.z, opacity, 1.8, .38)
        }
      }

      if (level >= 2) eaves.forEach(({ x, y, z }, i) => {
        if (level === 2 && i % 3 !== 0) return
        const phase = (elapsed * (.86 + level * .26) + i * .618) % 1
        if (phase > .73) return
        const fall = phase ** 2 * .74
        const tip = y - fall
        if (inside(x, tip, z) && inside(x, tip + .092, z)) {
          segment(x, tip, z, x - .008, Math.min(y + .015, tip + .10), z, .84, 1.85, .36)
        }
      })
    }

    geometry.instanceCount = index
    starts.needsUpdate = ends.needsUpdate = finish.needsUpdate = true
  }

  return { geometry, frame, reset }
}

const rainMaterial = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: DoubleSide,
  toneMapped: false,
  uniforms: { resolution: { value: new Vector2(1, 1) }, thickness: { value: 1 } },
  vertexShader: `
    uniform vec2 resolution;
    uniform float thickness;
    attribute vec3 dropStart;
    attribute vec3 dropEnd;
    attribute vec3 dropStyle;
    varying vec2 streak;
    varying vec2 strength;

    void main() {
      vec4 start = projectionMatrix * modelViewMatrix * vec4(dropStart, 1.0);
      vec4 end = projectionMatrix * modelViewMatrix * vec4(dropEnd, 1.0);
      vec2 direction = (end.xy / end.w - start.xy / start.w) * resolution;
      vec2 side = vec2(-direction.y, direction.x) / max(length(direction), .001);
      vec4 samplePoint = mix(start, end, position.y);
      samplePoint.xy += side * position.x * dropStyle.y * thickness * mix(1.0, .52, position.y) * samplePoint.w / resolution;
      streak = position.xy;
      strength = dropStyle.xz;
      gl_Position = samplePoint;
    }
  `,
  fragmentShader: `
    varying vec2 streak;
    varying vec2 strength;
    void main() {
      float stripe = 1.0 - smoothstep(.39, 1.0, abs(streak.x));
      float head = smoothstep(0.0, .075, streak.y);
      float tail = 1.0 - smoothstep(.59, 1.0, streak.y);
      vec3 color = mix(vec3(.51,.72,.94), vec3(.83,.93,1.0), stripe * (1.0 - streak.y));
      gl_FragColor = vec4(color, strength.x * stripe * head * tail * mix(1.0, strength.y, streak.y));
      #include <colorspace_fragment>
    }
  `,
})

const puddle = stuffedPanel([
  [-.365, .018], [-.329, -.112], [-.212, -.174], [-.074, -.154], [.081, -.182],
  [.259, -.145], [.361, -.047], [.344, .061], [.223, .133], [.082, .121], [-.029, .181], [-.245, .134],
], [0, 0], .007)
const cast = cloth('#6189ad', 'velvet').clone()
cast.roughness = .34
cast.emissive.set('#45698f')
cast.emissiveIntensity = .3
const satin = cloth('#5a7e9f', 'velvet').clone()
satin.roughness = .32
satin.emissive.set('#3d5f80')
satin.emissiveIntensity = .26
const rippled = new RingGeometry(.911, 1, 36)

// The shallow pond that spreads over the quilt by the fourth shake. Its outline wobbles like a hand-cut patch.
const pond = stuffedPanel(Array.from({ length: 22 }, (_, i): [number, number] => {
  const angle = i / 22 * Math.PI * 2
  const wobble = 1 + .07 * Math.sin(angle * 3 + .6) + .045 * Math.sin(angle * 5 + 1.9)
  return [Math.cos(angle) * wobble, Math.sin(angle) * wobble * .96]
}), [0, 0], .009, 88)
const pondStitches: Point[][] = [.78, .52].map((fraction) => pond.seam(fraction, .006))
const pondRipples: [number, number][] = [[-.62, .22], [-.18, -.48], [.38, .30], [.70, -.18], [-.40, -.30], [.08, .58], [.22, -.08], [-.78, -.12], [.55, .62]]
// Pond placement and size per weather level: it starts merging around the dolls at shake three
// and covers most of the visible quilt at shake four, inside the platform edge.
const pondStages: { z: number; size: number }[] = [
  { z: 1.05, size: 0 }, { z: 1.05, size: 0 }, { z: 1.05, size: 0 }, { z: 1.0, size: .86 }, { z: .40, size: 1.52 },
]

type Swatch = { position: [number, number]; rotation: number; sizes: [number, number, number, number, number] }
const swatches: Swatch[] = [
  { position: [-.57, 1.50], rotation: .12, sizes: [0, .32, 1, 1.3, 1.35] },
  { position: [.60, 1.52], rotation: -.06, sizes: [0, .36, 1.05, 1.32, 1.35] },
  { position: [-.10, 1.74], rotation: .30, sizes: [0, .24, .7, 1.1, 1.2] },
  { position: [-1.14, 1.20], rotation: -.22, sizes: [0, .26, .86, 1.2, 1.3] },
  { position: [1.16, 1.24], rotation: .18, sizes: [0, .28, .9, 1.22, 1.3] },
  { position: [-.23, .68], rotation: .12, sizes: [0, .20, .66, 1.0, 1.2] },
  { position: [1.32, .46], rotation: -.28, sizes: [0, .22, .7, 1.05, 1.2] },
  { position: [-1.32, .36], rotation: .40, sizes: [0, 0, .62, 1.0, 1.15] },
  { position: [.52, .30], rotation: -.5, sizes: [0, 0, .56, .95, 1.1] },
]
// Keep every patch inside the quilt's edge, whatever the stage.
const swatchLimit = (x: number, z: number) => Math.max(.2, (1.95 - Math.hypot(x, z)) / .37)

function Ripples({ rings, positions, color = '#c6d6e3' }: {
  rings: RefObject<Mesh[]>; positions: [number, number][]; color?: string
}) {
  return positions.map(([x, y], j) => (
    <mesh key={j} ref={(mesh) => { if (mesh) rings.current[j] = mesh }}
      geometry={rippled} position={[x, y, .014]} scale={[.08, .045, 1]} renderOrder={3}>
      <meshBasicMaterial color={color} transparent opacity={0} depthWrite={false} />
    </mesh>
  ))
}

function Puddles({ level, reducedMotion }: { level: WeatherLevel; reducedMotion: boolean }) {
  const pool = useRef<Group>(null)
  const pondRef = useRef<Group>(null)
  const pondScale = useRef<Group>(null)
  const patches = useRef<Group[]>([])
  const patchRings = useRef<Mesh[][]>(swatches.map(() => []))
  const pondRings = useRef<Mesh[]>([])
  const time = useRef(0)
  const invalidate = useThree((state) => state.invalidate)

  useLayoutEffect(() => {
    const group = pool.current!
    const water = pondRef.current!
    const scale = pondScale.current!
    if (level === 0) {
      group.visible = false
      patches.current.forEach((patch) => patch.scale.set(0, 0, 1))
      scale.scale.set(0, 0, 1)
      water.position.z = pondStages[0].z
      time.current = 0
      invalidate()
      return
    }
    group.visible = true
    const stage = pondStages[level]
    const sizes = swatches.map(({ position: [x, z], sizes }) => Math.min(sizes[level], swatchLimit(x, z)))
    if (reducedMotion) {
      patches.current.forEach((patch, i) => patch.scale.set(sizes[i], sizes[i], 1))
      scale.scale.set(stage.size, stage.size, 1)
      water.position.z = stage.z
      invalidate()
      return
    }
    const timeline = gsap.timeline({ onUpdate: invalidate })
    patches.current.forEach((patch, i) => {
      timeline.to(patch.scale, { x: sizes[i], y: sizes[i], z: 1, duration: .9, ease: 'sine.out' }, .15 + i * .05)
    })
    timeline.to(scale.scale, { x: stage.size, y: stage.size * .97, z: 1, duration: 1.5, ease: 'sine.inOut' }, .35)
      .to(water.position, { z: stage.z, duration: 1.5, ease: 'sine.inOut' }, .35)
    return () => { timeline.kill() }
  }, [invalidate, reducedMotion, level])

  useFrame((_, delta) => {
    if (level < 1 || reducedMotion) return
    time.current += delta
    const speed = 1.10 + level * .2
    const animate = (ring: Mesh | undefined, i: number, reach: number) => {
      if (!ring || !(ring.material instanceof MeshBasicMaterial)) return
      const phase = (time.current * speed + i * .372) % 1
      ring.scale.set(.045 + phase * reach, .031 + phase * reach * .6, 1)
      ring.material.opacity = Math.sin(phase * Math.PI) * .78 * (1 - phase)
    }
    patchRings.current.forEach((rings, i) => rings.forEach((ring, j) => animate(ring, i * 3 + j, .23)))
    if (level >= 3) pondRings.current.forEach((ring, i) => animate(ring, i * 1.7, .16))
  })

  return (
    <group ref={pool} visible={false}>
      <group ref={pondRef} position={[0, floorY + .013, pondStages[0].z]} rotation={[-Math.PI / 2, 0, .08]}>
        <group ref={pondScale} scale={[0, 0, 1]}>
          <mesh geometry={pond.geometry} material={satin} />
          <Seams paths={[pond.seam(.965, .004)]} color="#c6d3dd" radius={.009} dash={.032} gap={.026} />
          <Seams paths={[pond.seam(1, .001)]} color="#566f86" radius={.011} dash={0} />
          <Seams paths={pondStitches} color="#8ea6bc" radius={.005} dash={.022} gap={.04} />
          <Ripples rings={pondRings} positions={pondRipples} color="#d3e2ee" />
        </group>
      </group>
      {swatches.map(({ position: [x, z], rotation }, i) => (
        <group key={i} position={[x, floorY + .024 + (i % 2) * .003, z]} rotation={[-Math.PI / 2, 0, rotation]}>
          <group ref={(group) => { if (group) patches.current[i] = group }} scale={[0, 0, 1]}>
            <mesh geometry={puddle.geometry} material={cast} />
            <Seams paths={[puddle.seam(.91, .008)]} color="#c6d3dd" radius={.008} dash={.027} gap={.025} />
            <Seams paths={[[[-.232, -.039, .010], [-.174, .019, .012], [-.081, .041, .013]],
              [[.094, -.078, .013], [.162, -.076, .012], [.217, -.047, .010]]]}
              color={i % 2 ? '#e0b691' : '#a5bcd4'} radius={.0055} dash={.022} gap={.014} />
            <Ripples rings={{ current: patchRings.current[i] }} positions={[[.046, -.014], [-.079, .024], [.116, -.050]]} />
          </group>
        </group>
      ))}
    </group>
  )
}

export function Precipitation({ root, level, payoff, reducedMotion, onSplash }: {
  root: RefObject<Group | null>
  level: WeatherLevel
  payoff: Payoff
  reducedMotion: boolean
  onSplash: () => void
}) {
  const storm = useMemo(createStorm, [])
  const { invalidate, size } = useThree()
  const sources = useMemo<RainSource[]>(() => clouds.map(({ position, spread, region }) => ({
    position: new Vector3(...position), spread, region,
  })), [])
  const raining = useMemo<RainSource[]>(() => [], [])
  const emitters = useRef<(Object3D | undefined)[]>([])
  const pivots = useRef<(Object3D | undefined)[]>([])
  const umbrellas = useRef<(Object3D | undefined)[]>([])
  const covers = useMemo(() => [
    { position: new Vector3(.17, 2.98, 1.55), radius: .64, active: false },
    { position: new Vector3(-1.04, 2.86, 1.42), radius: .51, active: false },
  ], [])
  const calm = rainEases(payoff)
  const intensity: Intensity = level === 4 && payoff === 'complete' ? 5 : level

  function sampleRig() {
    const scene = root.current
    if (!scene) return
    if (!emitters.current[0]) emitters.current = sources.map((_, i) => scene.getObjectByName(`rain-emitter-${i}`))
    if (!pivots.current[0]) pivots.current = sources.map((_, i) => scene.getObjectByName(`cloud-pivot-${i}`))
    if (!umbrellas.current[0]) umbrellas.current = ['opening-umbrella', 'optimist-umbrella'].map((name) => scene.getObjectByName(name))
    raining.length = 0
    sources.forEach((source, i) => {
      const emitter = emitters.current[i]
      if (emitter) scene.worldToLocal(emitter.getWorldPosition(source.position))
      // The newcomer only rains once it has drifted into place.
      if (i === 0 || (pivots.current[i]?.visible && pivots.current[i]?.userData.raining)) raining.push(source)
    })
    covers.forEach((cover, i) => {
      const prop = umbrellas.current[i]
      cover.active = level >= i + 2 && (!!prop?.visible && prop.position.y > 1.63 || reducedMotion)
      if (prop?.visible) scene.worldToLocal(prop.getWorldPosition(cover.position))
    })
  }

  useLayoutEffect(() => {
    rainMaterial.uniforms.resolution.value.set(size.width, size.height)
    // Thicken the streaks on small canvases so the rain survives phone-sized recordings.
    rainMaterial.uniforms.thickness.value = size.width < 560 ? 1.6 : size.width < 900 ? 1.4 : 1.3
  }, [size.height, size.width])

  useLayoutEffect(() => {
    if (level === 0) storm.reset()
    if (reducedMotion && level > 0) {
      storm.reset()
      sampleRig()
      for (let i = 0; i < 23; i++) storm.frame(intensity, .044, raining, covers, calm, undefined, false)
    }
    invalidate()
  }, [level, intensity, calm, reducedMotion, storm, invalidate])

  useLayoutEffect(() => () => storm.geometry.dispose(), [storm])
  useFrame((_, delta) => {
    if (level === 0 || reducedMotion) return
    sampleRig()
    storm.frame(intensity, Math.min(delta, .069), raining, covers, calm, onSplash)
  })

  return (
    <>
      <mesh name="rain-streaks" geometry={storm.geometry} material={rainMaterial} frustumCulled={false} renderOrder={4} />
      <Puddles level={level} reducedMotion={reducedMotion} />
    </>
  )
}
