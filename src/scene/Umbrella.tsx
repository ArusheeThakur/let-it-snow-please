import { BufferGeometry, DoubleSide, Float32BufferAttribute } from 'three'
import { Button, Puff, Seams, type Point } from './geometry'
import { cloth } from './textiles'

const panels = [
  ['#9b4050', 'plaid'], ['#d2ab75', 'knit'], ['#526c90', 'felt'], ['#b57e4c', 'cord'],
  ['#a34451', 'plaid'], ['#d6b38a', 'knit'], ['#4a5f7a', 'plaid'], ['#b58354', 'cord'],
] as const

// All fabric panels use matching vertices in their furled and spread positions.
function fabricPoint(panel: number, reach: number, across: number, open: boolean): Point {
  const angle = (panel + across) * Math.PI / 4
  const scallop = Math.sin(across * Math.PI)
  const radius = open ? reach * (.623 - .047 * scallop) : .018 + reach * (.115 - .069 * scallop)
  const y = open ? -.046 * reach - .243 * reach ** 2 + .046 * scallop * reach ** 2 : -.64 * reach
  return [Math.cos(angle) * radius, y, Math.sin(angle) * radius]
}

function panelGeometry(panel: number, open: boolean) {
  const vertices: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const rows = 12
  const columns = 8
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const u = column / columns
      const v = row / rows
      vertices.push(...fabricPoint(panel, .012 + v * .988, u, open))
      uvs.push(u, 1 - v)
      const at = row * (columns + 1) + column
      if (row < rows && column < columns) {
        indices.push(at, at + columns + 2, at + columns + 1, at, at + 1, at + columns + 2)
      }
    }
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

const canopy = panels.map(([color, textile], i) => {
  const geometry = panelGeometry(i, false)
  const open = panelGeometry(i, true)
  geometry.morphAttributes.position = [open.attributes.position]
  geometry.morphAttributes.normal = [open.attributes.normal]
  open.dispose()
  const material = cloth(color, textile).clone()
  material.side = DoubleSide
  return { geometry, material }
})

const canopySeams = panels.flatMap((_, panel) => [
  Array.from({ length: 17 }, (_, i): Point => {
    const [x, y, z] = fabricPoint(panel, .064 + i * .057, 0, true)
    return [x, y + .011, z]
  }),
  Array.from({ length: 13 }, (_, i): Point => {
    const [x, y, z] = fabricPoint(panel, .973, i / 12, true)
    return [x, y + .009, z]
  }),
])

export function OpeningUmbrella({ name = 'opening-umbrella' }: { name?: string }) {
  return (
    <group name={name} visible={false}>
      <group name="umbrella-frame">
      <Seams paths={[[[0, -1.138, 0], [0, .015, 0]],
        [[0, -1.138, 0], [.027, -1.197, 0], [.091, -1.196, 0], [.116, -1.149, 0]]]}
        color="#b18a69" radius={.015} dash={0} />
      <Puff p={[0, -1.028, 0]} s={[.021, .10, .021]} material={cloth('#755143', 'cord')} />
      {canopy.map(({ geometry, material }, index) => (
        <mesh key={index} name="umbrella-panel" geometry={geometry} material={material} frustumCulled={false} />
      ))}
      <group name="umbrella-seams" visible={false}>
        <Seams paths={canopySeams} color="#dfb984" radius={.007} dash={.028} gap={.019} />
      </group>
      <group rotation={[-Math.PI / 2, 0, 0]}><Button p={[0, 0, .018]} size={.036} /></group>
      </group>
    </group>
  )
}
