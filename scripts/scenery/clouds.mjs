/**
 * Renders the clouds of the site from nothing but noise and light: a ray is walked through a
 * volume of water for every pixel, and from each point another one towards the light.
 * Usage: node scripts/scenery/clouds.mjs [name ...] [--preview folder]
 * Every cloud becomes two masks, its body and the part of it that is lit, so a page can give
 * both their own colours and one set of pictures serves every sky.
 */
import { Buffer } from 'node:buffer'
import console from 'node:console'
import { mkdir } from 'node:fs/promises'
import { availableParallelism } from 'node:os'
import { performance } from 'node:perf_hooks'
import process from 'node:process'
import { URL } from 'node:url'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import sharp from 'sharp'

const size = 128, mask = size - 1
const clamp = (value, low = 0, high = 1) => value < low ? low : value > high ? high : value
const smooth = (from, to, value) => { const t = clamp((value - from) / (to - from)); return t * t * (3 - 2 * t) }
function seeded(seed) { let state = seed; return () => (state = state * 48271 % 2147483647) / 2147483647 }

/** One cube of noise that repeats on every side: billows in the first half, fine wisps in the second. */
function noiseVolume() {
  const volume = new Float32Array(new SharedArrayBuffer(size ** 3 * 2 * 4)), random = seeded(20270101)
  const cells = count => { const points = new Float32Array(count ** 3 * 3); for (let i = 0; i < points.length; i++) points[i] = random(); return points }
  const worley = (points, count, x, y, z) => {
    const cx = Math.floor(x * count), cy = Math.floor(y * count), cz = Math.floor(z * count)
    let best = 9
    for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const at = (((cz + k + count) % count) * count + (cy + j + count) % count) * count + (cx + i + count) % count
      const dx = cx + i + points[at * 3] - x * count, dy = cy + j + points[at * 3 + 1] - y * count, dz = cz + k + points[at * 3 + 2] - z * count
      best = Math.min(best, dx * dx + dy * dy + dz * dz)
    }
    return 1 - Math.min(1, Math.sqrt(best))
  }
  const layers = [4, 8, 16, 32].map(count => [cells(count), count])
  for (let z = 0, at = 0; z < size; z++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++, at++) {
    const [a, b, c, d] = layers.map(([points, count]) => worley(points, count, x / size, y / size, z / size))
    volume[at] = a * .58 + b * .28 + c * .14
    volume[size ** 3 + at] = b * .3 + c * .4 + d * .3
  }
  return volume
}

const sampler = volume => (x, y, z, part = 0) => {
  x = x * size; y = y * size; z = z * size
  const x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z), fx = x - x0, fy = y - y0, fz = z - z0, base = part * size ** 3
  const xa = x0 & mask, xb = x0 + 1 & mask, ya = (y0 & mask) * size, yb = (y0 + 1 & mask) * size, za = base + (z0 & mask) * size * size, zb = base + (z0 + 1 & mask) * size * size
  const top = (volume[za + ya + xa] * (1 - fx) + volume[za + ya + xb] * fx) * (1 - fy) + (volume[za + yb + xa] * (1 - fx) + volume[za + yb + xb] * fx) * fy
  const low = (volume[zb + ya + xa] * (1 - fx) + volume[zb + ya + xb] * fx) * (1 - fy) + (volume[zb + yb + xa] * (1 - fx) + volume[zb + yb + xb] * fx) * fy
  return top * (1 - fz) + low * fz
}

/**
 * A cloud is a heap of round puffs with billows growing out of them. A puff is [x, y, z, radius].
 * Strips are 4 wide and close on themselves, so they can drift for ever without a seam.
 */
function heap(random, puffs, x, y, z, radius, stories, lean = 0) {
  for (let story = 0, high = y, wide = radius; story < stories; story++) {
    const around = Math.max(2, Math.round(5 - story * .8))
    for (let index = 0; index < around; index++) puffs.push([x + lean * story * radius * .5 + (random() - .5) * wide * 2.2, high + (random() - .5) * wide * .4, z + (random() - .5) * wide * 1.3, wide * (.55 + random() * .5)])
    high += wide * (.75 + random() * .3); wide *= .7 + random() * .12
  }
}
const clouds = {
  // A sea of cloud seen from a little above, for the horizon.
  sea: { width: 2048, height: 543, high: 1.06, depth: 2.4, tilt: .2, light: [.42, .5, .75], seed: 11, billow: .2, fine: .07, base: .1,
    puffs(random) {
      const puffs = []
      for (let index = 0; index < 15; index++) heap(random, puffs, random() * 4, .1 + random() * .06, .5 + random() * 1.8, .17 + random() * .14, 2 + Math.floor(random() * 2.4))
      for (let index = 0; index < 70; index++) puffs.push([random() * 4, .02 + random() * .07, random() * 2.4, .12 + random() * .13])
      return puffs
    } },
  // Mist that creeps over the ground in front.
  mist: { width: 1536, height: 300, high: .78, depth: 1.5, tilt: .12, light: [.3, .8, .5], seed: 23, billow: .26, fine: .12, base: .04, thin: 5,
    puffs(random) {
      const puffs = []
      for (let index = 0; index < 46; index++) { const x = random() * 4; puffs.push([x, .05 + random() * .12 + .07 * Math.sin(x * Math.PI), random() * 1.5, .1 + random() * .17]) }
      return puffs
    } },
  // A tower at the side of the stage, falling away towards the middle. Mirrored, it closes the other side.
  tower: { width: 1400, height: 1000, span: 2.8, high: 2, depth: 2.2, tilt: .06, light: [.66, .34, .66], seed: 41, billow: .24, fine: .08, base: .1, loose: true,
    puffs(random) {
      const puffs = []
      heap(random, puffs, .1, .35, 1.2, .5, 4, .2); heap(random, puffs, .62, .28, .9, .42, 3, .2); heap(random, puffs, 1.12, .2, 1.3, .32, 3, .1); heap(random, puffs, 1.6, .14, .8, .23, 2, .1)
      for (let index = 0; index < 26; index++) { const x = random() ** 1.3 * 2.3; puffs.push([x, .05 + random() * .1, random() * 2, .14 + (2.4 - x) * .08 * random()]) }
      return puffs
    } },
  // Long thin clouds high up.
  veil: { width: 1792, height: 420, high: .94, depth: 1.2, tilt: 0, light: [.3, -.35, .8], seed: 67, billow: .3, fine: .2, base: -1, thin: 3.4, stretch: 3, airy: true,
    puffs(random) {
      const puffs = []
      for (let index = 0; index < 12; index++) { const x = random() * 4, y = .2 + random() * .5; for (let part = 0; part < 6; part++) puffs.push([x + (random() - .5) * 1.1, y + (random() - .5) * .07, random() * 1.2, .05 + random() * .09]) }
      return puffs
    } },
}
const cell = 1 / 56
/** How deep a place lies inside the puffs, on a grid, so the walk does not ask every puff. */
function fieldOf(name) {
  const { span = 4, high, depth, tilt, seed, puffs, base, loose, stretch = 1 } = clouds[name], floor = .3, nx = Math.ceil(span / cell) + 1, ny = Math.ceil((high + tilt * depth + floor * 2) / cell), nz = Math.ceil(depth / cell) + 1
  const field = new Float32Array(new SharedArrayBuffer(nx * ny * nz * 4)).fill(-.4)
  for (const [px, py, pz, radius] of puffs(seeded(seed))) {
    const wide = radius * stretch + .4
    for (let k = Math.max(0, Math.floor((pz - radius - .4) / cell)); k < Math.min(nz, (pz + radius + .4) / cell); k++) for (let j = Math.max(0, Math.floor((py + floor - radius - .4) / cell)); j < Math.min(ny, (py + floor + radius + .4) / cell); j++) for (let i = Math.floor((px - wide) / cell); i < (px + wide) / cell; i++) {
      const turns = nx - 1, column = loose ? i : ((i % turns) + turns) % turns
      if (column < 0 || column >= nx) continue
      const inside = radius - Math.hypot((i * cell - px) / stretch, j * cell - floor - py, k * cell - pz), at = (k * ny + j) * nx + column, before = field[at], soft = Math.max(0, .09 - Math.abs(inside - before)) / .09
      field[at] = Math.max(inside, before) + soft * soft * .0225
    }
  }
  if (!loose) for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) field[(k * ny + j) * nx + nx - 1] = field[(k * ny + j) * nx]
  // Flat underneath, as real heaps of cloud are.
  if (base > -1) for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) { const under = (j * cell - floor - base + .25) * 1.2; for (let i = 0; i < nx; i++) { const at = (k * ny + j) * nx + i; field[at] = Math.min(field[at], under) } }
  return { field, nx, ny, nz, floor }
}

function renderRows({ name, volume, grid, from, to }) {
  const cloud = clouds[name], { width, height, high, tilt, depth, billow, fine, thin = 20, span = 4, loose, airy } = cloud, { field, nx, ny, nz, floor } = grid, noise = sampler(volume)
  const length = Math.hypot(...cloud.light), [lx, ly, lz] = cloud.light.map(part => part / length)
  const inside = (x, y, z) => {
    let gx = x / cell
    const gy = (y + floor) / cell, gz = z / cell
    if (!loose) gx = (gx % (nx - 1) + nx - 1) % (nx - 1)
    if (gx < 0 || gx >= nx - 1 || gy < 0 || gy >= ny - 1 || gz < 0 || gz >= nz - 1) return -.4
    const i = gx | 0, j = gy | 0, k = gz | 0, fx = gx - i, fy = gy - j, fz = gz - k, at = (k * ny + j) * nx + i, up = nx, back = ny * nx
    const mix = base => (field[base] * (1 - fx) + field[base + 1] * fx) * (1 - fy) + (field[base + up] * (1 - fx) + field[base + up + 1] * fx) * fy
    return mix(at) * (1 - fz) + mix(at + back) * fz
  }
  const density = (x, y, z, close) => {
    const deep = inside(x, y, z)
    if (deep < -billow * .6) return 0
    const grown = deep + (noise(airy ? x / 2 : x, y * (airy ? 2 : 1) + .13, z) - .52) * billow * 1.9
    if (grown < -fine) return 0
    const body = close ? grown + (noise(x, y, z, 1) - .55) * fine * 1.7 + (noise(x * 3, y * 3, z * 3, 1) - .55) * fine * .5 : grown
    return body <= 0 ? 0 : Math.min(1, body * (airy ? 5 : 11))
  }
  const out = new Float32Array((to - from) * width * 2), steps = 110, step = depth / steps
  let dice = from * 7919 + 17
  const random = () => (dice = dice * 48271 % 2147483647) / 2147483647
  for (let row = from; row < to; row++) for (let column = 0; column < width; column++) {
    const x = (column + .5) / width * span, y = (1 - (row + .5) / height) * high
    let through = 1, lit = 0
    for (let index = 0, start = random(); index < steps && through > .015; index++) {
      const z = (index + start) * step, at = y + tilt * (z - depth * .5), here = density(x, at, z, true)
      if (here <= 0) continue
      let shade = 0
      for (let reach = 0, far = .022, gap = .022; reach < 8; reach++, gap *= 1.5, far += gap) shade += density(x + lx * far, at + ly * far, z + lz * far, reach < 4) * gap
      const straight = Math.exp(-shade * 11), spread = Math.exp(-shade * 2.6), share = through * (1 - Math.exp(-here * step * thin * 2))
      lit += share * (straight * .62 + spread * .3 + .08 * clamp(at / high))
      through *= Math.exp(-here * step * thin * 2)
    }
    const body = 1 - through, place = ((row - from) * width + column) * 2
    out[place] = body; out[place + 1] = lit
  }
  return out
}

async function render(name, volume) {
  const grid = fieldOf(name)
  const { width, height } = clouds[name], hands = Math.max(1, Math.min(12, availableParallelism() - 2)), band = 20, rows = []
  for (let from = 0; from < height; from += band) rows.push([from, Math.min(height, from + band)])
  const picture = new Float32Array(width * height * 2)
  await Promise.all(Array.from({ length: hands }, () => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { name, volume, grid } }), next = () => { const job = rows.shift(); if (job) worker.postMessage(job); else void worker.terminate().then(resolve) }
    worker.on('message', ([from, part]) => { picture.set(part, from * width * 2); next() }); worker.on('error', reject); next()
  })))
  return picture
}

const webp = (alpha, width, height, wide = width) => {
  const pixels = Buffer.alloc(width * height * 4, 255)
  for (let index = 0; index < alpha.length; index++) pixels[index * 4 + 3] = Math.round(clamp(alpha[index]) * 255)
  return sharp(pixels, { raw: { width, height, channels: 4 } }).blur(.9).resize(wide).webp({ quality: 1, alphaQuality: 76, effort: 6 })
}

if (isMainThread) {
  const args = process.argv.slice(2), previewAt = args.indexOf('--preview'), preview = previewAt < 0 ? null : args.splice(previewAt, 2)[1]
  const names = args.length ? args : Object.keys(clouds), folder = preview ?? 'src/app/scenery', volume = noiseVolume()
  await mkdir(folder, { recursive: true })
  for (const name of names) {
    const started = performance.now(), { width, height, loose } = clouds[name], picture = await render(name, volume), body = new Float32Array(width * height), light = new Float32Array(width * height)
    for (let index = 0; index < body.length; index++) {
      const column = index % width / width, row = Math.floor(index / width) / height
      // Strips melt into what stands below them; a tower also melts away on its open side.
      const fade = smooth(1, .74, row) * (loose ? smooth(1, .8, column) : 1)
      body[index] = picture[index * 2] * fade
      light[index] = clamp(picture[index * 2 + 1] * 1.12) ** 1.15 * fade
    }
    const files = await Promise.all([[body, 'body'], [light, 'light']].flatMap(([alpha, part]) => [webp(alpha, width, height).toFile(`${folder}/${name}-${part}.webp`), webp(alpha, width, height, Math.round(width / 2)).toFile(`${folder}/${name}-${part}-small.webp`)]))
    console.log(name, `${Math.round(performance.now() - started)} ms`, files.map(file => `${Math.round(file.size / 1024)} KB`).join(' + '))
    if (preview) {
      const paint = (alpha, [r, g, b]) => { const pixels = Buffer.alloc(width * height * 4); for (let index = 0; index < alpha.length; index++) pixels.set([r, g, b, Math.round(clamp(alpha[index]) * 255)], index * 4); return { input: pixels, raw: { width, height, channels: 4 } } }
      const sky = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><linearGradient id="a" x2="0" y2="1"><stop stop-color="#2d2a5c"/><stop offset=".5" stop-color="#8a5a80"/><stop offset="1" stop-color="#f2c79c"/></linearGradient><rect width="100%" height="100%" fill="url(#a)"/></svg>`)
      await sharp(sky).composite([paint(body, [92, 66, 112]), paint(light, [255, 222, 190])]).png().toFile(`${folder}/${name}.png`)
    }
  }
} else {
  const { name, volume, grid } = workerData
  parentPort.on('message', ([from, to]) => { const part = renderRows({ name, volume, grid, from, to }); parentPort.postMessage([from, part], [part.buffer]) })
}
