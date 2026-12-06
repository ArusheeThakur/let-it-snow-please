import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { OrthographicCamera, Spherical, Vector3 } from 'three'
import { Dolls } from './scene/Dolls'
import { Glass, Plinth } from './scene/Globe'
import { Village } from './scene/Village'
import { palette } from './scene/textiles'

type Props = { focusRef: RefObject<HTMLElement | null>; fallback: ReactNode }

const target: [number, number, number] = [0, 2.69, 0]
const azimuthLimit = .46
const polarMin = 1.26
const polarMax = 1.47

function Camera({ focusRef }: Pick<Props, 'focusRef'>) {
  const controls = useRef<React.ComponentRef<typeof OrbitControls>>(null)
  const { camera, size, invalidate } = useThree()

  useEffect(() => {
    if (!(camera instanceof OrthographicCamera)) return
    camera.zoom = Math.min(size.width / 5.94, size.height / 6.10)
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, invalidate, size.height, size.width])

  useEffect(() => {
    const focusTarget = focusRef.current
    const directions: Record<string, [number, number]> = {
      ArrowLeft: [-.085, 0], ArrowRight: [.085, 0], ArrowUp: [0, -.047], ArrowDown: [0, .047],
    }
    function orbit(event: KeyboardEvent) {
      const direction = directions[event.key]
      const handle = controls.current
      if (!direction || !handle || event.altKey || event.metaKey || event.ctrlKey) return
      event.preventDefault()
      const spherical = new Spherical().setFromVector3(camera.position.clone().sub(handle.target))
      spherical.theta = Math.max(-azimuthLimit, Math.min(azimuthLimit, spherical.theta + direction[0]))
      spherical.phi = Math.max(polarMin, Math.min(polarMax, spherical.phi + direction[1]))
      camera.position.copy(new Vector3().setFromSpherical(spherical).add(handle.target))
      handle.update()
      invalidate()
    }
    focusTarget?.addEventListener('keydown', orbit)
    return () => focusTarget?.removeEventListener('keydown', orbit)
  }, [camera, focusRef, invalidate])

  return <OrbitControls ref={controls} target={target} enablePan={false} enableZoom={false}
    minAzimuthAngle={-azimuthLimit} maxAzimuthAngle={azimuthLimit} minPolarAngle={polarMin} maxPolarAngle={polarMax}
    dampingFactor={.115} rotateSpeed={.41} />
}

export default function SnowGlobe({ focusRef, fallback }: Props) {
  return (
    <Canvas orthographic camera={{ position: [0, 4.92, 12], near: .1, far: 45 }}
      frameloop="demand" dpr={[1, 1.65]} gl={{ alpha: true, antialias: true }} fallback={fallback}
      aria-hidden="true">
      <hemisphereLight args={['#f6dec7', '#48486a', 2.35]} />
      <directionalLight position={[-4, 7, 6]} color="#ffd7a9" intensity={2.65} />
      <directionalLight position={[3.7, 5, -3]} color="#b2c7f0" intensity={2.2} />
      <directionalLight position={[4.1, 2.4, 6]} color="#efc7bc" intensity={.53} />
      <ambientLight color={palette.denim} intensity={.19} />
      <Plinth />
      <Village />
      <Dolls />
      <Glass />
      <Camera focusRef={focusRef} />
    </Canvas>
  )
}
