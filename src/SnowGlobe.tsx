import { useEffect, useRef, type ComponentRef, type ReactNode, type RefObject } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { OrthographicCamera, Spherical, Vector3, type Group } from 'three'
import type { Experience } from './weather'
import { Dolls } from './scene/Dolls'
import { Glass, Plinth } from './scene/Globe'
import { GlobeMotion } from './scene/GlobeMotion'
import { MeltingFlake } from './scene/MeltingFlake'
import { Precipitation } from './scene/Precipitation'
import { StaticCloth } from './scene/StaticCloth'
import { Village } from './scene/Village'
import { palette } from './scene/textiles'

type Props = {
  focusRef: RefObject<HTMLElement | null>
  fallback: ReactNode
  experience: Experience
  reducedMotion: boolean
  onShake: (direction?: number) => void
  onReady: () => void
  onSplash: () => void
}

const target: [number, number, number] = [0, 2.69, 0]
const cameraHome: [number, number, number] = [0, 5.17, 12]
const azimuthLimit = .46
const polarMin = 1.26
const polarMax = 1.47
const arrowSteps: Record<string, [number, number]> = {
  ArrowLeft: [-.085, 0], ArrowRight: [.085, 0], ArrowUp: [0, -.047], ArrowDown: [0, .047],
}

type Drag = {
  id: number
  x: number
  y: number
  lastX: number
  lastY: number
  direction: number
  reach: number
  mode: 'pending' | 'orbit' | 'shake'
}

function Camera({ focusRef, onShake, grip, shakes, busy, reducedMotion }: Pick<Props, 'focusRef' | 'onShake' | 'reducedMotion'> & {
  grip: RefObject<number>; shakes: number; busy: boolean
}) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const { camera, size, invalidate } = useThree()

  useEffect(() => {
    if (!(camera instanceof OrthographicCamera)) return
    camera.zoom = Math.min(size.width / 6.43, size.height / 6.10)
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, invalidate, size.height, size.width])

  useEffect(() => {
    if (shakes !== 0) return
    camera.position.set(...cameraHome)
    controls.current?.update()
    invalidate()
  }, [camera, invalidate, shakes])

  useEffect(() => {
    const stage = focusRef.current
    if (!stage) return
    const spherical = new Spherical()
    const position = new Vector3()
    let drag: Drag | undefined

    function orbit(horizontal: number, vertical: number) {
      const control = controls.current
      if (!control) return
      spherical.setFromVector3(position.copy(camera.position).sub(control.target))
      spherical.theta = Math.max(-azimuthLimit, Math.min(azimuthLimit, spherical.theta + horizontal))
      spherical.phi = Math.max(polarMin, Math.min(polarMax, spherical.phi + vertical))
      camera.position.copy(position.setFromSpherical(spherical).add(control.target))
      control.update()
      invalidate()
    }

    function keyDown(event: KeyboardEvent) {
      if (event.altKey || event.metaKey || event.ctrlKey) return
      const move = arrowSteps[event.key]
      if (move) {
        event.preventDefault()
        orbit(...move)
      } else if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault()
        if (!event.repeat) onShake()
      }
    }

    function down(event: PointerEvent) {
      if (drag || !event.isPrimary || event.button !== 0) return
      drag = {
        id: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY,
        direction: 1, reach: 0, mode: event.shiftKey ? 'orbit' : 'pending',
      }
      stage!.setPointerCapture(event.pointerId)
    }

    function move(event: PointerEvent) {
      if (!drag || drag.id !== event.pointerId) return
      const dx = event.clientX - drag.x
      const dy = event.clientY - drag.y
      if (drag.mode === 'pending' && Math.hypot(dx, dy) > 13) {
        if (Math.abs(dx) > Math.abs(dy) * 1.12) drag.mode = 'shake'
        else if (Math.abs(dy) > Math.abs(dx) * 1.18) drag.mode = 'orbit'
      }
      if (drag.mode === 'shake') {
        drag.reach = Math.max(drag.reach, Math.abs(dx))
        drag.direction = Math.abs(dx) > 11 ? Math.sign(dx) : drag.direction
        if (!busy && !reducedMotion) grip.current = Math.max(-1, Math.min(1, dx / 65))
      }
      if (drag.mode === 'orbit') orbit((drag.lastX - event.clientX) * .003, (drag.lastY - event.clientY) * .0034)
      drag.lastX = event.clientX
      drag.lastY = event.clientY
    }

    function up(event: PointerEvent) {
      if (!drag || drag.id !== event.pointerId) return
      const dx = event.clientX - drag.x
      const travel = Math.abs(dx)
      grip.current = 0
      // Releasing the pointer also unlocks Web Audio for touch input.
      if ((drag.mode === 'shake' && (Math.max(travel, drag.reach) >= 22))
        || (drag.mode === 'pending' && travel >= 24 && travel > Math.abs(event.clientY - drag.y) * 1.12)) {
        onShake(Math.sign(dx) || drag.direction)
      }
      drag = undefined
    }

    function cancel(event: PointerEvent) {
      if (drag?.id !== event.pointerId) return
      drag = undefined
      grip.current = 0
    }

    stage.addEventListener('keydown', keyDown)
    stage.addEventListener('pointerdown', down)
    stage.addEventListener('pointermove', move)
    stage.addEventListener('pointerup', up)
    stage.addEventListener('pointercancel', cancel)
    stage.addEventListener('lostpointercapture', cancel)
    return () => {
      grip.current = 0
      stage.removeEventListener('keydown', keyDown)
      stage.removeEventListener('pointerdown', down)
      stage.removeEventListener('pointermove', move)
      stage.removeEventListener('pointerup', up)
      stage.removeEventListener('pointercancel', cancel)
      stage.removeEventListener('lostpointercapture', cancel)
    }
  }, [busy, camera, focusRef, grip, invalidate, onShake, reducedMotion])

  return <OrbitControls ref={controls} target={target} enabled={false} enableDamping={false}
    minAzimuthAngle={-azimuthLimit} maxAzimuthAngle={azimuthLimit} minPolarAngle={polarMin} maxPolarAngle={polarMax} />
}

export default function SnowGlobe({ focusRef, fallback, experience, reducedMotion, onShake, onReady, onSplash }: Props) {
  const root = useRef<Group>(null)
  const grip = useRef(0)
  return (
    <Canvas orthographic camera={{ position: cameraHome, near: .1, far: 45 }}
      frameloop="demand" dpr={[1, 1.4]} gl={{ alpha: true, antialias: true }} fallback={fallback}
      aria-hidden="true">
      <hemisphereLight args={['#f6dec7', '#48486a', 2.16]} />
      <directionalLight position={[-4, 7, 6]} color="#ffd7a9" intensity={2.48} />
      <directionalLight position={[3.5, 3.7, -4.6]} color="#b4cbf7" intensity={2.66} />
      <directionalLight position={[4.1, 2.4, 6]} color="#efc7bc" intensity={.61} />
      <ambientLight color={palette.denim} intensity={.19} />
      <group name="drag-spring">
        <group ref={root}>
          <pointLight name="storm-flash" position={[.1, 4.02, .44]} color="#c4d9ff" intensity={0} distance={5.4} decay={1.8} />
          <StaticCloth><Plinth /></StaticCloth>
          <Village level={experience.level} />
          <Dolls level={experience.level} payoff={experience.payoff} />
          <Precipitation root={root} level={experience.level} payoff={experience.payoff} reducedMotion={reducedMotion} onSplash={onSplash} />
          <MeltingFlake root={root} payoff={experience.payoff} reducedMotion={reducedMotion} />
          <Glass level={experience.level} />
        </group>
      </group>
      <GlobeMotion root={root} grip={grip} experience={experience} reducedMotion={reducedMotion} onReady={onReady} />
      <Camera focusRef={focusRef} onShake={onShake} shakes={experience.shakes} grip={grip}
        busy={experience.status !== 'ready'} reducedMotion={reducedMotion} />
    </Canvas>
  )
}
