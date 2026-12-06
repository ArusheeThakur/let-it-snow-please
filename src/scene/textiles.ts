import {
  CanvasTexture, Color, MeshBasicMaterial, MeshStandardMaterial,
  RepeatWrapping, SRGBColorSpace,
} from 'three'

export const palette = {
  navy: '#111C2B',
  burgundy: '#842E3D',
  green: '#405740',
  cream: '#E8D7B8',
  mustard: '#C79443',
  denim: '#435B78',
  amber: '#FFC477',
}

type Fabric = 'linen' | 'knit' | 'felt' | 'cord' | 'plaid' | 'velvet'
const fabrics = new Map<Fabric, CanvasTexture>()
const materials = new Map<string, MeshStandardMaterial>()
const threads = new Map<string, MeshStandardMaterial>()

export function randomFrom(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function canvasTexture(size: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d')!
  paint(context)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function textile(kind: Fabric) {
  const cached = fabrics.get(kind)
  if (cached) return cached

  const size = 256
  const random = randomFrom(78)
  const texture = canvasTexture(size, (ctx) => {
    const pixels = ctx.createImageData(size, size)
    const warp = Array.from({ length: size }, () => random() * 15)
    const weft = Array.from({ length: size }, () => random() * 16)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const index = (y * size + x) * 4
        const cross = ((x >> 2) + (y >> 2)) % 2 === 0
        const yarn = cross ? Math.sin(x * Math.PI / 2) : Math.sin(y * Math.PI / 2)
        const wale = Math.pow((1 + Math.cos(x * Math.PI / 8)) / 2, 2)
        const lint = (random() - .5) * 45
        const grain = 204 + lint + yarn * 14 + warp[x] - weft[y]
        const tartan = (i: number) => {
          const band = i % 64
          if (band === 11 || band === 13 || band === 42) return .52
          if (band >= 17 && band <= 38) return band === 26 || band === 28 ? 1.25 : .58
          return band < 8 || band > 54 ? .8 : 1.04
        }
        let value = grain
        if (kind === 'cord') value = 143 + wale * 85 + lint
        if (kind === 'felt') value = 207 + lint + warp[x] * .4 - weft[y] * .4
        if (kind === 'velvet') value = 205 + lint + 9 * Math.sin(x * .34 + y * .04)
        if (kind === 'plaid') value = grain * (tartan(x) * .54 + tartan(y) * .46)
        pixels.data[index] = value + (kind === 'plaid' && value > 213 ? 26 : 0)
        pixels.data[index + 1] = value
        pixels.data[index + 2] = value - (kind === 'plaid' ? 17 : 0)
        pixels.data[index + 3] = 255
      }
    }
    ctx.putImageData(pixels, 0, 0)

    if (kind === 'knit') {
      ctx.lineCap = 'round'
      for (let y = -16; y < size + 16; y += 16) {
        for (let x = 0; x < size; x += 16) {
          for (const side of [-1, 1]) {
            const stitch = () => {
              ctx.beginPath()
              ctx.moveTo(x + 8 + side * 2, y + 16)
              ctx.bezierCurveTo(x + 8 + side * 7, y + 13, x + 8 + side * 8, y + 3, x + 8 + side * 4, y - 1)
            }
            stitch()
            ctx.strokeStyle = 'rgba(60,49,45,.70)'
            ctx.lineWidth = 7
            ctx.stroke()
            stitch()
            ctx.strokeStyle = 'rgba(244,234,222,.65)'
            ctx.lineWidth = 4.8
            ctx.stroke()
            stitch()
            ctx.strokeStyle = 'rgba(255,248,234,.32)'
            ctx.lineWidth = 1.65
            ctx.stroke()
          }
        }
      }
    }

    if (kind === 'felt' || kind === 'velvet') {
      for (let i = 0; i < 8400; i++) {
        const x = random() * size
        const y = random() * size
        ctx.strokeStyle = i % 2 ? 'rgba(255,247,237,.22)' : 'rgba(63,53,51,.27)'
        ctx.lineWidth = .45 + random() * .85
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.quadraticCurveTo(x + random() * 2 - 1, y - 2, x + random() * 5 - 2.5, y - 4)
        ctx.stroke()
      }
    }
  })
  texture.wrapS = texture.wrapT = RepeatWrapping
  fabrics.set(kind, texture)
  return texture
}

export function cloth(color: string, kind: Fabric = 'linen') {
  const key = color + kind
  const cached = materials.get(key)
  if (cached) return cached
  const texture = textile(kind)
  const material = new MeshStandardMaterial({
    color,
    map: texture,
    bumpMap: texture,
    bumpScale: kind === 'felt' ? .018 : .031,
    roughness: .96,
  })
  materials.set(key, material)
  return material
}

export function thread(color: string) {
  let material = threads.get(color)
  if (!material) {
    material = new MeshStandardMaterial({ color, roughness: .97 })
    threads.set(color, material)
  }
  return material
}

let shadow: MeshBasicMaterial | undefined
export function shadowMaterial() {
  shadow ??= new MeshBasicMaterial({
    map: canvasTexture(128, (ctx) => {
      const gradient = ctx.createRadialGradient(64, 64, 6, 64, 64, 64)
      gradient.addColorStop(0, 'rgba(13,8,11,.72)')
      gradient.addColorStop(.45, 'rgba(13,8,11,.47)')
      gradient.addColorStop(1, 'rgba(13,8,11,0)')
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, 128, 128)
    }),
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    opacity: .75,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  })
  return shadow
}

export function windowCloth() {
  const texture = textile('linen')
  return new MeshStandardMaterial({
    color: '#ffd699',
    map: texture,
    bumpMap: texture,
    bumpScale: .019,
    emissive: new Color('#ff9439'),
    emissiveMap: texture,
    emissiveIntensity: 1.17,
    roughness: .85,
  })
}
