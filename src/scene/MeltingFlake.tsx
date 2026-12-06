import { useThree } from '@react-three/fiber'
import { gsap } from 'gsap'
import { useLayoutEffect, useRef } from 'react'
import { Group, MeshBasicMaterial, RingGeometry } from 'three'
import { payoffTiming, type Payoff } from '../weather'
import { Glow, Puff, Seams, type Point } from './geometry'
import { meltLanding } from './staging'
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
    light.addColorStop(0, 'rgba(224,243,255,.40)')
    light.addColorStop(.28, 'rgba(190,225,252,.23)')
    light.addColorStop(1, 'rgba(151,195,245,0)')
    ctx.fillStyle = light
    ctx.fillRect(0, 0, 128, 128)
  }),
  transparent: true,
  depthWrite: false,
  toneMapped: false,
})
const dripMaterial = new MeshBasicMaterial({ color: '#b7daf9', toneMapped: false })
const reflection = new MeshBasicMaterial({ color: '#edfaff', toneMapped: false })
const impactRing = new RingGeometry(.84, 1, 36)

const start: Point = [0.02, 4.57, 1.16]
const convert: Point = [-.43, 1.40, 1.81]

export function MeltingFlake({ payoff, reducedMotion }: { payoff: Payoff; reducedMotion: boolean }) {
  const flake = useRef<Group>(null)
  const drip = useRef<Group>(null)
  const splash = useRef<Group>(null)
  const opacity = useRef<MeshBasicMaterial>(null)
  const invalidate = useThree((state) => state.invalidate)

  useLayoutEffect(() => {
    const crystal = flake.current!
    const water = drip.current!
    const ripple = splash.current!
    const timeline = gsap.timeline({ onUpdate: invalidate })
    if (payoff === 'flake') {
      crystal.position.set(...start)
      crystal.scale.setScalar(1)
      crystal.rotation.set(.04, -.16, .13)
      if (reducedMotion) {
        crystal.position.set(-.08, 3.83, 1.59)
      } else {
        const length = payoffTiming.flake / 1000
        timeline.to(crystal.position, { y: convert[1], duration: length, ease: 'sine.in' }, 0)
          .to(crystal.position, { x: -.39, z: 1.86, duration: length * .65, ease: 'sine.inOut' }, 0)
          .to(crystal.position, { x: convert[0], z: convert[2], duration: length * .35, ease: 'sine.inOut' }, length * .65)
          .to(crystal.rotation, { x: -.10, y: .15, z: .66, duration: length, ease: 'sine.inOut' }, 0)
          .to(crystal.scale, { x: .08, y: .08, z: .08, duration: .15, ease: 'power2.in' }, length - .16)
      }
    } else if (payoff === 'drop') {
      water.position.set(...convert)
      if (!reducedMotion) {
        timeline.to(water.position, { x: meltLanding[0], y: meltLanding[1] + .012, z: meltLanding[2],
          duration: payoffTiming.drop / 1000, ease: 'power2.in' })
      }
    } else if (payoff === 'beat') {
      ripple.scale.setScalar(reducedMotion ? .75 : .23)
      opacity.current!.opacity = .8
      if (!reducedMotion) {
        timeline.to(ripple.scale, { x: 1, y: .65, z: 1, duration: .46, ease: 'power2.out' }, 0)
          .to(opacity.current!, { opacity: 0, duration: .34 }, .12)
      }
    }
    invalidate()
    return () => { timeline.kill() }
  }, [invalidate, payoff, reducedMotion])

  return (
    <>
      <group ref={flake} name="last-snowflake" visible={payoff === 'flake'}>
        <Glow p={[0, 0, -.027]} width={.74} height={.74} material={haloMaterial} />
        <Seams paths={crystal} color="#e6f6ff" radius={.011} dash={0} />
        <Puff s={[.026, .026, .015]} material={reflection} />
      </group>
      <group ref={drip} name="melted-raindrop" visible={payoff === 'drop'}>
        <Glow p={[0, -.005, -.027]} width={.29} height={.33} material={haloMaterial} />
        <Puff s={[.043, .074, .025]} material={dripMaterial} />
        <Puff p={[-.011, -.018, .02]} s={[.011, .022, .007]} material={reflection} />
      </group>
      <group ref={splash} position={meltLanding} visible={payoff === 'beat'}>
        <mesh geometry={impactRing} rotation={[-Math.PI / 2, 0, 0]} scale={[.23, .15, 1]} renderOrder={5}>
          <meshBasicMaterial ref={opacity} color="#d4ebff" transparent depthWrite={false} />
        </mesh>
        <Seams paths={[[[0, 0, 0], [-.079, .103, .027]], [[0, 0, 0], [.073, .125, .019]],
          [[0, 0, 0], [.011, .151, -.017]]]} color="#c0e0fb" radius={.008} dash={0} />
      </group>
    </>
  )
}
