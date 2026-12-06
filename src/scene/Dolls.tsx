import { CatmullRomCurve3, Quaternion, Shape, ShapeGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import { Button, Contact, Cushion, Puff, Seams, Stuffed, cutout, oval, roundedPath, stuffedDepth, stuffedPanel, type FabricPoint, type Point } from './geometry'
import { cloth, palette as c } from './textiles'
import { floorY } from './staging'
import { OpeningUmbrella } from './Umbrella'
import { StaticCloth } from './StaticCloth'
import type { Payoff, WeatherLevel } from '../weather'

export type DollName = 'optimist' | 'prepared' | 'frustrated'
const skin = cloth('#e6b78e', 'linen')
const mitten = cloth('#d5af8b', 'knit')
const boot = cloth('#624438', 'cord')
const sole = cloth('#3c2d29', 'linen')
const darkThread = '#4d2d30'
const headSize: Point = [.269, .278, .238]
const hatGeometry = new SphereGeometry(1, 32, 18, 0, Math.PI * 2, 0, Math.PI * .55)
const hatBandGeometry = new TorusGeometry(.243, .038, 12, 48)

const outfits = {
  optimist: { coat: '#963449', scarf: c.cream, hat: '#a44652', pants: '#b98c66', hair: '#865233' },
  prepared: { coat: '#ce913e', scarf: '#405975', hat: '#cd994b', pants: '#aa7750', hair: '#674530' },
  frustrated: { coat: '#50694b', scarf: '#a04450', hat: '#ac6a59', pants: '#95684e', hair: '#775647' },
}

function facialPoint(x: number, y: number, lift = .007): Point {
  const [width, height, depth] = headSize
  const distance = (x / width) ** 2 + (y / height) ** 2
  return [x, y, depth * Math.sqrt(Math.max(0, 1 - distance)) + lift]
}

function faceLine(points: FabricPoint[], lift = .007) {
  return points.map(([x, y]) => facialPoint(x, y, lift))
}

const expressions: Record<DollName, { eyes: [FabricPoint, FabricPoint]; brows: FabricPoint[][] }> = {
  optimist: {
    eyes: [[-.103, .055], [.101, .058]],
    brows: [
      [[-.151, .113], [-.127, .133], [-.103, .139], [-.074, .132]],
      [[.069, .129], [.098, .141], [.126, .138], [.149, .124]],
    ],
  },
  prepared: {
    eyes: [[-.106, .044], [.101, .057]],
    brows: [
      [[-.151, .105], [-.126, .114], [-.101, .115], [-.074, .123]],
      [[.066, .126], [.088, .141], [.110, .144], [.139, .136]],
    ],
  },
  frustrated: {
    eyes: [[-.100, .044], [.103, .043]],
    brows: [
      [[-.154, .153], [-.125, .151], [-.097, .142], [-.072, .131]],
      [[.074, .131], [.098, .137], [.125, .147], [.151, .147]],
    ],
  },
}

function embroideredMouth(shape: Shape) {
  const geometry = new ShapeGeometry(shape, 18)
  const positions = geometry.attributes.position
  const uvs = geometry.attributes.uv
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i)
    const y = positions.getY(i)
    positions.setZ(i, facialPoint(x, y, .010)[2])
    uvs.setXY(i, (x + .08) / .16, (y + .145) / .1)
  }
  geometry.computeVertexNormals()
  return geometry
}

const smilePatch = embroideredMouth(new Shape().moveTo(-.071, -.068)
  .quadraticCurveTo(0, -.090, .067, -.060).quadraticCurveTo(.018, -.171, -.071, -.068))
const oPatch = embroideredMouth(new Shape().absellipse(.012, -.098, .023, .027, 0, Math.PI * 2, false, -.24))

const complaintPatch = embroideredMouth(new Shape().moveTo(-.050, -.102)
  .quadraticCurveTo(.003, -.059, .050, -.089).quadraticCurveTo(.022, -.148, -.050, -.102))

function Face({ name, level, payoff }: { name: DollName; level: WeatherLevel; payoff: Payoff }) {
  const { eyes, brows } = expressions[name]
  const frustrated = name === 'frustrated'
  const hopeful = name === 'optimist' && (level === 0 || payoff === 'flake')
  const worried = name === 'optimist' && (level === 1 || level === 2)
  const disappointed = name === 'optimist' && level >= 3 && !hopeful
  const curious = name === 'prepared' && level < 2
  const resigned = name === 'prepared' && level === 4
  const complaining = frustrated && level >= 3
  const squint = frustrated || resigned || disappointed
  const raisedBrows = worried || disappointed
    ? [[[-.153, .108], [-.122, .120], [-.093, .133], [-.063, .145]],
      [[.065, .145], [.095, .134], [.127, .124], [.155, .107]]] as FabricPoint[][]
    : complaining
      ? [[[-.151, .154], [-.115, .150], [-.080, .130], [-.062, .126]],
        [[.064, .126], [.090, .131], [.127, .148], [.155, .150]]] as FabricPoint[][]
      : brows
  const lashes = eyes.map(([x, y], i) => {
    const side = i === 0 ? -1 : 1
    if (squint) {
      return faceLine([[x + side * .034, y + .013], [x + side * .007, y + .002], [x - side * .028, y - .002]], .022)
    }
    return faceLine([[x + side * .030, y + .014], [x + side * .021, y + .028], [x, y + .035]], .016)
  })
  const cheekStitches = [-1, 1].flatMap((side) => (
    [-1, 0, 1].map((i) => faceLine([
      [side * .169 + i * .013 - .005, -.081],
      [side * .169 + i * .013 + .004, -.064 + (1 - Math.abs(i)) * .003],
    ], .014))
  ))
  const frames = [-1, 1].map((side) => (
    oval(.095, .081, 0, 36).map(([x, y]): Point => facialPoint(x + side * .116, y + .036, .032))
  ))
  const browColor = name === 'optimist' ? '#834d35' : '#6a4033'
  return (
    <>
      <group name={`${name}-eyes`} position={[0, .052, 0]}>
        <group position={[0, -.052, 0]}>
          {eyes.map(([x, y], i) => (
            <Puff key={x} p={facialPoint(x, y + (squint ? -.008 : .005), .009)}
              r={[0, Math.sign(x) * .25, squint ? (i ? .13 : -.15) : (i ? -.10 : .12)]}
              s={squint ? [.026, .014, .012] : [.024, i === 0 && name === 'prepared' ? .033 : .038, .015]}
              material={cloth(darkThread, 'felt')} />
          ))}
          <Seams paths={lashes} color={darkThread} radius={squint ? .008 : .009} dash={0} />
          {!squint && <Seams paths={eyes.map(([x, y]) => faceLine([[x - .009, y + .009], [x - .006, y + .021]], .025))}
            color="#9e7969" radius={.004} dash={0} />}
        </group>
      </group>
      <Seams paths={raisedBrows.map((brow) => faceLine(brow, .011))} color={browColor} radius={frustrated ? .010 : .009} dash={0} />
      {[-1, 1].map((side) => (
        <Puff key={side} p={facialPoint(side * .169, -.073, -.002)}
          r={[-.20, side * .56, side * .07]} s={[.038, .019, .010]} material={cloth('#ce8e7d', 'felt')} />
      ))}
      <Seams paths={cheekStitches} color="#b86d67" radius={.0044} dash={0} />
      {hopeful && <>
        <mesh geometry={smilePatch} material={cloth('#6d343b', 'felt')} />
        <Seams paths={[faceLine([[-.073, -.067], [-.034, -.079], [.006, -.080], [.043, -.073], [.069, -.060]], .015)]}
          color="#73363b" radius={.007} dash={0} />
        <Seams paths={[faceLine([[-.022, -.115], [.001, -.112], [.024, -.106]], .016)]}
          color="#be7175" radius={.009} dash={0} />
      </>}
      {(curious || worried) && <>
        <mesh geometry={oPatch} material={cloth('#6d343b', 'felt')} />
        <Seams paths={[oval(.023, .026, 0, 18, [.012, -.098, 0]).map(([x, y]) => facialPoint(x, y, .011))]}
          color="#8b4950" radius={.0045} dash={0} />
      </>}
      {complaining && <mesh geometry={complaintPatch} material={cloth('#753c43', 'felt')} />}
      {((frustrated && !complaining) || disappointed) && <Seams paths={[faceLine([
        [-.052, -.109], [-.028, -.093], [-.004, -.091], [.024, -.099], [.044, -.112],
      ], .010)]} color="#784149" radius={.0085} dash={0} />}
      {name === 'prepared' && level >= 2 && <Seams paths={[faceLine([
        [-.035, -.100], [-.007, -.104], [.019, -.101], [.037, resigned ? -.105 : -.092],
      ], .011)]} color="#784149" radius={.0075} dash={0} />}
      <Puff p={facialPoint(0, -.026, .004)} s={[.036, .023, .023]} material={skin} />
      {frustrated && <Seams paths={[
        ...frames,
        faceLine([[-.023, .036], [0, .051], [.023, .036]], .032),
        [facialPoint(-.207, .057, .03), [-.242, .067, .146], [-.265, .070, .071]],
        [facialPoint(.207, .057, .03), [.242, .067, .146], [.265, .070, .071]],
      ]} color="#604034" radius={.0095} dash={0} />}
    </>
  )
}

function Hair({ name }: { name: DollName }) {
  const hair = cloth(outfits[name].hair, 'cord')
  const long = name === 'optimist'
  const fringe: [Point, Point, Point][] = name === 'prepared' ? [
    [[-.163, .141, .143], [.050, .068, .043], [0, -.18, -.60]],
    [[-.081, .188, .156], [.055, .055, .034], [0, -.08, -.74]],
    [[.021, .196, .157], [.056, .051, .033], [0, .05, -.34]],
    [[.155, .179, .141], [.065, .047, .040], [0, .22, .44]],
  ] : [
    [[-.171, .171, .130], [.060, .061, .047], [0, -.25, -.52]],
    [[-.084, .197, .151], [.065, .055, .041], [0, -.11, -.45]],
    [[.047, .199, .157], [.077, .055, .039], [0, .06, .31]],
    [[.169, .161, .136], [.067, .054, .052], [0, .29, .49]],
  ]
  return (
    <>
      <Puff p={[0, .039, -.092]} s={[.279, .260, .180]} material={hair} />
      {fringe.map(([p, s, r]) => <Puff key={p[0]} p={p} s={s} r={r} material={hair} />)}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * .229, long ? -.018 : .049, long ? .112 : .100]}
          rotation={[0, side * .23, -side * (long ? .16 : .075)]}>
          <group name={`${name}-yarn-${side < 0 ? 'left' : 'right'}`}>
            <StaticCloth>
              {Array.from({ length: long ? 7 : name === 'prepared' ? 3 : 2 }, (_, i) => (
                <Puff key={i} p={[.019 * (i % 2 ? -1 : 1), .057 - i * (long ? .053 : .059), -.004 * i]}
                  r={[0, 0, i % 2 ? -.55 : .50]} s={[.056 - i * .004, .065 - i * .002, .046]} material={hair} />
              ))}
              {long && <Button p={[0, -.251, .032]} size={.030} color="#b45c4f" />}
            </StaticCloth>
          </group>
        </group>
      ))}
    </>
  )
}

function Beanie({ name }: { name: DollName }) {
  const hat = cloth(outfits[name].hat, 'knit')
  const band = cloth(name === 'frustrated' ? '#ddbe96' : outfits[name].hat, 'cord')
  const pom = cloth(name === 'frustrated' ? '#be8776' : '#e0c6a5', 'knit')
  const tilt = name === 'optimist' ? .103 : name === 'frustrated' ? -.067 : -.025
  const crownY = name === 'frustrated' ? .211 : .197
  const pomScale = name === 'optimist' ? 1.17 : name === 'prepared' ? .67 : .88
  return (
    <group rotation={[0, 0, tilt]} position={[0, crownY, -.027]}>
      <mesh geometry={hatGeometry} position={[0, .01, -.010]} scale={[.283, .179, .248]} material={hat} />
      <mesh geometry={hatBandGeometry} rotation={[-Math.PI / 2, 0, 0]} scale={[1.02, .937, 1.10]} material={band} />
      <Seams paths={[Array.from({ length: 27 }, (_, i): Point => {
        const a = -.04 + i * Math.PI / 26
        return [.279 * Math.cos(a), -.015, .258 * Math.sin(a) + .001]
      })]} color={name === 'frustrated' ? '#ad8868' : '#db9d70'} radius={.0068} dash={.025} gap={.028} />
      <group position={[name === 'optimist' ? -.084 : -.039, .182, -.045]} scale={pomScale}>
        <StaticCloth>
          <Puff s={[.083, .076, .081]} material={pom} />
          {Array.from({ length: 7 }, (_, i) => {
            const angle = i * Math.PI * 2 / 7
            return <Puff key={i} p={[.057 * Math.cos(angle), .052 * Math.sin(angle), .022 + (i % 2) * .010]}
              s={[.033, .0335, .041]} material={pom} />
          })}
        </StaticCloth>
      </group>
      {name === 'optimist' && <Button p={[-.196, .006, .191]} size={.043} />}
    </group>
  )
}

function Sleeve({ from, to, width, material }: {
  from: Vector3; to: Vector3; width: number; material: ReturnType<typeof cloth>
}) {
  const direction = to.clone().sub(from)
  const length = direction.length()
  const rotation = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), direction.normalize())
  return (
    <group position={from.clone().lerp(to, .5)} quaternion={rotation}>
      <Puff s={[width, length * .70, width * .91]} material={material} />
    </group>
  )
}

function Arm({ shoulder, hand, name, side }: { shoulder: Point; hand: Point; name: DollName; side: 'left' | 'right' }) {
  const relative = new Vector3(...hand).sub(new Vector3(...shoulder))
  const length = relative.length()
  const rotation = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), relative.normalize())
  const sleeve = cloth(outfits[name].coat, name === 'frustrated' ? 'knit' : name === 'optimist' ? 'plaid' : 'cord')
  const bend = new Vector3(side === 'left' ? -.033 : .034, length * .46, -.019)
  const wrist = new Vector3(0, length * .83, 0)
  const thumb = side === 'left' ? .040 : -.040
  return (
    <group name={`${name}-${side}-arm`} position={shoulder} userData={{ hand }}>
      <group quaternion={rotation}>
        <StaticCloth>
          <Sleeve from={new Vector3(0, -.034, 0)} to={bend} width={.101} material={sleeve} />
          <Sleeve from={bend} to={wrist} width={.087} material={sleeve} />
          <Puff p={[0, wrist.y, .001]} s={[.087, .041, .077]} material={cloth(outfits[name].coat, 'knit')} />
          <Puff p={[0, length, .010]} s={[.068, .067, .062]} material={mitten} />
          <Puff p={[thumb, length - .011, .033]} r={[0, 0, -Math.sign(thumb) * .42]} s={[.028, .037, .030]} material={mitten} />
          <Seams paths={[[[-.062, wrist.y + .004, .057], [0, wrist.y + .007, .079], [.062, wrist.y + .004, .057]]]}
            color="#dabc94" radius={.006} dash={.018} gap={.016} />
        </StaticCloth>
      </group>
    </group>
  )
}

const scarfTail = stuffedPanel([
  [-.053, .008], [.050, .019], [.039, -.087], [.056, -.174], [.092, -.272], [.068, -.318],
  [-.022, -.324], [-.066, -.280], [-.084, -.171], [-.076, -.069],
], [-.005, -.151], .031, 36)

function Scarf({ name }: { name: DollName }) {
  const scarf = cloth(outfits[name].scarf, name === 'frustrated' ? 'plaid' : 'knit')
  const angle = name === 'optimist' ? .55 : name === 'prepared' ? .24 : .37
  const stitch = name === 'optimist' ? '#b9a389' : name === 'prepared' ? '#72809a' : '#c48a7a'
  return (
    <group position={[0, .907, .015]}>
      <Puff p={[0, .039, -.004]} r={[.1, 0, -.10]} s={[.251, .078, .225]} material={scarf} />
      <Puff p={[.012, -.012, .014]} r={[0, 0, .12]} s={[.241, .063, .216]} material={scarf} />
      <group position={[name === 'frustrated' ? .197 : .133, -.030, .166]} rotation={[-.15, -.39, angle]}
        scale={[name === 'frustrated' ? .82 : .96, name === 'prepared' ? .83 : 1, 1]}>
        <group name={`${name}-scarf`}>
          <mesh geometry={scarfTail.geometry} material={scarf} />
          <Seams paths={[scarfTail.seam(.90, .004)]} color={stitch} radius={.0052} dash={.020} gap={.017} />
          <Seams paths={Array.from({ length: 6 }, (_, i): Point[] => {
            const x = -.021 + i * .015
            return [[x, -.308 + (i - 2.5) ** 2 * .002, .010], [x + .014, -.354 + (i - 2.5) ** 2 * .002, .017]]
          })} radius={.006} color={outfits[name].scarf} dash={0} />
        </group>
      </group>
      <Puff p={[.135, -.008, .188]} r={[0, -.25, -.26]} s={[.075, .062, .037]} material={scarf} />
    </group>
  )
}

const foldedPanels = ['#96414c', '#cb9855', '#52718c', '#b87c61', '#923441']
const umbrellaOutline: FabricPoint[] = [[-.084, .23], [-.032, .62], [0, .79], [.033, .62], [.081, .17], [.017, .208], [-.018, .178]]

function FoldedUmbrella() {
  const handle = new CatmullRomCurve3([
    new Vector3(-.015, -.084, 0), new Vector3(.013, -.138, 0),
    new Vector3(.080, -.139, 0), new Vector3(.108, -.078, 0), new Vector3(.102, -.04, 0),
  ])
  return (
    <group name="folded-umbrella" position={[.266, .315, .388]} rotation={[.07, .11, -.24]} scale={[1, .94, 1]}>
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

const coatSize: Point = [.242, .271, .192]
const coatY = .591
const coatEdge = roundedPath(.372, .425, .075, 0).map(([x, y]): Point => [x, y + coatY,
  coatSize[2] * stuffedDepth(x / coatSize[0], y / coatSize[1]) + .008])

function Doll({ name, p, turn, scale, level, payoff }: { name: DollName; p: Point; turn: number; scale: number; level: WeatherLevel; payoff: Payoff }) {
  const outfit = outfits[name]
  const jacket = cloth(outfit.coat, name === 'optimist' ? 'plaid' : name === 'prepared' ? 'cord' : 'knit')
  const pants = cloth(outfit.pants, 'cord')
  const arms: [Point, Point][] = name === 'optimist'
    ? [[[-.179, .768, .035], [-.435, .940, .084]], [[.182, .779, .035], [.404, .987, .102]]]
    : name === 'prepared'
      ? [[[-.185, .775, .062], [.016, .664, .264]], [[.200, .760, .101], [.347, .670, .397]]]
      : [[[-.181, .763, .079], [.099, .683, .265]], [[.186, .765, .095], [-.101, .625, .306]]]
  return (
    <group name={name} position={p} rotation={[0, turn, 0]} scale={scale}>
      <Contact p={[0, .017, -.017]} s={[.98, .75]} />
      <group name={`${name}-pose`}>
        {[-1, 1].map((side) => (
          <group key={side} name={`${name}-${side < 0 ? 'left' : 'right'}-leg`} position={[side * .131, 0, side * -.019]}
            rotation={[0, side * .128, side * .055]}>
            <Contact p={[0, .020, .068]} s={[.46, .48]} />
            <Stuffed p={[0, .241, .010]} s={[.102, .149, .109]} material={pants} />
            <Puff p={[0, .153, .024]} s={[.103, .044, .107]} material={pants} />
            <Stuffed p={[0, .085, .067]} s={[.115, .067, .149]} material={boot} />
            <Stuffed p={[0, .039, .068]} s={[.118, .026, .152]} material={sole} />
            <Seams paths={[[[-.054, .105, .194], [.052, .121, .181]], [[-.048, .120, .181], [.053, .108, .191]],
              [[-.072, .186, .105], [-.074, .288, .108]]]} color="#d2a674" radius={.006} dash={.043} gap={.019} />
          </group>
        ))}
        <group name={`${name}-breath`} position={[0, .359, 0]}>
          <group position={[0, -.359, 0]}>
            <Stuffed p={[0, coatY, .001]} s={coatSize} material={jacket} />
            <Stuffed p={[0, .385, .003]} s={[.239, .058, .183]} material={cloth(outfit.coat, 'knit')} />
            <Seams paths={[coatEdge, [[-.019, .386, .177], [-.019, .471, .193], [-.019, .636, .198], [-.019, .781, .173]]]}
              color="#e5bf8c" radius={.0075} dash={.028} gap={.026} />
            {name !== 'frustrated' && <group position={[-.122, .472, .196]} rotation={[0, 0, -.12]}>
              <Stuffed s={[.062, .057, .020]} material={cloth(name === 'optimist' ? '#cfab83' : '#9f5b3d', 'plaid')} />
              <Seams paths={[roundedPath(.103, .094, .021, .016)]} color="#e8c194" radius={.0055} dash={.017} gap={.012} />
            </group>}
            {[.458, .574, .692].map((y) => <Button key={y} p={[.048, y, .205]} size={.035} />)}
            {arms.map(([shoulder, hand], i) => <Arm key={i} shoulder={shoulder} hand={hand} name={name} side={i === 0 ? 'left' : 'right'} />)}
            {name === 'prepared' && <><FoldedUmbrella /><OpeningUmbrella /></>}
            {name === 'optimist' && <OpeningUmbrella name="optimist-umbrella" />}
            <Scarf name={name} />
            <group name={`${name}-head`} position={[0, .944, .031]}>
              <group rotation={[name === 'optimist' ? -.175 : name === 'prepared' ? -.055 : .023,
                name === 'prepared' ? -.080 : .018, name === 'optimist' ? -.105 : name === 'frustrated' ? -.063 : .093]}>
                <group position={[0, .222, .018]} scale={1.12}>
                  <Puff s={headSize} material={skin} />
                  {[-1, 1].map((side) => <Puff key={side} p={[side * .242, -.044, .012]} s={[.041, .060, .049]} material={skin} />)}
                  <Hair name={name} />
                  <Face name={name} level={level} payoff={payoff} />
                  <Beanie name={name} />
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  )
}

export function Dolls({ level, payoff }: { level: WeatherLevel; payoff: Payoff }) {
  return (
    <>
      <Doll name="optimist" p={[-.83, floorY, 1.105]} turn={.08} scale={1.065} level={level} payoff={payoff} />
      <Doll name="prepared" p={[.055, floorY, 1.23]} turn={-.028} scale={1.087} level={level} payoff={payoff} />
      <Doll name="frustrated" p={[.952, floorY, .99]} turn={-.125} scale={1.039} level={level} payoff={payoff} />
    </>
  )
}
