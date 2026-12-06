import { useFrame, useThree } from '@react-three/fiber'
import { gsap } from 'gsap'
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { Euler, Mesh, Object3D, PointLight, Quaternion, Vector3, type Group } from 'three'
import { rainEases, type Experience } from '../weather'
import type { DollName } from './Dolls'
import type { Point } from './geometry'
import { fairyCloth } from './Village'
import { clouds } from './staging'

const names: DollName[] = ['optimist', 'prepared', 'frustrated']
type Timeline = ReturnType<typeof gsap.timeline>

// The globe rocks about a point near the base seam, so the dome stays inside the frame.
const rockPivot = 1.1
const cloudPivot = (index: number, at: 'position' | 'settled' = 'position') => {
  const { sling } = clouds[index]
  const [x, y, z] = clouds[index][at]
  return { x, y: y + sling, z }
}

type Spring = { value: number; velocity: number; stiffness: number; damping: number }
const spring = (stiffness: number, damping: number): Spring => ({ value: 0, velocity: 0, stiffness, damping })
function step(item: Spring, target: number, delta: number) {
  item.velocity += (item.stiffness * (target - item.value) - item.damping * item.velocity) * delta
  item.value += item.velocity * delta
}

function buildRig(root: Group) {
  const node = (name: string) => root.getObjectByName(name)!
  const dolls = names.map((name) => ({
    pose: node(`${name}-pose`),
    breath: node(`${name}-breath`),
    head: node(`${name}-head`),
    eyes: node(`${name}-eyes`),
    left: node(`${name}-left-arm`),
    right: node(`${name}-right-arm`),
    leftFoot: node(`${name}-left-leg`),
    rightFoot: node(`${name}-right-leg`),
    scarf: node(`${name}-scarf`),
    hair: [node(`${name}-yarn-left`), node(`${name}-yarn-right`)],
  }))
  function canopy(name: string) {
    const umbrella = node(name)
    const frame = umbrella.getObjectByName('umbrella-frame')!
    const panels = frame.children.filter((child): child is Mesh => child instanceof Mesh && child.name === 'umbrella-panel')
    panels.forEach((panel) => panel.updateMorphTargets())
    return { umbrella, frame, panels, seams: frame.getObjectByName('umbrella-seams')! }
  }
  return {
    dolls,
    main: canopy('opening-umbrella'),
    small: canopy('optimist-umbrella'),
    folded: node('folded-umbrella'),
    clouds: [node('cloud-pivot-0'), node('cloud-pivot-1')],
    bunting: node('bunting-pivot'),
    flash: node('storm-flash') as PointLight,
  }
}

type Rig = ReturnType<typeof buildRig>

function armAim(arm: Object3D, point: Point) {
  const resting = new Vector3(...arm.userData.hand as Point).sub(arm.position).normalize()
  const target = new Vector3(...point).sub(arm.position).normalize()
  const rotation = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(resting, target))
  return { x: rotation.x, y: rotation.y, z: rotation.z }
}

type Canopy = Rig['main']

function setUmbrella(canopy: Canopy, fraction: number) {
  for (const panel of canopy.panels) panel.morphTargetInfluences![0] = fraction
  canopy.seams.visible = fraction > .965
}

function spreadUmbrella(timeline: Timeline, canopy: Canopy, point: Point, scale: number, at: number, folded?: Object3D) {
  const unfold = { fraction: 0 }
  const { umbrella } = canopy
  timeline.call(() => {
    umbrella.position.set(point[0] * .89, 1.24, point[2] + .035)
    umbrella.rotation.set(.045, .08, -.21)
    umbrella.scale.setScalar(scale * .89)
    umbrella.visible = true
    if (folded) folded.visible = false
    setUmbrella(canopy, 0)
  }, [], at)
    .to(umbrella.position, { x: point[0], y: point[1], z: point[2], duration: .43 }, at + .01)
    .to(umbrella.rotation, { x: -.07, y: .14, z: .06, duration: .49 }, at + .01)
    .to(umbrella.scale, { x: scale, y: scale, z: scale, duration: .38 }, at + .09)
    .to(unfold, { fraction: 1, duration: .46, ease: 'back.out(1.15)',
      onUpdate: () => setUmbrella(canopy, unfold.fraction), onComplete: () => setUmbrella(canopy, 1),
    }, at + .07)
}

function resetRig(root: Group, rig: Rig) {
  root.position.set(0, 0, 0)
  root.rotation.set(0, 0, 0)
  rig.clouds.forEach((cloud, i) => {
    const home = cloudPivot(i)
    cloud.rotation.set(0, 0, 0)
    cloud.position.set(home.x, home.y, home.z)
    cloud.scale.setScalar(1)
    cloud.visible = i === 0
    cloud.userData.raining = i === 0
  })
  rig.bunting.rotation.set(0, 0, 0)
  rig.flash.intensity = 0
  rig.folded.visible = true
  rig.folded.rotation.z = -.24
  for (const canopy of [rig.main, rig.small]) {
    canopy.umbrella.visible = false
    canopy.frame.rotation.set(0, 0, 0)
    setUmbrella(canopy, 0)
  }
  for (const doll of rig.dolls) {
    doll.pose.position.set(0, 0, 0)
    doll.pose.scale.set(1, 1, 1)
    doll.pose.rotation.set(0, 0, 0)
    doll.breath.position.y = .359
    doll.breath.scale.set(1, 1, 1)
    doll.breath.rotation.set(0, 0, 0)
    doll.eyes.scale.y = 1
    doll.leftFoot.position.y = 0
    doll.rightFoot.position.y = 0
    for (const part of [doll.head, doll.left, doll.right, doll.scarf, ...doll.hair]) part.rotation.set(0, 0, 0)
  }
}

function settleClouds(rig: Rig) {
  rig.clouds.forEach((cloud, i) => {
    const place = cloudPivot(i, 'settled')
    cloud.position.set(place.x, place.y, place.z)
    cloud.scale.setScalar(1)
    cloud.visible = true
    cloud.userData.raining = true
  })
}

// Shake three: the original cloud edges left while a smaller, stormier one drifts in from the upper right.
function cloudArrival(rig: Rig, swing: { value: number }, invalidate: () => void) {
  const [original, newcomer] = rig.clouds
  const entry = clouds[1].entry!
  const home = cloudPivot(0, 'settled')
  const place = cloudPivot(1, 'settled')
  newcomer.position.set(...entry)
  newcomer.scale.setScalar(.3)
  newcomer.visible = true
  newcomer.userData.raining = false
  swing.value = 0
  return gsap.timeline({ onUpdate: invalidate })
    .to(original.position, { x: home.x, y: home.y, z: home.z, duration: 1.5, ease: 'sine.inOut' }, .05)
    .to(newcomer.position, { x: place.x, z: place.z, duration: 1.45, ease: 'power2.out' }, 0)
    .to(newcomer.position, { y: place.y, duration: 1.45, ease: 'back.out(1.25)' }, 0)
    .to(newcomer.scale, { x: 1, y: 1, z: 1, duration: 1.2, ease: 'back.out(1.35)' }, 0)
    .to(swing, { value: .55, duration: .55, ease: 'sine.out' }, 0)
    .to(swing, { value: -.42, duration: .42, ease: 'sine.inOut' }, .95)
    .to(swing, { value: .22, duration: .38, ease: 'sine.inOut' }, 1.37)
    .to(swing, { value: 0, duration: .9, ease: 'elastic.out(1,.45)' }, 1.75)
    .call(() => { newcomer.userData.raining = true }, [], .95)
}

function characterReaction(rig: Rig, timeline: Timeline, level: Experience['level'], shakes: number, firstStorm: boolean, reduced: boolean) {
  const [optimist, prepared, frustrated] = rig.dolls
  const variant = shakes > 4 ? (shakes % 2 === 0 ? -.11 : .09) : 0

  switch (level) {
    case 1:
      timeline.to(optimist.head.rotation, { x: -.19, z: .035 }, 0)
        .to(optimist.left.rotation, armAim(optimist.left, [-.459, .826, .114]), .12)
        .to(optimist.right.rotation, armAim(optimist.right, [.443, .885, .116]), .12)
        .to(prepared.head.rotation, { x: -.25, z: .16, y: -.043 }, .11)
        .to(frustrated.head.rotation, { x: -.15, z: -.09, y: .09 }, .19)
        .to(frustrated.head.rotation, { x: -.055, z: -.055, y: -.08, duration: .36 }, .68)
      break
    case 2: {
      timeline.to(optimist.head.rotation, { x: -.04, y: -.26, z: .08 }, .04)
        .to(optimist.head.rotation, { x: .02, y: .23, z: -.06, duration: .42 }, .41)
        .to(optimist.left.rotation, armAim(optimist.left, [-.422, .744, .13]), .24)
        .to(optimist.right.rotation, armAim(optimist.right, [.431, .803, .14]), .24)
        .to(prepared.head.rotation, { x: -.11, z: -.04, y: .055 }, .16)
        .to(prepared.right.rotation, armAim(prepared.right, [.188, .959, .355]), .19)
        .to(prepared.left.rotation, armAim(prepared.left, [.086, .859, .28]), .27)
        .to(frustrated.head.rotation, { x: .10, z: -.12, y: -.15 }, .30)
      spreadUmbrella(timeline, rig.main, [.112, 1.94, .336], 1, .20, rig.folded)
      break
    }
    case 3:
      spreadUmbrella(timeline, rig.small, [-.27, 1.78, .29], .77, .14)
      timeline.to(optimist.head.rotation, { x: .155, y: .085, z: .11 }, .07)
        .to(optimist.left.rotation, armAim(optimist.left, [-.225, .972, .281]), .10)
        .to(optimist.right.rotation, armAim(optimist.right, [.322, .576, .124]), .15)
        .to(prepared.pose.scale, { y: .94, x: 1.015, z: 1.012 }, .13)
        .to(prepared.pose.rotation, { x: .10, z: -.035 }, .13)
        .to(prepared.head.rotation, { x: .13, z: -.08, y: .08 }, .19)
        .to(rig.main.umbrella.rotation, { x: -.136, z: .12 }, .18)
        .to(frustrated.left.rotation, armAim(frustrated.left, [-.38, 1.003, .10]), .18)
        .to(frustrated.right.rotation, armAim(frustrated.right, [.39, 1.007, .12]), .21)
        .to(frustrated.head.rotation, { x: -.16, y: .23, z: -.08, duration: .16 }, .22)
        .to(frustrated.head.rotation, { y: -.28, z: .10, duration: .16 }, .38)
        .to(frustrated.head.rotation, { y: .12, z: -.05, duration: .18 }, .54)
        .to(frustrated.head.rotation, { y: -.05, z: -.07, duration: .23 }, .72)
      break
    case 4:
      timeline.to(optimist.pose.scale, { y: .92, x: 1.018, z: 1.020 }, .18)
        .to(optimist.pose.rotation, { x: .059, z: -.045 + variant * .5 }, .18)
        .to(optimist.head.rotation, { x: .24, y: .055 + variant, z: .12 }, .22)
        .to(optimist.left.rotation, armAim(optimist.left, [-.214, .965, .302]), .23)
        .to(optimist.right.rotation, armAim(optimist.right, [.273, .493, .121]), .28)
        .to(prepared.head.rotation, { x: .15, y: -.07 - variant, z: -.09 }, .14)
        .to(prepared.pose.scale, { y: .929, x: 1.016, z: 1.012 }, .10)
        .to(prepared.pose.rotation, { x: .09, z: -.035 }, .12)
        .to(rig.main.umbrella.rotation, { x: -.12, z: .095 + variant * .5 }, .12)
        .to(frustrated.left.rotation, armAim(frustrated.left, [-.40, .982, .16]), .10)
        .to(frustrated.right.rotation, armAim(frustrated.right, [.38, 1.02, .16]), .13)
        .to(frustrated.head.rotation, { x: -.14, y: -.19 + variant, z: .115, duration: .21 }, .17)
        .to(frustrated.leftFoot.position, { y: .097, duration: .17 }, .24)
        .to(frustrated.leftFoot.position, { y: 0, duration: .12, ease: 'power2.in' }, .41)
        .to(frustrated.pose.scale, { y: .924, x: 1.04, z: 1.042, duration: .13 }, .45)
        .to(frustrated.rightFoot.position, { y: .074, duration: .13 }, .56)
        .to(frustrated.rightFoot.position, { y: 0, duration: .11, ease: 'power2.in' }, .69)
        .to(frustrated.pose.scale, { y: 1, x: 1, z: 1, duration: .27 }, .72)
        .to(frustrated.head.rotation, { x: .07, y: .125 - variant, z: -.10, duration: .16 }, .36)
        .to(frustrated.head.rotation, { x: .16, y: -.11 + variant, z: .055, duration: .35 }, .63)
        .to(frustrated.left.rotation, armAim(frustrated.left, [-.31, .63, .22]), .72)
        .to(frustrated.right.rotation, armAim(frustrated.right, [.32, .66, .20]), .78)
      if (firstStorm && !reduced) {
        timeline.to(rig.flash, { intensity: 12, duration: .10, ease: 'sine.out' }, .04)
          .to(rig.flash, { intensity: 0, duration: .33, ease: 'sine.out' }, .14)
      }
      break
  }
}

export function GlobeMotion({ root, grip, experience, reducedMotion, onReady }: {
  root: RefObject<Group | null>
  grip: RefObject<number>
  experience: Experience
  reducedMotion: boolean
  onReady: () => void
}) {
  const invalidate = useThree((state) => state.invalidate)
  const rig = useRef<Rig | null>(null)
  const shake = useRef<Timeline | null>(null)
  const reaction = useRef<Timeline | null>(null)
  const finale = useRef<Timeline | null>(null)
  const arrival = useRef<Timeline | null>(null)
  const impulses = useRef({ swing: 0 })
  const arrivalSwing = useRef({ value: 0 })
  // Vertical hops for the three dolls: one set from the shake, one from the hopeful moment in the payoff.
  const hops = useRef([0, 0, 0])
  const cheers = useRef([0, 0, 0])
  const springs = useRef({
    clouds: [spring(34, 2.6), spring(46, 3.0)],
    bunting: spring(62, 5.2),
    umbrellas: spring(88, 6.4),
    bodies: [spring(150, 9), spring(136, 8.4), spring(162, 9.6)],
    scarves: [spring(96, 5.4), spring(104, 5.8), spring(90, 5.0)],
    hair: spring(170, 8),
  })
  const stormBegan = useRef(false)
  const lastReaction = useRef(0)
  const idleTime = useRef(0)

  useLayoutEffect(() => {
    const scene = root.current!
    rig.current = buildRig(scene)
    onReady()
    return () => {
      shake.current?.kill()
      reaction.current?.kill()
      finale.current?.kill()
      arrival.current?.kill()
      resetRig(scene, rig.current!)
      rig.current = null
      fairyCloth.forEach((material) => { material.emissiveIntensity = .97 })
    }
  }, [onReady, root])

  useLayoutEffect(() => {
    const scene = root.current
    const puppet = rig.current
    if (!scene || !puppet) return
    const { shakes, status, direction, level } = experience

    if (shakes === 0) {
      shake.current?.kill()
      reaction.current?.kill()
      finale.current?.kill()
      arrival.current?.kill()
      arrival.current = null
      impulses.current.swing = 0
      arrivalSwing.current.value = 0
      hops.current.fill(0)
      cheers.current.fill(0)
      const all = springs.current
      for (const item of [...all.clouds, all.bunting, all.umbrellas, ...all.bodies, ...all.scarves, all.hair]) {
        item.value = item.velocity = 0
      }
      stormBegan.current = false
      lastReaction.current = 0
      idleTime.current = 0
      resetRig(scene, puppet)
      invalidate()
      return
    }

    if (reducedMotion) {
      shake.current?.kill()
      scene.position.set(0, 0, 0)
      scene.rotation.set(0, 0, 0)
      scene.parent?.rotation.set(0, 0, 0)
      scene.parent?.position.set(0, 0, 0)
      impulses.current.swing = 0
      hops.current.fill(0)
      puppet.flash.intensity = 0
      puppet.clouds.forEach((cloud) => cloud.rotation.set(0, 0, 0))
      puppet.bunting.rotation.set(0, 0, 0)
      fairyCloth.forEach((material) => { material.emissiveIntensity = .97 })
      puppet.dolls.forEach((doll) => {
        doll.pose.position.y = 0
        doll.scarf.rotation.set(0, 0, 0)
        doll.hair.forEach((hair) => hair.rotation.set(0, 0, 0))
        doll.eyes.scale.y = 1
        doll.breath.scale.y = 1
        doll.breath.position.y = .359
      })
      if (level >= 3) {
        arrival.current?.progress(1)
        settleClouds(puppet)
      }
      reaction.current?.progress(1)
      invalidate()
    }

    if (status === 'shaking' && !reducedMotion) {
      shake.current?.kill()
      const d = Math.sign(direction) || 1
      // Each accepted shake rocks a little harder, from about 5.3 to 7 degrees at the first jolt.
      const amp = 1 + Math.min(shakes - 1, 4) * .085
      const peak = .092 * amp
      const rock = { angle: 0, x: 0, twist: 0, tilt: 0, lift: 0 }
      const apply = () => {
        scene.rotation.set(rock.tilt, rock.twist, rock.angle)
        scene.position.set(rock.x + rockPivot * Math.sin(rock.angle), rockPivot * (1 - Math.cos(rock.angle)) + rock.lift, 0)
        // The contents lag behind the glass, so they swing against the rock.
        impulses.current.swing = -rock.angle / .092 * 1.18
        invalidate()
      }
      const beats: [number, number, string][] = [
        [1, .075, 'power3.out'], [-.86, .115, 'sine.inOut'], [.6, .108, 'sine.inOut'],
        [-.37, .102, 'sine.inOut'], [.2, .096, 'sine.inOut'], [-.08, .09, 'sine.inOut'],
      ]
      const timeline = gsap.timeline({ onUpdate: apply, onComplete: apply })
      let at = 0
      for (const [share, duration, ease] of beats) {
        timeline.to(rock, {
          angle: -share * peak * d, x: share * .085 * amp * d, twist: share * .05 * d, tilt: -share * .02,
          duration, ease,
        }, at)
        at += duration
      }
      timeline.to(rock, { angle: 0, x: 0, twist: 0, tilt: 0, duration: .36, ease: 'elastic.out(1,.5)' }, at)
        .to(rock, { lift: .045 * amp, duration: .07, ease: 'power2.out' }, 0)
        .to(rock, { lift: 0, duration: .24, ease: 'bounce.out' }, .07)
      // The dolls hop on the first jolt and again, smaller, on the rebound.
      puppet.dolls.forEach((_, i) => {
        const height = (.072 + i * .012) * amp
        timeline.to(hops.current, { [i]: height, duration: .085, ease: 'power2.out' }, .025 + i * .03)
          .to(hops.current, { [i]: 0, duration: .15, ease: 'power2.in' }, .11 + i * .03)
          .to(hops.current, { [i]: height * .45, duration: .08, ease: 'power2.out' }, .29 + i * .035)
          .to(hops.current, { [i]: 0, duration: .13, ease: 'power2.in' }, .37 + i * .035)
      })
      shake.current = timeline
    }

    if (status === 'reacting' && lastReaction.current !== shakes) {
      lastReaction.current = shakes
      reaction.current?.kill()
      const timeline = gsap.timeline({ paused: true, defaults: { duration: .29, ease: 'power2.inOut' }, onUpdate: invalidate })
      characterReaction(puppet, timeline, level, shakes, !stormBegan.current, reducedMotion)
      if (level === 3 && !arrival.current) {
        if (reducedMotion) settleClouds(puppet)
        else arrival.current = cloudArrival(puppet, arrivalSwing.current, invalidate)
      }
      if (level === 4) stormBegan.current = true
      if (reducedMotion) timeline.progress(1)
      else timeline.play()
      reaction.current = timeline
      invalidate()
    }
  }, [experience, invalidate, reducedMotion, root])

  useLayoutEffect(() => {
    const puppet = rig.current
    if (!puppet || experience.payoff === 'idle' || experience.payoff === 'complete') return
    const [optimist, prepared, frustrated] = puppet.dolls
    finale.current?.kill()
    const timeline = gsap.timeline({ paused: true, defaults: { duration: .29, ease: 'power2.inOut' }, onUpdate: invalidate })
    if (experience.payoff === 'flake') {
      // Everyone looks up; the optimist bounces with both arms raised.
      timeline.to(optimist.pose.scale, { y: 1, x: 1, z: 1 }, 0)
        .to(optimist.pose.rotation, { x: 0, z: .04 }, 0)
        .to(optimist.head.rotation, { x: -.36, y: .10, z: -.06 }, .02)
        .to(optimist.right.rotation, armAim(optimist.right, [.43, 1.08, .18]), .06)
        .to(optimist.left.rotation, armAim(optimist.left, [-.44, 1.06, .18]), .10)
        .to(prepared.head.rotation, { x: -.38, y: -.16, z: .05 }, .15)
        .to(frustrated.head.rotation, { x: -.34, y: -.26, z: .10 }, .22)
        .to(cheers.current, { 0: .11, duration: .14, ease: 'power2.out' }, .30)
        .to(cheers.current, { 0: 0, duration: .17, ease: 'power2.in' }, .44)
        .to(cheers.current, { 0: .085, duration: .13, ease: 'power2.out' }, .64)
        .to(cheers.current, { 0: 0, duration: .16, ease: 'power2.in' }, .77)
        .to(optimist.head.rotation, { x: -.12, y: .14, duration: 1.6 }, 1.1)
        .to(prepared.head.rotation, { x: -.10, y: .02, duration: 1.5 }, 1.2)
        .to(frustrated.head.rotation, { x: -.06, y: -.08, duration: 1.4 }, 1.3)
    } else if (experience.payoff === 'drop') {
      timeline.to(optimist.head.rotation, { x: .05, y: .2, duration: .4 }, 0)
        .to(optimist.left.rotation, armAim(optimist.left, [-.32, .70, .18]), .1)
        .to(prepared.head.rotation, { x: .05, duration: .4 }, .05)
        .to(frustrated.head.rotation, { x: .12, duration: .45 }, .08)
        .to(optimist.head.rotation, { x: .27, duration: .3 }, .55)
        .to(prepared.head.rotation, { x: .23, duration: .3 }, .58)
        .to(frustrated.head.rotation, { x: .28, duration: .3 }, .6)
    } else {
      timeline.to(optimist.right.rotation, armAim(optimist.right, [.31, .56, .15]), .10)
        .to(optimist.left.rotation, armAim(optimist.left, [-.30, .58, .14]), .12)
        .to(optimist.pose.scale, { y: .9, x: 1.02 }, .12)
        .to(optimist.head.rotation, { x: .32, y: 0, z: .08, duration: .5 }, .14)
        .to(prepared.head.rotation, { x: .2, y: .18, z: -.05, duration: .4 }, .3)
        .to(frustrated.pose.scale, { y: .91, x: 1.022 }, .20)
        .to(frustrated.head.rotation, { x: .25, z: -.15 }, .21)
        .to(frustrated.left.rotation, armAim(frustrated.left, [-.37, .535, .12]), .22)
        .to(frustrated.right.rotation, armAim(frustrated.right, [.37, .54, .15]), .27)
    }
    if (reducedMotion) timeline.progress(1)
    else timeline.play()
    finale.current = timeline
    invalidate()
  }, [experience.payoff, invalidate, reducedMotion])

  useEffect(() => {
    if (reducedMotion) return
    const interval = window.setInterval(() => {
      if (!document.hidden) invalidate()
    }, 1000 / 44)
    return () => window.clearInterval(interval)
  }, [invalidate, reducedMotion])

  useFrame((_, delta) => {
    const puppet = rig.current
    if (!puppet || reducedMotion) return
    const dt = Math.min(delta, .055)
    const time = idleTime.current += dt
    const level = experience.level
    const wind = [0, .014, .032, .082, .122][level] * (rainEases(experience.payoff) ? .25 : 1)
    const presentation = root.current?.parent
    const lean = grip.current
    if (presentation) {
      presentation.rotation.z += (-lean * .035 - presentation.rotation.z) * Math.min(1, delta * 15)
      presentation.position.x += (lean * .062 - presentation.position.x) * Math.min(1, delta * 16)
    }
    const swing = impulses.current.swing + lean * .27
    // Secondary motion: each part follows the swing on its own spring, so it trails the glass and overshoots.
    const all = springs.current
    for (let sub = 0; sub < 3; sub++) {
      const h = dt / 3
      all.clouds.forEach((item) => step(item, swing, h))
      step(all.bunting, swing, h)
      step(all.umbrellas, swing, h)
      step(all.hair, swing, h)
      all.bodies.forEach((item) => step(item, swing, h))
      all.scarves.forEach((item) => step(item, swing, h))
    }
    const sway = Math.sin(time * 3.1)
    puppet.clouds.forEach((cloud, i) => {
      const extra = i === 1 ? arrivalSwing.current.value * .3 : 0
      cloud.rotation.z = Math.sin(time * (1.38 + i * .29) + i * 2.12) * (.025 + wind * .29) + all.clouds[i].value * (.15 - i * .02) + extra
      cloud.rotation.x = Math.sin(time * 1.1 + i * 1.7) * .019 + all.clouds[i].value * .03
    })
    puppet.folded.rotation.z = -.24 + all.umbrellas.value * .12
    for (const canopy of [puppet.main, puppet.small]) {
      if (!canopy.umbrella.visible) continue
      canopy.frame.rotation.z = all.umbrellas.value * .13 + wind * Math.sin(time * 3.5 + (canopy === puppet.small ? 1.5 : .0)) * .22
      canopy.frame.rotation.x = all.umbrellas.value * .035
    }
    puppet.bunting.rotation.z = Math.sin(time * 1.62 + .4) * (.007 + wind * .25) - all.bunting.value * .06
    puppet.bunting.rotation.x = Math.sin(time * 2.17) * (.012 + wind * .48) + all.bunting.value * .05
    puppet.dolls.forEach((doll, i) => {
      const offset = i * 1.43
      const blinkPhase = (time + i * 1.15 + 1.9) % (4.3 + i * .48)
      const blink = blinkPhase < .15 ? Math.sin(blinkPhase / .15 * Math.PI) : 0
      doll.eyes.scale.y = 1 - blink * .92
      doll.pose.position.y = hops.current[i] + cheers.current[i]
      doll.breath.scale.y = 1 + Math.sin(time * 2.25 + offset) * .008
      doll.breath.rotation.z = all.bodies[i].value * (.075 - i * .008)
      doll.breath.rotation.x = all.bodies[i].value * .02
      doll.breath.position.y = .359
      doll.scarf.rotation.z = all.scarves[i].value * .24 + (Math.sin(time * 3.1 + offset) + .45) * wind
      doll.scarf.rotation.x = Math.sin(time * 2.48 + offset) * (.023 + wind * .69)
      doll.hair.forEach((hair, side) => { hair.rotation.z = all.hair.value * .12 + (side ? sway : -sway) * wind * .39 })
      if (level === 0 && experience.status === 'ready') {
        const glance = Math.max(0, Math.sin(time * .83 + offset)) ** 8
        doll.head.rotation.x = -.11 * glance
        doll.head.rotation.y = Math.sin(time * .68 + offset) * .050
      }
    })
    fairyCloth.forEach((material, i) => {
      material.emissiveIntensity = .83 + Math.sin(time * (1.91 + i * .28) + i * 1.8) * .18 + Math.sin(time * 4.1 + i) * .065
    })
  })

  return null
}
