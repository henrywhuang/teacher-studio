import { NoBlending, ShaderMaterial, Vector2, Vector3, WebGLRenderTarget } from 'three'

// Orthographic depth encodes a world distance. Reconstructing both depth
// fields here lets us blur only the incident shadows and leave facial
// features, cloth grain, strand colour and silhouette at their native detail.
const irradiance = /* glsl */ `
varying vec2 vUv;
uniform highp sampler2D uDepth;
uniform sampler2D uFilm;
uniform highp sampler2D uShadow;
uniform mat4 uLightMatrix;
uniform vec3 uRight, uUp, uView, uTarget;
uniform vec2 uSpan, uPixel;
uniform vec2 uShadowScale;

float occlusion(vec2 uv, float z) {
  float valley = 0.;
  vec2 axis = vec2(.86803, .49652);
  mat2 turn = mat2(-.737369, .67549, -.67549, -.737369);
  for (int i = 0; i < 9; ++i) {
    float f = (float(i) + .45) / 9.;
    float radius = .0012 + .022*f*f;
    // Opposing integer taps remove the slope of a planar surface.
    vec2 off = floor(.5 + axis * radius / uSpan / uPixel) * uPixel;
    vec2 dz = 8. * (z - vec2(texture2D(uDepth, uv+off).r,texture2D(uDepth, uv-off).r));
    float confidence = 1. - smoothstep(.019, .053, max(abs(dz.x),abs(dz.y)));
    valley += confidence * smoothstep(.00023 + radius*.074,.0016 + radius*.88, dz.x+dz.y);
    axis = turn * axis;
  }
  return min(1., valley*.165);
}

float shadow(vec3 p) {
  float edge = max(abs(p.x-.5),abs(p.y-.5));
  if (edge >= .5) return 0.;
  float blocker = 0.;
  vec2 d = vec2(.315, .949);
  mat2 turn = mat2(-.737369, .67549, -.67549, -.737369);
  float stepSize = uShadowScale.x;
  float metres = uShadowScale.y;
  float width = max(1.5*stepSize,.0023/metres);
  for (int j = 0; j < 9; ++j) {
    vec2 offset = d * sqrt((.4+float(j))/9.) * width;
    float gap = (p.z-texture2D(uShadow,p.xy+offset).r)*8.;
    float bias = .00068 + metres * stepSize;
    blocker += smoothstep(bias, bias+.004, gap);
    d = turn*d;
  }
  return (1. - smoothstep(.39, .50, edge)) * (blocker / 9.);
}
void main() {
  float depth = texture2D(uDepth,vUv).r;
  if (depth >= .999995) { gl_FragColor = vec4(0.); return; }
  vec2 plane = uSpan * (vUv-.5);
  vec3 point = uTarget + uRight*plane.x + uUp*plane.y + uView*(.5-depth)*8.;
  vec3 light = (uLightMatrix*vec4(point,1.)).xyz*.5 + .5;
  // One remaining channel carries diffuse energy for the short-range
  // red/green scatter on skin. The final pass rejects strong edges.
  vec4 paint = texture2D(uFilm, vUv);
  float energy = dot(paint.rgb,vec3(.34,.53,.13))/max(.2,paint.a);
  gl_FragColor = vec4(shadow(light),occlusion(vUv, depth),energy,1.);
}`

// Separable softbox footprint. Weight by coverage to avoid dark haloes
// from empty pixels at grazing angles and round the edges of cast shadows.
const filter = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uImage;
uniform vec2 uAxis;
void main() {
  vec4 v = .22702703 * texture2D(uImage,vUv);
  vec2 offset = 1.38461538*uAxis;
  v += .31621622*(texture2D(uImage,vUv-offset)+texture2D(uImage,vUv+offset));
  offset = 3.23076923*uAxis;
  v += .07027027*(texture2D(uImage,vUv-offset)+texture2D(uImage,vUv+offset));
  gl_FragColor = v;
}`

function layer(vertexShader, fragmentShader, uniforms) {
  return new ShaderMaterial({
    name: 'Diffusion',
    vertexShader,
    fragmentShader,
    uniforms,
    depthWrite: false,
    depthTest: false,
    blending: NoBlending,
    toneMapped: false,
  })
}

export class Illumination {
  result = new WebGLRenderTarget(1, 1, { depthBuffer: false })
  buffer = new WebGLRenderTarget(1, 1, { depthBuffer: false })
  axis = new Vector2()
  pixel = new Vector2()
  target = new Vector3()

  constructor(vertexShader, light, span, frame) {
    this.estimate = layer(vertexShader, irradiance, {
      ...light,
      uDepth: { value: frame.depthTexture },
      uFilm: { value: frame.texture },
      uTarget: { value: this.target },
      uSpan: { value: span },
      uPixel: { value: this.pixel },
    })
    this.blur = layer(vertexShader, filter, { uImage: { value: null }, uAxis: { value: this.axis } })
  }

  resize(width, height) {
    this.pixel.set(1 / width, 1 / height)
    const w = Math.ceil(width * 0.38),
      h = Math.ceil(height * 0.38)
    this.result.setSize(w, h)
    this.buffer.setSize(w, h)
  }

  draw(renderer, scene, camera, quad, shot) {
    this.target.copy(shot.target)
    const original = quad.material
    try {
      quad.material = this.estimate
      renderer.setRenderTarget(this.result)
      renderer.render(scene, camera)
      quad.material = this.blur
      const radius = Math.min(2.7, Math.max(0.96, (0.00245 * this.result.height) / shot.height))
      for (const horizontal of [true, false]) {
        this.axis.set(
          horizontal ? radius / this.result.width : 0,
          horizontal ? 0 : radius / this.result.height,
        )
        this.blur.uniforms.uImage.value = (horizontal ? this.result : this.buffer).texture
        this.blur.uniformsNeedUpdate = true
        renderer.setRenderTarget(horizontal ? this.buffer : this.result)
        renderer.render(scene, camera)
      }
    } finally {
      quad.material = original
    }
  }

  dispose() {
    this.result.dispose()
    this.buffer.dispose()
    this.estimate.dispose()
    this.blur.dispose()
  }
}
