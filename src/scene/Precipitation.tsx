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
import { clouds, cottages, floorY, globeCenter, globeRadius } from './staging'

const shower = [
  { count: 0, speed: 0, wind: 0, length: 0, opacity: 0, width: 0 },
  { count: 73, speed: 3.0, wind: .04, length: .178, opacity: .77, width: 1.65 },
  { count: 154, speed: 3.9, wind: .13, length: .234, opacity: .83, width: 1.84 },
  { count: 308, speed: 5.08, wind: .44, length: .294, opacity: .88, width: 2.06 },
  { count: 506, speed: 6.15, wind: .98, length: .357, opacity: .94, width: 2.29 },
] as const

const maximumDrops = shower[4].count
const splashCount = 76
const innerRadiusSquared = (globeRadius - .051) ** 2
const splashY = floorY + .029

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
    x: 0, y: 0, z: 0, top: 0, speed: 1, sideways: 0, depth: 0, length: 0, glint: 0, delay: 0,
  }))
  const splashes = Array.from({ length: splashCount }, () => ({ x: 0, y: 0, z: 0, age: 1, lean: 0 }))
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

  function spawn(drop: typeof drops[number], cloud: Vector3, side: number, delay: number) {
    const across = (random() - .5) * 1.24
    drop.x = cloud.x + across
    drop.y = cloud.y - random() * .073
    drop.top = cloud.y + .019
    drop.z = cloud.z + (random() - .34) * .41
    drop.speed = .78 + random() * .48
    drop.sideways = (random() - .5) * 2.04 + across * .80 + side * .12
    drop.depth = (random() - .16) * 4.3
    drop.length = .72 + random() * .60
    drop.glint = .65 + random() * .34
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

  function frame(level: WeatherLevel, delta: number, sources: Vector3[], covers: Cover[], calm: boolean, onSplash?: () => void, moving = true) {
    const preset = shower[level]
    const active = Math.floor(preset.count * (calm ? .10 : 1))
    index = 0
    elapsed += delta
    splashClock += delta
    for (let i = activeDrops; i < active; i++) {
      const drop = drops[i]
      spawn(drop, sources[i % 2], i % 2 ? 1 : -1, .18)
      if (i % 5 < 3) {
        drop.delay = 0
        drop.y -= .09 + random() * .45
      }
    }
    activeDrops = active

    for (let i = 0; i < active; i++) {
      const drop = drops[i]
      if (drop.delay > 0) {
        drop.delay -= delta
        continue
      }
      const speed = drop.speed * preset.speed
      const side = drop.sideways * (.72 + level * .11) + preset.wind
      const depth = drop.depth * (.83 + level * .17)
      drop.x += side * delta
      drop.y -= speed * delta
      drop.z += depth * delta

      const height = collisionHeight(drop.x, drop.z, covers)
      if (drop.y <= height || !inside(drop.x, drop.y, drop.z)) {
        if (drop.y <= height && inside(drop.x, height + .010, drop.z) && moving
          && (height === splashY || level > 1) && random() < (level > 2 ? .69 : .52)) {
          const splash = splashes[splashIndex++ % splashCount]
          splash.x = drop.x
          splash.y = height + .012
          splash.z = drop.z
          splash.age = 0
          splash.lean = random() * 2 - 1
          if (height === splashY && splashClock > .73 - level * .085 && onSplash && !calm) {
            splashClock = 0
            onSplash()
          }
        }
        spawn(drop, sources[i % 2], i % 2 ? 1 : -1, .095)
        continue
      }

      const length = preset.length * drop.length
      const dt = Math.min(length, drop.top - drop.y) / speed
      const x = drop.x - side * dt
      const y = drop.y + speed * dt
      const z = drop.z - depth * dt
      if (dt > .004 && inside(x, y, z)) {
        segment(drop.x, drop.y, drop.z, x, y, z, preset.opacity * drop.glint * (calm ? .63 : 1), preset.width, .30)
      }
    }

    if (moving && !calm) {
      for (const splash of splashes) {
        splash.age += delta
        if (splash.age >= .255) continue
        const phase = splash.age / .255
        const spread = .023 + phase * (.066 + level * .014)
        const lift = Math.sin(phase * Math.PI) * (.087 + level * .016)
        const opacity = (1 - phase) ** .6 * (.66 + level * .064)
        for (let ray = -1; ray <= 1; ray++) {
          const x = splash.x + ray * spread + lift * splash.lean * .18
          const y = splash.y + lift * (ray === 0 ? 1 : .69)
          const z = splash.z + spread * (.38 * ray + splash.lean * .48)
          if (inside(x, y, z)) segment(x, y, z, splash.x, splash.y, splash.z, opacity, 1.59, .38)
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
  uniforms: { resolution: { value: new Vector2(1, 1) } },
  vertexShader: `
    uniform vec2 resolution;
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
      samplePoint.xy += side * position.x * dropStyle.y * mix(1.0, .52, position.y) * samplePoint.w / resolution;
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
const cast = cloth('#537eaa', 'velvet').clone()
cast.roughness = .30
cast.emissive.set('#4a78ac')
cast.emissiveIntensity = .35
const rippled = new RingGeometry(.911, 1, 36)
const swatches: { position: Point; rotation: number; size: number }[] = [
  { position: [-.57, floorY + .027, 1.72], rotation: .12, size: 1 },
  { position: [.60, floorY + .027, 1.64], rotation: -.06, size: 1.08 },
  { position: [-.23, floorY + .021, .68], rotation: .12, size: .78 },
  { position: [1.38, floorY + .021, .49], rotation: -.28, size: .84 },
]

function Puddles({ level, reducedMotion }: { level: WeatherLevel; reducedMotion: boolean }) {
  const pool = useRef<Group>(null)
  const rings = useRef<Mesh[]>([])
  const time = useRef(0)
  const invalidate = useThree((state) => state.invalidate)
  const size = [0, 0, .76, 1.06, 1.33][level]

  useLayoutEffect(() => {
    const group = pool.current!
    if (size === 0) {
      group.visible = false
      group.children.forEach((child) => child.scale.set(0, 0, 1))
      time.current = 0
      invalidate()
      return
    }
    group.visible = true
    // Scale each patch around its own center on the quilt.
    const targets = group.children.map((child) => child.scale)
    if (reducedMotion) {
      gsap.set(targets, { x: size, y: size, z: 1 })
      invalidate()
      return
    }
    const tween = gsap.to(targets, { x: size, y: size, z: 1, duration: .58, stagger: .05, ease: 'sine.out', onUpdate: invalidate })
    return () => { tween.kill() }
  }, [invalidate, reducedMotion, size])

  useFrame((_, delta) => {
    if (level < 2 || reducedMotion) return
    time.current += delta
    rings.current.forEach((ring, i) => {
      if (!ring || !(ring.material instanceof MeshBasicMaterial)) return
      const phase = (time.current * (1.10 + level * .18) + i * .372) % 1
      ring.scale.set(.045 + phase * .230, .031 + phase * .136, 1)
      ring.material.opacity = Math.sin(phase * Math.PI) * .72 * (1 - phase)
    })
  })

  return (
    <group ref={pool} visible={false}>
      {swatches.map(({ position, rotation, size }, i) => (
        <group key={i} position={position} rotation={[-Math.PI / 2, 0, rotation]}>
          <group scale={[size, size, 1]}>
            <mesh geometry={puddle.geometry} material={cast} />
            <Seams paths={[puddle.seam(.91, .008)]} color="#b8cee3" radius={.009} dash={.027} gap={.025} />
            <Seams paths={[[[-.232, -.039, .010], [-.174, .019, .012], [-.081, .041, .013]],
              [[.094, -.078, .013], [.162, -.076, .012], [.217, -.047, .010]]]}
              color={i % 2 ? '#e0b691' : '#a5bcd4'} radius={.0055} dash={.022} gap={.014} />
            {[0, 1, 2].map((j) => (
              <mesh key={j} ref={(mesh) => { if (mesh) rings.current[i * 3 + j] = mesh }}
                geometry={rippled} position={[j === 2 ? .116 : j ? -.079 : .046, j === 2 ? -.050 : j ? .024 : -.014, .013]} scale={[.08, .045, 1]}
                visible={!reducedMotion} renderOrder={3}>
                <meshBasicMaterial color="#bcccd8" transparent opacity={0} depthWrite={false} />
              </mesh>
            ))}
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
  const sources = useMemo(() => clouds.map(({ position }) => new Vector3(...position)), [])
  const emitters = useRef<(Object3D | undefined)[]>([])
  const umbrellas = useRef<(Object3D | undefined)[]>([])
  const covers = useMemo(() => [
    { position: new Vector3(.17, 2.98, 1.55), radius: .64, active: false },
    { position: new Vector3(-1.04, 2.86, 1.42), radius: .51, active: false },
  ], [])
  const calm = rainEases(payoff)

  function sampleRig() {
    const scene = root.current
    if (!scene) return
    if (!emitters.current[0]) emitters.current = sources.map((_, i) => scene.getObjectByName(`rain-emitter-${i}`))
    if (!umbrellas.current[0]) umbrellas.current = ['opening-umbrella', 'optimist-umbrella'].map((name) => scene.getObjectByName(name))
    sources.forEach((source, i) => {
      const emitter = emitters.current[i]
      if (emitter) scene.worldToLocal(emitter.getWorldPosition(source))
    })
    covers.forEach((cover, i) => {
      const prop = umbrellas.current[i]
      cover.active = level >= i + 2 && (!!prop?.visible && prop.position.y > 1.63 || reducedMotion)
      if (prop?.visible) scene.worldToLocal(prop.getWorldPosition(cover.position))
    })
  }

  useLayoutEffect(() => {
    rainMaterial.uniforms.resolution.value.set(size.width, size.height)
  }, [size.height, size.width])

  useLayoutEffect(() => {
    if (level === 0) storm.reset()
    if (reducedMotion && level > 0) {
      storm.reset()
      sampleRig()
      for (let i = 0; i < 23; i++) storm.frame(level, .044, sources, covers, calm, undefined, false)
    }
    invalidate()
  }, [level, calm, reducedMotion, storm, invalidate])

  useLayoutEffect(() => () => storm.geometry.dispose(), [storm])
  useFrame((_, delta) => {
    if (level === 0 || reducedMotion) return
    sampleRig()
    storm.frame(level, Math.min(delta, .069), sources, covers, calm, onSplash)
  })

  return (
    <>
      <mesh name="rain-streaks" geometry={storm.geometry} material={rainMaterial} frustumCulled={false} renderOrder={4} />
      <Puddles level={level} reducedMotion={reducedMotion} />
    </>
  )
}
