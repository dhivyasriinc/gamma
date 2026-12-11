import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'

/**
 * Gamma app icon generator — pure JS, no native deps.
 * Draws a deep-navy rounded tile, a warm coral glow and a geometric Γ
 * with 4x supersampling for clean edges.
 */

const OUT = path.join(process.cwd(), 'public', 'icons')
fs.mkdirSync(OUT, { recursive: true })

const NAVY_TOP = [17, 33, 56]
const NAVY_BOTTOM = [8, 16, 28]
const CORAL = [232, 86, 75]
const CORAL_LIGHT = [255, 138, 120]
const WHITE = [250, 248, 243]

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))
const clamp01 = (v) => Math.max(0, Math.min(1, v))

function roundedRectSDF(px, py, x, y, w, h, r) {
  const cx = x + w / 2
  const cy = y + h / 2
  const dx = Math.abs(px - cx) - (w / 2 - r)
  const dy = Math.abs(py - cy) - (h / 2 - r)
  const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0))
  return outside + Math.min(Math.max(dx, dy), 0) - r
}

function inRounded(px, py, x, y, w, h, r) {
  return roundedRectSDF(px, py, x, y, w, h, r) <= 0
}

function distanceToSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax
  const aby = by - ay
  const t = clamp01(((px - ax) * abx + (py - ay) * aby) / (abx * abx + aby * aby))
  const x = ax + abx * t
  const y = ay + aby * t
  return Math.hypot(px - x, py - y)
}

function draw(size, { maskable = false, rounded = true } = {}) {
  const SS = 4
  const S = size * SS
  const canvas = new Float32Array(S * S * 4) // rgba 0..1

  const radius = maskable ? 0 : S * 0.235
  const glyphScale = maskable ? 0.62 : 0.72
  const gx = S * (0.5 - glyphScale * 0.12)
  const stemX = gx - S * glyphScale * 0.26
  const stemW = S * 0.088
  const topY = S * 0.5 - S * glyphScale * 0.38
  const topH = S * 0.082
  const barW = S * glyphScale * 0.58
  const stemBottom = topY + S * glyphScale * 0.76
  const glowX = S * 0.77
  const glowY = S * 0.24
  const glowR = S * 0.2

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const px = x + 0.5
      const py = y + 0.5
      const inside = maskable || !rounded || inRounded(px, py, 0, 0, S, S, radius)
      if (!inside) continue

      // Background diagonal gradient.
      const t = clamp01((px / S) * 0.35 + (py / S) * 0.75)
      let color = mix(NAVY_TOP, NAVY_BOTTOM, t)

      // Soft coral glow in the upper-right.
      const glowDist = Math.hypot(px - glowX, py - glowY) / glowR
      if (glowDist < 1.6) {
        const glow = Math.pow(clamp01(1 - glowDist / 1.6), 2.2) * 0.5
        color = mix(color, CORAL, glow)
      }

      // Subtle coral seam at the bottom.
      const seam = clamp01((py / S - 0.86) / 0.2)
      if (seam > 0) color = mix(color, CORAL, seam * 0.1)

      // Γ glyph — rounded stem + top bar.
      const inStem = inRounded(px, py, stemX, topY, stemW, stemBottom - topY, stemW / 2)
      const inBar = inRounded(px, py, stemX, topY, barW, topH, topH / 2)
      if (inStem || inBar) {
        const edge = Math.min(
          Math.abs(roundedRectSDF(px, py, stemX, topY, stemW, stemBottom - topY, stemW / 2)),
          Math.abs(roundedRectSDF(px, py, stemX, topY, barW, topH, topH / 2)),
        )
        const shade = mix(WHITE, [235, 231, 222], clamp01(edge / (S * 0.02)) * 0.25)
        color = shade
      }

      // Coral accent dot.
      const dotR = S * 0.052
      const dotX = stemX + barW + S * 0.062
      const dotY = topY + topH + S * 0.075
      const dotDist = Math.hypot(px - dotX, py - dotY)
      if (dotDist < dotR * 2.4) {
        const halo = Math.pow(clamp01(1 - dotDist / (dotR * 2.4)), 2) * 0.5
        color = mix(color, CORAL_LIGHT, halo)
      }
      if (dotDist < dotR) {
        const shade = 0.5 + 0.5 * (1 - dotDist / dotR)
        color = mix(CORAL, CORAL_LIGHT, shade)
      }

      const idx = (y * S + x) * 4
      canvas[idx] = color[0]
      canvas[idx + 1] = color[1]
      canvas[idx + 2] = color[2]
      canvas[idx + 3] = 255
    }
  }

  // Box-filter downsample.
  const png = new PNG({ width: size, height: size })
  const norm = SS * SS
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      for (let dy = 0; dy < SS; dy++) {
        for (let dx = 0; dx < SS; dx++) {
          const idx = ((y * SS + dy) * S + (x * SS + dx)) * 4
          r += canvas[idx]
          g += canvas[idx + 1]
          b += canvas[idx + 2]
          a += canvas[idx + 3]
        }
      }
      const out = (y * size + x) * 4
      png.data[out] = Math.round(r / norm)
      png.data[out + 1] = Math.round(g / norm)
      png.data[out + 2] = Math.round(b / norm)
      png.data[out + 3] = Math.round(a / norm)
    }
  }
  return PNG.sync.write(png)
}

function write(name, size, options) {
  const buffer = draw(size, options)
  fs.writeFileSync(path.join(OUT, name), buffer)
  console.log(`  ✓ icons/${name} (${size}×${size})`)
}

write('icon-192.png', 192)
write('icon-512.png', 512)
write('maskable-512.png', 512, { maskable: true, rounded: false })
write('maskable-192.png', 192, { maskable: true, rounded: false })

// Apple touch icon (full-bleed navy, 180px).
const apple = draw(180, { maskable: true, rounded: false })
fs.writeFileSync(path.join(process.cwd(), 'public', 'apple-touch-icon.png'), apple)
console.log('  ✓ apple-touch-icon.png (180×180)')

// Favicon SVG mirrors the generated mark.
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#112138"/>
      <stop offset="1" stop-color="#080f1c"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.78" cy="0.22" r="0.6">
      <stop offset="0" stop-color="#E8564B" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#E8564B" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="64" height="64" rx="15" fill="url(#bg)"/>
  <rect width="64" height="64" rx="15" fill="url(#glow)"/>
  <path d="M21 17h22v6H27v24h-6z" fill="#FAF8F3"/>
  <circle cx="43" cy="43" r="4.2" fill="#F0685B"/>
</svg>
`
fs.writeFileSync(path.join(process.cwd(), 'public', 'favicon.svg'), favicon)
console.log('  ✓ favicon.svg')
