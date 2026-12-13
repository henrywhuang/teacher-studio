// Bind coordinates, in metres, from the same character's joint lengths.
// Right and left differ slightly. World-space axes follow the evaluated rig.
const pivots = [
  [
    [-0.0861, 0, 0.8938],
    [-0.08118, -0.00738, 0.48872],
    [-0.0738, 0, 0.10004],
  ],
  [
    [0.08528, 0, 0.8938],
    [0.07544, -0.00738, 0.48872],
    [0.0533, 0, 0.10004],
  ],
]

export function ease(x) {
  if (x <= 0) return 0
  if (x >= 1) return 1
  return x * x * (3 - 2 * x)
}

function transform(m, b, p, q) {
  for (let j = 0; j < 3; j++, b += 4) q[j] = m[b] * p[0] + m[b + 1] * p[1] + m[b + 2] * p[2] + m[b + 3]
}

function unit(v) {
  const inv = 1 / Math.max(1e-7, Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]))
  for (let k = 0; k < 3; k++) v[k] *= inv
}

// U bisects the two long bones. V points toward the patella. At extension
// V is ill-defined, so the bending term fades out before that singularity.
function makeLeg(bones, index, pelvis) {
  const side = index ? '.L' : '.R'
  const hip = bones.indexOf('Thigh' + side) * 12
  const shin = bones.indexOf('Calf' + side) * 12
  const [h, k, a] = pivots[index]
  const H = new Float64Array(3),
    K = new Float64Array(3),
    A = new Float64Array(3)
  const U = new Float64Array(3),
    V = new Float64Array(3)
  const hipOrigin = new Float64Array(3),
    along = new Float64Array(3),
    across = new Float64Array(3)
  const out = {
    K,
    U,
    V,
    hipOrigin,
    along,
    across,
    calf: shin,
    foot: bones.indexOf('Foot' + side) * 12,
    sin: 0,
    cos: 1,
    load: 0,
    spread: 0,
    flex: 0,
    depthSlope: 0,
    fallSlope: 0,
    forward: 0,
    update(m) {
      transform(m, hip, h, H)
      hipOrigin.set(H)
      transform(m, hip, k, K)
      transform(m, shin, a, A)
      for (let j = 0; j < 3; j++) {
        H[j] = K[j] - H[j]
        A[j] -= K[j]
      }
      unit(H)
      unit(A)
      let dot = 0,
        abduction = 0,
        descent = 0,
        depth = 0
      for (let j = 0; j < 3; j++) {
        dot += H[j] * A[j]
        along[j] = H[j] - m[pelvis + j * 4 + 2]
        across[j] = H[j] + m[pelvis + j * 4 + 2]
        U[j] = H[j] + A[j]
        V[j] = H[j] - A[j]
        abduction += H[j] * m[pelvis + j * 4]
        descent -= H[j] * m[pelvis + j * 4 + 2]
        depth += H[j] * m[pelvis + j * 4 + 1]
      }
      unit(U)
      unit(V)
      unit(along)
      unit(across)
      // Half-angle factors keep the turn symmetric across the knee.
      // The cosine floor bounds compression near deep flexion.
      this.sin = Math.sqrt(Math.max(0, 0.5 - 0.5 * dot))
      this.cos = Math.sqrt(Math.max(0.22, 0.5 + 0.5 * dot))
      this.flex = ease((this.sin - 0.16) / 0.51)
      this.spread = (index ? 1 : -1) * abduction
      this.depthSlope = depth / Math.max(0.25, this.spread)
      this.fallSlope = descent / Math.max(0.25, this.spread)
      this.forward = ease((-depth - 0.43) / 0.48) * ease((0.8 - descent) / 0.47)
      this.load = ease((this.spread - 0.25) / 0.67) * ease((0.94 - descent) / 0.68)
    },
  }
  return out
}

export function bodyFrame(meta) {
  const pelvis = meta.bones.indexOf('Pelvis') * 12
  const right = makeLeg(meta.bones, 0, pelvis),
    left = makeLeg(meta.bones, 1, pelvis)
  return {
    pelvis,
    right,
    left,
    update(m) {
      right.update(m)
      left.update(m)
    },
  }
}
