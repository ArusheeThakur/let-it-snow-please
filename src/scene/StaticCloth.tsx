import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Group, Matrix4, Mesh } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function StaticCloth({ children }: { children: ReactNode }) {
  const ref = useRef<Group>(null)

  useLayoutEffect(() => {
    const group = ref.current!
    const batches = new Map<string, Mesh[]>()
    group.updateWorldMatrix(true, true)
    const inverse = group.matrixWorld.clone().invert()

    group.traverse((object) => {
      if (!(object instanceof Mesh) || !object.visible || Array.isArray(object.material)
        || object.material.transparent || object.renderOrder || object.geometry.morphAttributes.position
        || object.matrixWorld.determinant() <= 0) return

      const signature = Object.entries(object.geometry.attributes)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([name, attribute]) => `${name}:${(attribute as { itemSize: number }).itemSize}`).join(',')
      const key = `${object.material.id}/${Boolean(object.geometry.index)}/${signature}`
      const meshes = batches.get(key) ?? []
      meshes.push(object)
      batches.set(key, meshes)
    })

    const transformed = new Matrix4()
    const meshes: Mesh[] = []
    const sources: Mesh[] = []
    for (const batch of batches.values()) {
      if (batch.length < 2) continue
      const pieces = batch.map((mesh) => mesh.geometry.clone().applyMatrix4(transformed.multiplyMatrices(inverse, mesh.matrixWorld)))
      const geometry = mergeGeometries(pieces)
      pieces.forEach((piece) => piece.dispose())
      if (!geometry) continue

      const mesh = new Mesh(geometry, batch[0].material)
      meshes.push(mesh)
      group.add(mesh)
      batch.forEach((source) => { source.visible = false })
      sources.push(...batch)
    }

    return () => {
      for (const mesh of meshes) {
        group.remove(mesh)
        mesh.geometry.dispose()
      }
      for (const source of sources) source.visible = true
    }
  }, [])

  return <group ref={ref}>{children}</group>
}
