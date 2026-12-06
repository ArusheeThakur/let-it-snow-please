import { useThree } from '@react-three/fiber'
import { gsap } from 'gsap'
import { useLayoutEffect, useRef, type RefObject } from 'react'
import { DoubleSide, Group, MeshBasicMaterial, Object3D, RingGeometry, Vector3 } from 'three'
import { payoffTiming, type Payoff } from '../weather'
import { Glow, Puff, Seams, type Point } from './geometry'
import { floorY, meltLanding } from './staging'
import { canvasTexture } from './textiles'

const crystal = Array.from({ length: 6 }, (_, i) => {
  const angle = i * Math.PI / 3
  const point = (reach: number, side = 0): Point => [
    Math.cos(angle) * reach - Math.sin(angle) * side,
    Math.sin(angle) * reach + Math.cos(angle) * side, 0,
  ]
  return [
    [point(.006), point(.158)],
    [point(.080), point(.122, -.033)],
    [point(.080), point(.122, .033)],
    [point(.113), point(.145, -.021)],
    [point(.113), point(.145, .021)],
  ]
}).flat()

const haloMaterial = new MeshBasicMaterial({
  map: canvasTexture(128, (ctx) => {
    const light = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    light.addColorStop(0, 'rgba(240,250,255,.62)')
    light.addColorStop(.28, 'rgba(200,232,255,.32)')
    light.addColorStop(1, 'rgba(151,195,245,0)')
    ctx.fillStyle = light
    ctx.fillRect(0, 0, 128, 128)
  }),
  transparent: true,
  depthWrite: false,
  toneMapped: false,
})
const dripMaterial = new MeshBasicMaterial({ color: '#cfe9ff', toneMapped: false })
const reflection = new MeshBasicMaterial({ color: '#edfaff', toneMapped: false })
const impactRing = new RingGeometry(.84, 1, 36)

// Fallback marks for before the umbrella can be found, matching the middle umbrella's usual spot.
const fallbackApex: Point = [.17, 3.0, 1.56]
const fallbackStart: Point = [.30, 4.25, .30]
// The drop runs off the canopy's left side, toward the front, so it lands in the puddle in front of the dolls.
const runoff = new Vector3(-.94, 0, .34).normalize()
const canopyHeight = (reach: number) => -.046 * reach - .243 * reach * reach

function inRoot(root: Object3D, object: Object3D | undefined, local: Point, fallback: Point): Vector3 {
  if (!object) return new Vector3(...fallback)
  root.updateMatrixWorld()
  return root.worldToLocal(object.localToWorld(new Vector3(...local)))
}

export function MeltingFlake({ root, payoff, reducedMotion }: {
  root: RefObject<Group | null>; payoff: Payoff; reducedMotion: boolean
}) {
  const flake = useRef<Group>(null)
  const drip = useRef<Group>(null)
  const splash = useRef<Group>(null)
  const opacity = useRef<MeshBasicMaterial>(null)
  const landing = useRef(new Vector3(...meltLanding))
  const invalidate = useThree((state) => state.invalidate)

  useLayoutEffect(() => {
    const crystal = flake.current!
    const water = drip.current!
    const ripple = splash.current!
    const scene = root.current
    const umbrella = scene?.getObjectByName('opening-umbrella')
    const apex = scene ? inRoot(scene, umbrella, [0, .09, .05], fallbackApex) : new Vector3(...fallbackApex)
    const timeline = gsap.timeline({ onUpdate: invalidate })
    if (payoff === 'flake') {
      // It appears between the two clouds, a little in front of them.
      const emitters = [0, 1].map((i) => scene?.getObjectByName(`rain-emitter-${i}`))
      const from = scene && emitters[0] && emitters[1]
        ? inRoot(scene, emitters[0], [0, 0, 0], fallbackStart).lerp(inRoot(scene, emitters[1], [0, 0, 0], fallbackStart), .5)
        : new Vector3(...fallbackStart)
      from.y -= .08
      from.z = .55
      crystal.position.copy(from)
      crystal.scale.setScalar(.2)
      crystal.rotation.set(.04, -.16, .13)
      if (reducedMotion) {
        crystal.scale.setScalar(1)
        crystal.position.lerpVectors(from, apex, .55)
      } else {
        const length = payoffTiming.flake / 1000
        const drift = { t: 0 }
        timeline.to(crystal.scale, { x: 1, y: 1, z: 1, duration: .45, ease: 'back.out(2)' }, 0)
          .to(drift, {
            t: 1, duration: length - .55, ease: 'sine.inOut',
            onUpdate: () => {
              crystal.position.lerpVectors(from, apex, drift.t)
              crystal.position.x += Math.sin(drift.t * Math.PI * 2.4) * .2 * (1 - drift.t)
              crystal.position.y += Math.sin(drift.t * Math.PI) * .06
            },
          }, .12)
          .to(crystal.rotation, { x: -.10, y: .15, z: 1.2, duration: length, ease: 'sine.inOut' }, 0)
          .to(crystal.scale, { x: .7, y: .7, z: .7, duration: .2, ease: 'sine.out' }, length - .43)
          .to(crystal.scale, { x: .1, y: .1, z: .1, duration: .22, ease: 'power2.in' }, length - .22)
      }
    } else if (payoff === 'drop') {
      // The melt: a drop swells at the canopy's crown, runs down the cloth and falls off the edge.
      const path = [0, .4, .72, 1].map((reach) => scene
        ? inRoot(scene, umbrella, [runoff.x * .623 * reach, canopyHeight(reach) + .04 + (reach === 0 ? .05 : 0), runoff.z * .623 * reach + (reach === 0 ? .05 : 0)], fallbackApex)
        : new Vector3(...fallbackApex))
      const edge = path[path.length - 1]
      landing.current.set(edge.x - .03, floorY + .045, Math.min(edge.z + .04, 1.82))
      water.position.copy(path[0])
      water.scale.setScalar(reducedMotion ? 1 : .2)
      if (reducedMotion) {
        water.position.copy(landing.current).setY(landing.current.y + .02)
      } else {
        const length = payoffTiming.drop / 1000
        timeline.to(water.scale, { x: 1, y: 1, z: 1, duration: .16, ease: 'back.out(2)' }, 0)
          .to(water.position, { x: path[1].x, y: path[1].y, z: path[1].z, duration: .26, ease: 'sine.in' }, .16)
          .to(water.position, { x: path[2].x, y: path[2].y, z: path[2].z, duration: .17, ease: 'none' }, .42)
          .to(water.position, { x: path[3].x, y: path[3].y, z: path[3].z, duration: .1, ease: 'none' }, .59)
          .to(water.position, { x: landing.current.x, y: landing.current.y + .012, z: landing.current.z,
            duration: length - .72, ease: 'power2.in' }, .69)
      }
    } else if (payoff === 'beat') {
      ripple.position.copy(landing.current)
      ripple.scale.setScalar(reducedMotion ? 1.2 : .4)
      opacity.current!.opacity = 1
      if (!reducedMotion) {
        timeline.to(ripple.scale, { x: 2, y: 1.4, z: 2, duration: .75, ease: 'power2.out' }, 0)
          .to(opacity.current!, { opacity: 0, duration: .55 }, .45)
      }
    }
    invalidate()
    return () => { timeline.kill() }
  }, [invalidate, payoff, reducedMotion, root])

  return (
    <>
      <group ref={flake} name="last-snowflake" visible={payoff === 'flake'}>
        <group scale={1.8}>
          <Glow p={[0, 0, -.03]} width={1.05} height={1.05} material={haloMaterial} />
          <Glow p={[0, 0, -.027]} width={.5} height={.5} material={haloMaterial} />
          <Seams paths={crystal} color="#ffffff" radius={.014} dash={0} />
          <Puff s={[.03, .03, .017]} material={reflection} />
        </group>
      </group>
      <group ref={drip} name="melted-raindrop" visible={payoff === 'drop'}>
        <group scale={2.1}>
          <Glow p={[0, -.005, -.027]} width={.42} height={.46} material={haloMaterial} />
          <Puff s={[.043, .074, .025]} material={dripMaterial} />
          <Puff p={[-.011, -.018, .02]} s={[.011, .022, .007]} material={reflection} />
        </group>
      </group>
      <group ref={splash} position={meltLanding} visible={payoff === 'beat'}>
        <mesh geometry={impactRing} rotation={[-Math.PI / 2, 0, 0]} scale={[.23, .15, 1]} renderOrder={5}>
          <meshBasicMaterial ref={opacity} color="#e6f4ff" transparent depthWrite={false} side={DoubleSide} />
        </mesh>
        <Seams paths={[[[0, 0, 0], [-.079, .103, .027]], [[0, 0, 0], [.073, .125, .019]],
          [[0, 0, 0], [.011, .151, -.017]]]} color="#d9eeff" radius={.013} dash={0} />
      </group>
    </>
  )
}
