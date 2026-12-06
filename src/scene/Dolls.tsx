import { CatmullRomCurve3, Quaternion, SphereGeometry, Vector3 } from 'three'
import { Button, Contact, Cushion, Disk, Puff, Seams, cutout, oval, roundedPath, type Point } from './geometry'
import { cloth, palette as c } from './textiles'
import { floorY } from './Village'

type DollName = 'optimist' | 'prepared' | 'frustrated'
const skin = cloth('#e6b78e', 'linen')
const mitten = cloth('#d5af8b', 'knit')
const boot = cloth('#624438', 'cord')
const sole = cloth('#3c2d29', 'linen')
const darkThread = '#4d2d30'
const hatGeometry = new SphereGeometry(1, 32, 18, 0, Math.PI * 2, 0, Math.PI * .53)

const outfits = {
  optimist: { coat: '#963449', scarf: c.cream, hat: '#a44652', pants: '#b98c66', hair: '#865233' },
  prepared: { coat: '#ce913e', scarf: '#405975', hat: '#cd994b', pants: '#aa7750', hair: '#674530' },
  frustrated: { coat: '#50694b', scarf: '#a04450', hat: '#ac6a59', pants: '#95684e', hair: '#775647' },
}

function facialPoint(x: number, y: number, offset = 0): Point {
  const distance = (x / .269) ** 2 + (y / .278) ** 2
  return [x, y, .238 * Math.sqrt(Math.max(.09, 1 - distance)) + .013 + offset]
}

function faceLine(points: [number, number][], offset = 0) {
  return points.map(([x, y]) => facialPoint(x, y, offset))
}

function Face({ name }: { name: DollName }) {
  const eyes: Point[][] = []
  const eyebrows: Point[][] = []
  const blush: Point[][] = []
  for (const side of [-1, 1]) {
    const x = side * .094
    const y = name === 'optimist' ? .052 : .035
    const eye: [number, number][] = name === 'optimist'
      ? [[x - .033, y - .006], [x - .016, y + .019], [x + .009, y + .022], [x + .028, y + .006]]
      : [[x - .028, y + side * .010], [x + .024, y - side * .002]]
    eyes.push(faceLine(eye))
    eyebrows.push(faceLine(name === 'frustrated'
      ? [[x - .038, .101 + side * .019], [x + .038, .101 - side * .019]]
      : [[x - .036, .099], [x - .013, .112], [x + .019, name === 'prepared' && side === 1 ? .122 : .109]]))
    for (let i = 0; i < 4; i++) {
      const cheek = side * .154 + (i - 1.4) * .016
      blush.push(faceLine([[cheek - .007, -.043], [cheek + .001, -.016]]))
    }
  }
  const mouth = name === 'optimist'
    ? faceLine([[-.064, -.063], [-.047, -.084], [-.024, -.109], [.002, -.118], [.032, -.105], [.064, -.066], [.026, -.079], [-.024, -.081], [-.064, -.063]])
    : name === 'prepared'
      ? faceLine([[-.021, -.088], [-.014, -.111], [.01, -.116], [.026, -.096], [.019, -.075], [-.005, -.07], [-.021, -.088]])
      : faceLine([[-.043, -.111], [-.023, -.087], [.004, -.085], [.037, -.102]])
  const glasses: Point[][] = [-1, 1].map((side) => (
    oval(.105, .084, 0, 26).map(([x, y]): Point => {
      const cheek = x + side * .111
      return [cheek, y + .019, .252 - Math.abs(cheek) * .12]
    })
  ))
  return (
    <>
      <Seams paths={eyes} color={darkThread} radius={.010} dash={0} />
      <Seams paths={eyebrows} color="#764c3b" radius={.008} dash={0} />
      <Seams paths={blush} color="#be6666" radius={.0054} dash={0} />
      <Seams paths={[mouth]} color="#6d333b" radius={name === 'frustrated' ? .0085 : .011} dash={0} />
      {name === 'optimist' && <Puff p={facialPoint(.004, -.105, .012)} s={[.025, .009, .006]} material={cloth('#c37174')} />}
      {name === 'prepared' && [-1, 1].map((side) => (
        <Puff key={side} p={facialPoint(side * .094, .033)} s={[.012, .021, .011]} material={cloth(darkThread)} />
      ))}
      <Puff p={facialPoint(0, -.023)} s={[.032, .024, .028]} material={skin} />
      {name === 'frustrated' && <Seams paths={[...glasses, [[-.012, .032, .254], [0, .043, .265], [.012, .032, .254]],
        [[-.213, .045, .228], [-.254, .054, .137]], [[.213, .045, .228], [.254, .054, .137]]]}
        color="#613f37" radius={.012} dash={0} />}
    </>
  )
}

function Hair({ name }: { name: DollName }) {
  const hair = cloth(outfits[name].hair, 'cord')
  const strands = Array.from({ length: 7 }, (_, i) => {
    const x = -.181 + i * .053
    const y = .16 - Math.abs(x) * .29
    return { x, y, angle: -.59 + i * .14 }
  })
  return (
    <>
      <Puff p={[0, .041, -.083]} s={[.286, .276, .188]} material={hair} />
      {strands.map(({ x, y, angle }, i) => (
        <Puff key={x} p={[x, y, .171 - Math.abs(x) * .28]} r={[0, 0, angle]}
          s={[.055, .089 + i % 2 * .012, .036]} material={hair} />
      ))}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * .204, -.042, .145]} rotation={[0, 0, side * .22]}>
          {Array.from({ length: name === 'optimist' ? 6 : 3 }, (_, i) => (
            <Puff key={i} p={[.022 * (i % 2 ? -1 : 1), .067 - i * .060, 0]}
              r={[0, 0, (i % 2 ? -.53 : .49)]} s={[.054 - i * .002, .071, .045]} material={hair} />
          ))}
          {name === 'optimist' && <Button p={[0, -.225, .039]} size={.035} color="#b45c4f" />}
        </group>
      ))}
    </>
  )
}

function Beanie({ name }: { name: DollName }) {
  const hat = cloth(outfits[name].hat, 'knit')
  const band = cloth(name === 'frustrated' ? '#ddbe96' : outfits[name].hat, 'cord')
  const pom = cloth(name === 'frustrated' ? '#be8776' : '#e0c6a5', 'knit')
  const tilt = name === 'optimist' ? .24 : name === 'frustrated' ? -.13 : -.06
  return (
    <group rotation={[0, 0, tilt]}>
      <mesh geometry={hatGeometry} position={[0, .122, -.032]} scale={[.287, .258, .254]} material={hat} />
      <Disk p={[0, .115, -.031]} s={[.293, .086, .257]} material={band} />
      <Seams paths={[Array.from({ length: 20 }, (_, i): Point => {
        const a = -.08 + i * Math.PI / 19
        return [.288 * Math.cos(a), .102, .265 * Math.sin(a) - .025]
      })]} color={name === 'frustrated' ? '#a98464' : '#dfad79'} radius={.008} dash={.029} gap={.027} />
      <Puff p={[-.034, .365, -.047]} s={[.10, .103, .092]} material={pom} />
      {Array.from({ length: 9 }, (_, i) => {
        const angle = i * Math.PI * 2 / 9
        return <Puff key={i} p={[-.034 + .07 * Math.cos(angle), .365 + .068 * Math.sin(angle), -.01 + (i % 2) * .007]}
          s={[.043, .042, .047]} material={pom} />
      })}
      {name === 'optimist' && <Button p={[-.218, .137, .145]} size={.054} />}
    </group>
  )
}

function Arm({ shoulder, hand, name, side }: { shoulder: Point; hand: Point; name: DollName; side: string }) {
  const relative = new Vector3(...hand).sub(new Vector3(...shoulder))
  const length = relative.length()
  const rotation = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), relative.normalize())
  const sleeve = cloth(outfits[name].coat, name === 'frustrated' ? 'knit' : name === 'optimist' ? 'plaid' : 'cord')
  return (
    <group name={`${name}-${side}-arm`} position={shoulder} quaternion={rotation}>
      <Puff p={[0, length * .43, 0]} s={[.104, length * .58, .101]} material={sleeve} />
      <Puff p={[0, length * .84, 0]} s={[.103, .061, .10]} material={cloth(outfits[name].coat, 'knit')} />
      <Puff p={[0, length, .008]} s={[.082, .088, .075]} material={mitten} />
      <Puff p={[.052, length - .014, .023]} s={[.036, .044, .047]} material={mitten} />
      <Seams paths={[[[-.067, length * .81, .071], [0, length * .82, .105],
        [.066, length * .81, .07]]]} color="#dabc94" radius={.007} dash={.019} gap={.018} />
    </group>
  )
}

function Scarf({ name }: { name: DollName }) {
  const scarf = cloth(outfits[name].scarf, name === 'frustrated' ? 'plaid' : 'knit')
  return (
    <group position={[0, .923, .011]}>
      <Puff p={[0, .034, 0]} s={[.256, .088, .224]} material={scarf} />
      <Puff p={[.005, -.023, .02]} s={[.244, .065, .217]} material={scarf} />
      <group position={[.142, -.092, .215]} rotation={[.013, .03, .28]}>
        <Cushion p={[0, -.096, 0]} s={[.131, .30, .076]} material={scarf} />
        <Seams paths={Array.from({ length: 6 }, (_, i) => {
          const x = -.053 + i * .021
          return [[x, -.222, .018], [x + .005, -.271 - i % 2 * .015, .018]]
        })} radius={.008} color={outfits[name].scarf} dash={0} />
      </group>
    </group>
  )
}

const foldedPanels = ['#96414c', '#cb9855', '#52718c', '#b87c61', '#923441']
const umbrellaOutline: [number, number][] = [[-.084, .23], [-.032, .62], [0, .79], [.033, .62], [.081, .17], [.017, .208], [-.018, .178]]

function FoldedUmbrella() {
  const handle = new CatmullRomCurve3([
    new Vector3(-.015, -.084, 0), new Vector3(.013, -.138, 0),
    new Vector3(.080, -.139, 0), new Vector3(.108, -.078, 0), new Vector3(.102, -.04, 0),
  ])
  return (
    <group name="folded-umbrella" position={[.31, .48, .385]} rotation={[.07, .11, -.34]}>
      <Seams paths={[handle.getPoints(16).map((p): Point => [p.x, p.y, p.z]), [[0, -.08, 0], [0, .86, 0]]]}
        color="#b18a69" radius={.018} dash={0} />
      {foldedPanels.map((color, i) => (
        <group key={color} rotation={[0, i * Math.PI * 2 / foldedPanels.length, .044 * (i % 2 ? -1 : 1)]}>
          <mesh position={[0, 0, .026]} material={cloth(color, i % 2 ? 'plaid' : 'linen')}>
            <extrudeGeometry args={[cutout(umbrellaOutline), {
              depth: .022, bevelThickness: .013, bevelSize: .014, bevelSegments: 2, steps: 1,
            }]} />
          </mesh>
          <Seams paths={[[[-.067, .23, .061], [-.019, .62, .059], [0, .763, .056]]]}
            color="#dbb482" radius={.0065} dash={.029} gap={.023} />
        </group>
      ))}
      <Cushion p={[0, .298, .021]} s={[.17, .066, .132]} material={cloth('#843d48', 'cord')} />
      <Button p={[.009, .30, .092]} size={.032} />
    </group>
  )
}

function Doll({ name, p, turn, scale }: { name: DollName; p: Point; turn: number; scale: number }) {
  const outfit = outfits[name]
  const jacket = cloth(outfit.coat, name === 'optimist' ? 'plaid' : name === 'prepared' ? 'cord' : 'knit')
  const pants = cloth(outfit.pants, 'cord')
  const arms: [Point, Point][] = name === 'optimist'
    ? [[[-.204, .823, .032], [-.50, .99, .085]], [[.199, .82, .053], [.455, 1.03, .127]]]
    : name === 'prepared'
      ? [[[-.218, .837, .061], [.033, .657, .291]], [[.214, .822, .073], [.365, .681, .389]]]
      : [[[-.203, .805, .067], [.077, .669, .282]], [[.201, .795, .076], [-.086, .623, .337]]]
  return (
    <group name={name} position={p} rotation={[0, turn, 0]} scale={scale}>
      <Contact p={[0, .008, .04]} s={[.99, .69]} />
      {[-1, 1].map((side) => (
        <group key={side} position={[side * .144, 0, 0]} rotation={[0, side * .082, side * .054]}>
          <Cushion p={[0, .227, .011]} s={[.205, .322, .255]} material={pants} />
          <Cushion p={[0, .151, .028]} s={[.213, .085, .237]} material={pants} />
          <Puff p={[0, .091, .064]} s={[.129, .087, .181]} material={boot} />
          <Cushion p={[0, .037, .064]} s={[.244, .053, .316]} material={sole} />
          <Seams paths={[[[-.069, .114, .174], [.067, .136, .17]], [[-.062, .135, .172], [.069, .111, .17]],
            [[-.081, .186, .138], [-.081, .355, .139]]]} color="#d2a674" radius={.007} dash={.06} gap={.016} />
        </group>
      ))}
      <Cushion p={[0, .588, .001]} s={[.46, .553, .371]} material={jacket} />
      <Cushion p={[0, .395, .006]} s={[.49, .139, .381]} material={cloth(outfit.coat, 'knit')} />
      <Seams paths={[roundedPath(.425, .478, .09, .193).map(([x, y, z]) => [x, y + .584, z]),
        [[-.019, .361, .204], [-.019, .803, .206]]]} color="#e5bf8c" radius={.008} dash={.029} gap={.025} />
      {name !== 'frustrated' && <group position={[-.122, .472, .196]} rotation={[0, 0, -.12]}>
        <Cushion s={[.123, .113, .04]} material={cloth(name === 'optimist' ? '#cfab83' : '#9f5b3d', 'plaid')} />
        <Seams paths={[roundedPath(.103, .094, .021, .023)]} color="#e8c194" radius={.0055} dash={.017} gap={.012} />
      </group>}
      {[.458, .574, .692].map((y) => <Button key={y} p={[.048, y, .205]} size={.035} />)}
      {arms.map(([shoulder, hand], i) => <Arm key={i} shoulder={shoulder} hand={hand} name={name} side={i === 0 ? 'left' : 'right'} />)}
      {name === 'prepared' && <FoldedUmbrella />}
      <Scarf name={name} />
      <group name={`${name}-head`} position={[0, 1.155, .033]}
        rotation={[name === 'optimist' ? -.19 : name === 'prepared' ? -.071 : .048,
          name === 'prepared' ? -.083 : .018, name === 'optimist' ? -.11 : name === 'frustrated' ? -.075 : .075]}>
        <Puff s={[.269, .278, .238]} material={skin} />
        {[-1, 1].map((side) => <Puff key={side} p={[side * .251, -.028, .018]} s={[.041, .066, .058]} material={skin} />)}
        <Hair name={name} />
        <Face name={name} />
        <Beanie name={name} />
      </group>
    </group>
  )
}

export function Dolls() {
  return (
    <>
      <Doll name="optimist" p={[-.83, floorY, 1.105]} turn={.08} scale={1.07} />
      <Doll name="prepared" p={[.055, floorY, 1.23]} turn={-.028} scale={1.08} />
      <Doll name="frustrated" p={[.952, floorY, .99]} turn={-.125} scale={1.055} />
    </>
  )
}
