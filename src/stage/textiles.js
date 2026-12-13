import {
  BufferAttribute,
  Data3DTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RedFormat,
  RepeatWrapping,
} from 'three'

// A small mipmapped noise volume keeps yarn gradients continuous around
// the sides of a sleeve. Coordinates are fixed to the cut pattern.
export function yarn() {
  const n = 64,
    values = new Uint8Array(n * n * n)
  let state = 0x8fac691e
  for (let j = 0; j < values.length; ++j) {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    values[j] = state & 255
  }
  const field = new Data3DTexture(values, n, n, n)
  field.format = RedFormat
  field.magFilter = LinearFilter
  field.minFilter = LinearMipmapLinearFilter
  field.wrapS = field.wrapT = field.wrapR = RepeatWrapping
  field.generateMipmaps = true
  field.needsUpdate = true
  return field
}

const cuts = { p48: 1, p49: 2, p51: 2, p53: 3, p54: 3, p55: 4, p93: 5, p94: 5, p79: 6, p95: 6 }

// The jacket uses material-space axes X, Z, Y. The collar follows the
// arclength of the roll. Both the roll and the knit already carry their
// pattern coordinates in UV space. One unit is 0.82 millimetres.
export function pattern({ id, mesh }) {
  const kind = cuts[id] || 0
  if ((kind > 0 && kind < 4) || kind === 6) {
    const p = mesh.geometry.attributes.position.array
    const cloth = new Float32Array(p.length)
    for (let i = 0; i < p.length; i += 3) {
      cloth[i] = p[i] / 0.00082
      cloth[i + 1] = p[i + 2] / 0.00082
      cloth[i + 2] = p[i + 1] / 0.00082
    }
    mesh.geometry.setAttribute('cloth', new BufferAttribute(cloth, 3))
  }
  // The coat shell, sleeves and back roll have paired outer and inner
  // faces. Only the inside of the actual facing has deep occlusion.
  if (kind === 1 || kind === 2 || kind === 4) {
    const geometry = mesh.geometry
    const p = geometry.attributes.position.array,
      half = p.length / 2
    if (half % 3 === 0 && Math.hypot(p[0] - p[half], p[1] - p[half + 1], p[2] - p[half + 2]) < 0.008) {
      const cut = geometry.attributes.cut.clone()
      for (let i = half + 1; i < p.length; i += 3) cut.array[i] = 1
      geometry.setAttribute('cut', cut)
    }
  }
  return kind
}

export const textiles = /* glsl */ `
uniform int uPattern;
uniform highp sampler3D uYarn;
uniform float uFootprint;

float threadNoise(vec3 p) {
  return texture(uYarn,(p+.5)/64.).r - .5;
}

// Integral of the triangular seam profile over a pixel. Sampling only at
// mesh vertices would turn this narrow line into disconnected dark marks.
float integral(float x) {
  float t = clamp(x,-1.,1.);
  return .5 + t*(1. - .5*abs(t));
}
float line(float d) {
  float w = max(.002,.5*fwidth(d));
  return (integral(d+w)-integral(d-w))/(2.*w);
}

float relief(float height) {
  vec3 slope = dFdx(height)*uRight + dFdy(height)*uUp;
  float gain = -.88*dot(slope,uKey)/max(1.e-6,uFootprint);
  return clamp(gain,-.14,.14);
}

vec3 knit(vec3 dye,vec3 n) {
  float navy = 1.-smoothstep(.28,.64,dye.r);
  vec3 q = vec3(vTexture.xy,.1);
  float slub = threadNoise(.56*q);
  float offset = mix(.52,1.3,navy) * threadNoise(.9*q);
  float rib = wave(1.35*q.x+offset);
  float loop = wave(2.2*q.y+offset);
  float twist = (.11+.08*navy)*rib + (.042+.068*navy)*loop + .435*slub;
  float amount = twist*(.121+.055*navy) + .36*relief(.00016*(.3+.08*navy)*twist);
  if (vCut.z > .5) {
    float seam = line(.78*vCut.y);
    float trim = clamp(vCut.x,.55,1.1);
    amount += (clamp(trim,.84,1.06)-1.) * .39 - (.104+.099*navy)*seam;
  }
  float key = dot(n,vec3(-.12,-.085,.96));
  amount += mix(.058,.13,navy)*key;
  return dye * (1.+amount);
}

// Keep trouser grain in the cloth's own three-dimensional pattern. The
// two panels can stretch apart without a radial pinch in a wide stance.
vec3 suiting(vec3 dye) {
  vec3 p = vThread;
  float fine = threadNoise(.77*p);
  float along = threadNoise(p*vec3(.68,.075,.54));
  float crosswise = threadNoise(p*vec3(.062,.74,.18));
  float twill = wave(dot(p,vec3(3.43,-4.53,.72)) + 2.32*fine);
  float grain = .52*fine + .42*along + .34*crosswise + .14*twill;
  float slub = threadNoise(.08*p);
  return dye * (1. + .21*grain + .06*slub + .32*relief(.000056*grain));
}

vec3 jacket(vec3 dye,vec3 n) {
  vec3 p = uPattern == 4 ? vec3(vTexture.xy,0.) : vThread;
  vec3 bias = vec3(.831*p.x+.556*p.y,.831*p.y-.556*p.x,p.z);
  float twillBias = threadNoise(bias*vec3(.24,1.13,.47));
  float warp = threadNoise(p*vec3(.61,.0165,.171));
  float weft = threadNoise(p*vec3(.0167,.62,.0794));
  float fibres = threadNoise(p*1.02);
  float slub = threadNoise(p*vec3(.085,.085,.054));
  float twill = wave(dot(p,vec3(3.9,-5.72,.45)) + 5.25*fibres);
  float grain = .46*(warp+weft) + .84*fibres + .79*twillBias + .29*slub + .086*twill;
  float selvage = 0.;
  if (uPattern == 3 && vCut.z > .5) {
    float d = vCut.x;
    selvage = -.44*(1.-smoothstep(0.,1.52,d)) + .12*pin(d,1.52,.9) - .096*pin(d,5.28,.86);
  }
  if (uPattern == 4) {
    float d = vTexture.y;
    selvage = -.29*pin(d,0.,1.3) + .055*pin(d,2.,1.6);
  }
  float bump = relief(.0000576*grain + .00034*selvage);
  float amount = .21*grain + .51*selvage + .41*bump;
  if (uPattern == 1) amount += .032 + .032*n.y + .014*n.z - .17*n.x*n.y;
  if (uPattern == 3 || uPattern == 4) amount += .06*n.z - .099*n.x*n.y;
  float facing = 1. - (uPattern == 1 ? .884 : .68)*vCut.y;
  return dye * clamp(1.+amount,.52,1.39) * facing;
}
`
