import { teachingShadows } from './teaching.js'
import { Illumination } from './illumination.js'
import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  DepthTexture,
  Mesh,
  NoBlending,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderTarget,
} from 'three'

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * .5 + .5;
  gl_Position = vec4(position.xy, 0., 1.);
}`

// Resolve the multisampled colour and depth without baking the UI's
// backdrop into the film. This pass returns premultiplied sRGB.
const fragmentShader = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uFilm;
uniform sampler2D uLight;
uniform highp sampler2D uDepth;
uniform vec2 uSpan;
uniform float uPitch;
uniform vec3 uCentre[7];
uniform vec3 uConic[7];

// The soft light is filtered in a reduced buffer. Recover only the short
// contact under a rolled edge from full-resolution, opposing depth samples.
// A linear slope cancels, so a smooth sleeve cannot acquire a false seam.
float ridge(vec2 off,float depth) {
  vec2 gap = 8.*(depth - vec2(texture2D(uDepth,vUv+off).r,texture2D(uDepth,vUv-off).r));
  float confidence = 1. - smoothstep(.021,.046,max(abs(gap.x),abs(gap.y)));
  return confidence * smoothstep(.0011,.0041,gap.x+gap.y);
}
float underfold() {
  vec2 resolution = vec2(textureSize(uDepth,0));
  vec2 s = max(vec2(1.),floor(.5 + .0022*resolution/uSpan))/resolution;
  float depth = texture2D(uDepth,vUv).r;
  float vertical = ridge(vec2(0.,s.y),depth);
  float horizontal = ridge(vec2(s.x,0.),depth);
  float across = max(ridge(s,depth),ridge(vec2(s.x,-s.y),depth));
  return max(max(vertical,horizontal),across);
}

float contact(vec2 uv) {
  if (uPitch < -.12) return 0.;
  float weight = 0.;
  for (int j = 0; j < 7; ++j) {
    vec2 d = uv-uCentre[j].xy;
    vec3 metric = uConic[j];
    float dist = metric.x * d.x*d.x + metric.y * d.x*d.y + metric.z * d.y*d.y;
    if (dist < 8.) weight += uCentre[j].z * exp(-max(0.,dist));
  }
  return min(.71,weight) * smoothstep(-.12, .006, uPitch);
}

void main() {
  vec4 sampleColor = texture2D(uFilm, vUv);
  vec3 actor = sampleColor.rgb;
  if (sampleColor.a > .1) {
    vec4 shade = texture2D(uLight,vUv);
    vec2 factors = shade.rg/max(.13,shade.a);
    float skin = smoothstep(.46,.78,actor.r) * smoothstep(.035,.17,actor.r-actor.b);
    float local = dot(actor,vec3(.34,.53,.13));
    float change = shade.b/max(.1,shade.a) - local;
    float safe = skin * (1. - smoothstep(.075,.23,abs(change))) * smoothstep(.65,.98,sampleColor.a);
    actor += vec3(.24,.136,.071)*safe*change;
    vec3 castShadow = mix(vec3(.207),vec3(.06,.113,.142),skin);
    vec3 ao = mix(vec3(.253),vec3(.126,.17,.194),skin);
    float enamel = smoothstep(.88,.985,actor.r)*(1.-smoothstep(.11,.19,actor.r-actor.b));
    // A tailored fold shadows the underlying worsted more strongly than
    // it shadows wool that faces the open room. Both factors come from
    // the current light and camera depths, including during a costume edit.
    float darkTwill = smoothstep(.119,.206,actor.b-actor.r)*(1.-smoothstep(.57,.75,actor.b));
    float fold = 0.;
    if (darkTwill > .01 && factors.y > .021) {
      float broad = smoothstep(.092,.63,factors.y);
      float crisp = underfold() * smoothstep(.021,.157,factors.y);
      float suit = smoothstep(.154,.235,actor.b-actor.r);
      fold = darkTwill * (.284*broad + .274*crisp)*(1.-.54*suit);
    }
    vec3 loss = (factors.x*castShadow + factors.y*ao)*(1.-.56*enamel);
    actor *= 1. - min(vec3(.89),loss + fold);
  }
  float floorAlpha = (1. - sampleColor.a) * contact(vUv);
  gl_FragColor = vec4(actor + vec3(.144,.109,.093)*floorAlpha,sampleColor.a+floorAlpha);
}`

const vecArray = () => Array.from({ length: 7 }, () => new Vector3())

function minimumHeight(surfaces, side, ankle) {
  let low = Infinity
  for (const { area, side: limb, mesh } of surfaces) {
    if (limb !== side || !mesh.visible || (area !== 'sole' && area !== 'shoe')) continue
    const box = mesh.geometry.boundingBox
    if (box) low = Math.min(low, box.min.z)
  }
  return Number.isFinite(low) ? low : ankle.z - 0.1
}

export class Composite {
  camera = new Camera()
  scene = new Scene()
  quad = new BufferGeometry()
  centres = vecArray()
  conics = vecArray()
  span = new Vector2()

  constructor(samples, light) {
    this.frame = new WebGLRenderTarget(1, 1, {
      samples,
      depthTexture: new DepthTexture(1, 1),
      generateMipmaps: false,
    })
    this.frame.texture.name = 'Film'
    this.frame.depthTexture.name = 'Camera depth'
    this.illumination = new Illumination(vertexShader, light, this.span, this.frame)
    this.material = new ShaderMaterial({
      name: 'Contact',
      vertexShader,
      fragmentShader,
      uniforms: {
        uFilm: { value: this.frame.texture },
        uLight: { value: this.illumination.result.texture },
        uDepth: { value: this.frame.depthTexture },
        uSpan: { value: this.span },
        uPitch: { value: 0 },
        uCentre: { value: this.centres },
        uConic: { value: this.conics },
      },
      blending: NoBlending,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    })
    this.quad.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
    )
    const surface = new Mesh(this.quad, this.material)
    surface.frustumCulled = false
    this.final = surface
    this.scene.add(surface)
  }

  resize(width, height) {
    this.frame.setSize(width, height)
    this.illumination.resize(width, height)
  }

  // Project an elliptical footprint onto the screen. Its covariance
  // includes a thin vertical penumbra to keep the contact line visible
  // in a completely level shot without moving the shoe or the floor.
  project(i, shot, x, y, a, b, length, breadth, blur, density) {
    const { right, up, target, width, height } = shot
    const cx = 0.5 + ((x - target.x) * right.x + (y - target.y) * right.y) / width
    const cy = 0.5 + ((x - target.x) * up.x + (y - target.y) * up.y - target.z * up.z) / height
    this.centres[i].set(cx, cy, density)
    const u = (a * right.x + b * right.y) * length
    const v = (a * up.x + b * up.y) * length
    const r = (a * right.y - b * right.x) * breadth
    const s = (a * up.y - b * up.x) * breadth
    const g = blur * blur + 0.57 * (height / this.frame.height) ** 2
    const xx = (u * u + r * r + g) / (width * width)
    const yy = (v * v + s * s + g) / (height * height)
    const xy = (u * v + r * s) / (width * height)
    const z = Math.max(1e-16, xx * yy - xy * xy)
    this.conics[i].set((0.5 * yy) / z, -xy / z, (0.5 * xx) / z)
  }

  projectFeet(shot, { points }, surfaces) {
    let sum = 0,
      x = 0,
      y = 0,
      i = 0
    for (const side of ['L', 'R']) {
      const ankle = points['foot.' + side]
      const toe = points['toe.' + side]
      let a = toe.x - ankle.x,
        b = toe.y - ankle.y
      const scale = Math.max(0.001, Math.hypot(a, b))
      a /= scale
      b /= scale
      const z = Math.max(0, minimumHeight(surfaces, side, ankle))
      const support = Math.exp(-Math.min(z, 0.8) * 65)
      const foot = (offset, length, breadth, blur, alpha) => {
        this.project(
          i++,
          shot,
          ankle.x + a * offset,
          ankle.y + b * offset,
          a,
          b,
          length,
          breadth,
          blur,
          alpha * support,
        )
      }
      foot(-0.018, 0.035, 0.025, 0.0035, 0.54)
      foot(0.121, 0.051, 0.035, 0.0033, 0.56)
      foot(0.064, 0.122, 0.066, 0.015, 0.192)
      x += support * (ankle.x + 0.058 * a)
      y += support * (ankle.y + 0.058 * b)
      sum += support
    }
    const centre = 1 / Math.max(0.0001, sum)
    const left = points['foot.L'],
      right = points['foot.R']
    const width = Math.min(0.58, 0.29 + Math.hypot(left.x - right.x, left.y - right.y) * 0.16)
    this.project(6, shot, x * centre, y * centre, 1, 0, width, 0.195, 0.044, Math.min(0.142, sum * 0.141))
  }

  resolve(renderer, shot, tick, surfaces) {
    this.span.set(shot.width, shot.height)
    this.material.uniforms.uPitch.value = shot.towards.z
    if (tick.track) teachingShadows(tick.points, surfaces, (i, ...args) => this.project(i, shot, ...args))
    else this.projectFeet(shot, tick, surfaces)
    this.illumination.draw(renderer, this.scene, this.camera, this.final, shot)
    renderer.setRenderTarget(null)
    renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.frame.dispose()
    this.illumination.dispose()
    this.quad.dispose()
    this.material.dispose()
  }
}
