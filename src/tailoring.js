// Three ease courses turn the shell into each sleeve opening. The last
// course remains inside the sleeve head. As the shoulder rises, distribute
// the extra reach along the warp instead of stretching a single band.
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
export function armholes(shell) {
  if (shell.id !== 'p48') return null
  const half = shell.mesh.geometry.attributes.position.count / 2
  if (half !== 8083) return null
  const rails = []
  for (const offset of [0, half])
    for (const anchor of [22, 95]) {
      const at = (row, col) => 3 * (offset + (row + 12) * 137 + anchor + col)
      const rim = [],
        inside = []
      for (let i = 0; i < 19; i++) rim.push(at(0, i))
      for (let i = 0; i < 11; i++) rim.push(at(i, 19))
      for (let i = 19; i > 0; i--) rim.push(at(11, i))
      for (let i = 11; i > 0; i--) rim.push(at(i, 0))
      for (let i = 1; i <= 10; i++) for (let j = 1; j <= 18; j++) inside.push(at(i, j))
      for (let i = 0; i < 60; i++) rails.push([rim[i], inside[i], inside[i + 60], inside[i + 120]])
    }
  const T = shell.mesh.geometry.index.array
  const first = shell.mesh.geometry.attributes.position.array.slice()
  const adj = Array.from({ length: half }, () => new Set())
  const hem = new Set(rails.map((pair) => (pair[3] / 3) % half))
  for (let i = 0; i < T.length; i += 3)
    for (let a = 0; a < 3; a++) {
      const from = T[i + a],
        to = T[i + ((a + 1) % 3)]
      if (from < half && to < half) {
        adj[from].add(to)
        adj[to].add(from)
      }
    }
  const targets = []
  for (let i = 0; i < half; i++) {
    if (hem.has(i)) continue
    const x = first[3 * i],
      z = first[3 * i + 2]
    const w =
      smooth((Math.abs(x) - 0.079) / 0.055) * smooth((z - 1.075) / 0.103) * smooth((1.378 - z) / 0.039)
    if (w > 0.001) targets.push({ j: i * 3, w, side: x > 0 ? 1 : 0, nb: [...adj[i]].map((v) => v * 3) })
  }
  const work = new Float32Array(half * 3)
  return (p) => {
    const amount = [0, 0]
    const inner = half * 3

    for (const [a, b, c, d] of rails) {
      const x = p[d] - p[a],
        y = p[d + 1] - p[a + 1],
        z = p[d + 2] - p[a + 2]
      const t = smooth((Math.sqrt(x * x + y * y + z * z) - 0.056) / 0.107)
      if (t === 0) continue
      const side = first[a] > 0 ? 1 : 0
      amount[side] = Math.max(amount[side], t)
      for (let k = 0; k < 3; k++) {
        const edge = p[a + k],
          span = p[d + k] - edge
        p[b + k] += t * (edge + 0.327 * span - p[b + k])
        p[c + k] += t * (edge + 0.667 * span - p[c + k])
      }
    }
    if (Math.max(...amount) < 0.0001) return
    for (let iter = 0; iter < 14; iter++) {
      for (const { j, w, side, nb } of targets) {
        let x = 0,
          y = 0,
          z = 0
        for (const k of nb) {
          x += p[k]
          y += p[k + 1]
          z += p[k + 2]
        }
        const t = amount[side] * w * 0.62,
          r = t / nb.length
        work[j] = r * x - p[j] * t
        work[j + 1] = r * y - p[j + 1] * t
        work[j + 2] = r * z - p[j + 2] * t
      }
      for (const { j } of targets) {
        for (let k = j; k < j + 3; k++) {
          p[k] += work[k]
          p[k + inner] += work[k]
        }
      }
    }
  }
}
