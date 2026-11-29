// A tiny QR code maker (byte mode, error correction M, versions 1–6, so up to 106 characters).
// The mock layer needs real, scannable QR codes for the students' cards, and we may not add npm packages.
// The real backend draws its QR on the server; this is only for demo mode. Based on the public QR spec
// (same steps as Project Nayuki's reference: data → Reed-Solomon → place modules → pick the best mask).

const DATA_CW = [0, 16, 28, 44, 64, 86, 108] // data codewords per version at level M
const ECC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16]
const BLOCKS = [0, 1, 1, 1, 2, 2, 4]
const ALIGN = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34]]

// Reed-Solomon arithmetic in GF(256)
const EXP = new Array<number>(512), LOG = new Array<number>(256)
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d }
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]!
const mul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : EXP[LOG[a]! + LOG[b]!]!)

function eccOf(data: number[], n: number): number[] {
  let gen = [1]
  for (let i = 0; i < n; i++) {
    const next = new Array<number>(gen.length + 1).fill(0)
    gen.forEach((c, j) => { next[j] ^= c; next[j + 1] ^= mul(c, EXP[i]!) })
    gen = next
  }
  const rem = new Array<number>(n).fill(0)
  for (const d of data) {
    const f = d ^ rem.shift()!
    rem.push(0)
    for (let i = 0; i < n; i++) rem[i]! ^= mul(gen[i + 1]!, f)
  }
  return rem
}

export function qrMatrix(text: string): boolean[][] {
  const bytes = [...new TextEncoder().encode(text)]
  let v = 1
  while (v <= 6 && bytes.length > DATA_CW[v]! - 2) v++
  if (v > 6) throw new Error('QR text too long for the demo generator')

  // 1. bits: mode 0100, length, bytes, terminator, padding
  const bits: number[] = []
  const put = (val: number, len: number) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1) }
  put(4, 4); put(bytes.length, 8); bytes.forEach((b) => put(b, 8))
  put(0, Math.min(4, DATA_CW[v]! * 8 - bits.length))
  while (bits.length % 8) bits.push(0)
  const data: number[] = []
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2))
  for (let pad = 0xec; data.length < DATA_CW[v]!; pad ^= 0xec ^ 0x11) data.push(pad)

  // 2. blocks + error correction, interleaved
  const per = DATA_CW[v]! / BLOCKS[v]!
  const blocks = Array.from({ length: BLOCKS[v]! }, (_, i) => data.slice(i * per, (i + 1) * per))
  const eccs = blocks.map((b) => eccOf(b, ECC_PER_BLOCK[v]!))
  const all: number[] = []
  for (let i = 0; i < per; i++) blocks.forEach((b) => all.push(b[i]!))
  for (let i = 0; i < ECC_PER_BLOCK[v]!; i++) eccs.forEach((e) => all.push(e[i]!))

  // 3. matrix with function patterns
  const size = 17 + 4 * v
  const m: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))
  const fn: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))
  const setFn = (x: number, y: number, dark: boolean) => { if (x >= 0 && y >= 0 && x < size && y < size) { m[y]![x] = dark; fn[y]![x] = true } }
  for (let i = 0; i < size; i++) { setFn(6, i, i % 2 === 0); setFn(i, 6, i % 2 === 0) }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]] as const)
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); setFn(cx + dx, cy + dy, d !== 2 && d !== 4) }
  const al = ALIGN[v]!
  for (let i = 0; i < al.length; i++) for (let j = 0; j < al.length; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) continue
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setFn(al[i]! + dx, al[j]! + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
  }
  const drawFormat = (mask: number) => {
    const d = (0 << 3) | mask // level M = 00
    let rem = d
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537)
    const b = ((d << 10) | rem) ^ 0x5412
    const bit = (i: number) => ((b >>> i) & 1) === 1
    for (let i = 0; i <= 5; i++) setFn(8, i, bit(i))
    setFn(8, 7, bit(6)); setFn(8, 8, bit(7)); setFn(7, 8, bit(8))
    for (let i = 9; i < 15; i++) setFn(14 - i, 8, bit(i))
    for (let i = 0; i < 8; i++) setFn(size - 1 - i, 8, bit(i))
    for (let i = 8; i < 15; i++) setFn(8, size - 15 + i, bit(i))
    setFn(8, size - 8, true)
  }
  drawFormat(0)

  // 4. place data bits in the zigzag order
  let k = 0
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert
      if (!fn[y]![x] && k < all.length * 8) { m[y]![x] = ((all[k >>> 3]! >>> (7 - (k & 7))) & 1) === 1; k++ }
    }
  }

  // 5. try the 8 masks, keep the one with the lowest penalty
  const MASKS = [
    (x: number, y: number) => (x + y) % 2 === 0, (_: number, y: number) => y % 2 === 0, (x: number) => x % 3 === 0, (x: number, y: number) => (x + y) % 3 === 0,
    (x: number, y: number) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x: number, y: number) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x: number, y: number) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x: number, y: number) => ((((x + y) % 2) + ((x * y) % 3)) % 2) === 0,
  ]
  const applyMask = (mask: number) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y]![x] && MASKS[mask]!(x, y)) m[y]![x] = !m[y]![x] }
  let best = 0, bestScore = Infinity
  for (let mask = 0; mask < 8; mask++) {
    applyMask(mask); drawFormat(mask)
    const s = penalty(m)
    if (s < bestScore) { bestScore = s; best = mask }
    applyMask(mask)
  }
  applyMask(best); drawFormat(best)
  return m
}

function penalty(m: boolean[][]): number {
  const n = m.length
  let score = 0
  const line = (get: (i: number) => boolean) => {
    let run = 1
    for (let i = 1; i < n; i++) {
      if (get(i) === get(i - 1)) { run++; if (run === 5) score += 3; else if (run > 5) score++ } else run = 1
    }
    const s = Array.from({ length: n }, (_, i) => (get(i) ? 1 : 0)).join('')
    for (const p of ['10111010000', '00001011101']) { let at = -1; while ((at = s.indexOf(p, at + 1)) !== -1) score += 40 }
  }
  for (let y = 0; y < n; y++) line((i) => m[y]![i]!)
  for (let x = 0; x < n; x++) line((i) => m[i]![x]!)
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) { const c = m[y]![x]; if (c === m[y]![x + 1] && c === m[y + 1]![x] && c === m[y + 1]![x + 1]) score += 3 }
  const dark = m.flat().filter(Boolean).length
  score += Math.floor(Math.abs((dark * 100) / (n * n) - 50) / 5) * 10
  return score
}

// SVG text with a 2-module quiet zone. Safe to inject with dangerouslySetInnerHTML (we build every character of it).
export function qrSvg(text: string): string {
  const m = qrMatrix(text), q = 2, n = m.length + q * 2
  let d = ''
  m.forEach((row, y) => row.forEach((on, x) => { if (on) d += `M${x + q} ${y + q}h1v1h-1z` }))
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`
}
