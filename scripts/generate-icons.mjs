/**
 * Generates the PWA icon set without an image dependency.
 *
 * PaisaLeaf's mark is a lime leaf (the intersection of two circles) on a deep green
 * field. Everything is drawn from signed distance functions and encoded as PNG
 * with Node's zlib, so the icons are reproducible from source.
 *
 * Run: node scripts/generate-icons.mjs
 */

import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'public', 'icons')
mkdirSync(outDir, { recursive: true })

const BG_TOP = [18, 59, 43]
const BG_BOTTOM = [12, 44, 31]
const LEAF = [216, 237, 195]
const VEIN = [31, 107, 74]

function mix(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ]
}

function inCircle(x, y, cx, cy, r) {
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r
}

function distanceToSegment(x, y, x1, y1, x2, y2) {
  const dx = x2 - x1
  const dy = y2 - y1
  const lengthSquared = dx * dx + dy * dy
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / lengthSquared))
  const px = x1 + t * dx
  const py = y1 + t * dy
  return Math.hypot(x - px, y - py)
}

function inRoundedRect(x, y, radius) {
  const dx = Math.max(Math.abs(x - 0.5) - (0.5 - radius), 0)
  const dy = Math.max(Math.abs(y - 0.5) - (0.5 - radius), 0)
  return Math.hypot(dx, dy) <= radius
}

function sample(x, y, scale, rounded) {
  if (rounded && !inRoundedRect(x, y, 0.23)) return [0, 0, 0, 0]

  // Normalise the mark around the centre and scale for maskable safe zones.
  const nx = (x - 0.5) / scale + 0.5
  const ny = (y - 0.5) / scale + 0.5

  const bg = mix(BG_TOP, BG_BOTTOM, Math.min(Math.max(y, 0), 1))
  const leaf =
    inCircle(nx, ny, 0.442, 0.418, 0.238) && inCircle(nx, ny, 0.598, 0.622, 0.238)
  const stem =
    distanceToSegment(nx, ny, 0.400, 0.676, 0.331, 0.770) <= 0.0105
  const vein =
    leaf &&
    distanceToSegment(nx, ny, 0.445, 0.432, 0.598, 0.624) <= 0.0075

  if (vein) return [...VEIN, 255]
  if (leaf || stem) return [...LEAF, 255]
  return [...bg, 255]
}

function render(size, { scale = 1, rounded = true } = {}) {
  const pixels = Buffer.alloc(size * size * 4)
  const samples = 3
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      for (let sy = 0; sy < samples; sy += 1) {
        for (let sx = 0; sx < samples; sx += 1) {
          const px = (x + (sx + 0.5) / samples) / size
          const py = (y + (sy + 0.5) / samples) / size
          const [cr, cg, cb, ca] = sample(px, py, scale, rounded)
          r += cr * ca
          g += cg * ca
          b += cb * ca
          a += ca
        }
      }
      const count = samples * samples
      const alpha = a / count
      const offset = (y * size + x) * 4
      pixels[offset] = alpha > 0 ? Math.round(r / a) : 0
      pixels[offset + 1] = alpha > 0 ? Math.round(g / a) : 0
      pixels[offset + 2] = alpha > 0 ? Math.round(b / a) : 0
      pixels[offset + 3] = Math.round(alpha)
    }
  }
  return pixels
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buffer) {
  let c = 0xffffffff
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const payload = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(payload), 0)
  return Buffer.concat([length, payload, crc])
}

function encodePng(size, pixels) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header[8] = 8 // bit depth
  header[9] = 6 // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y += 1) {
    raw[y * (size * 4 + 1)] = 0
    pixels.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const targets = [
  { file: 'icon-192.png', size: 192, scale: 1, rounded: true },
  { file: 'icon-512.png', size: 512, scale: 1, rounded: true },
  { file: 'maskable-512.png', size: 512, scale: 0.78, rounded: false },
  { file: 'apple-touch-icon-180.png', size: 180, scale: 0.92, rounded: false },
]

for (const target of targets) {
  const pixels = render(target.size, target)
  writeFileSync(join(outDir, target.file), encodePng(target.size, pixels))
  console.log(`wrote public/icons/${target.file}`)
}
