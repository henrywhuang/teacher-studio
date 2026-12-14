struct Frame {
  camera: mat4x4f,
  light: mat4x4f,
  right: vec4f,
  up: vec4f,
  view: vec4f,
  focus: vec4f,
  key: vec4f,
  fill: vec4f,
  rim: vec4f,      // w: lip centre, forward from head anchor
  head: vec4f,
  left: vec4f,     // w: lip height relative to head anchor
  crown: vec4f,    // w: half the lip opening
  action: vec4f,   // blink L / R, funnel, groom
  film: vec4f,     // horizontal and vertical spans in metres, film resolution
  size: vec4f,     // canvas and illumination resolutions
  optics: vec4f,   // light span, shadow texel, filter footprint, diffusion
  centre: array<vec4f, 7>,
  conic: array<vec4f, 7>,
  palms: array<vec4f, 80>,  // 20 segments per hand, two endpoints per segment
}
@group(0) @binding(0) var<uniform> scene: Frame;

fn unit(v: vec3f) -> vec3f {
  return v * inverseSqrt(max(1e-24, dot(v,v)));
}
fn sat(v: f32) -> f32 {
  return clamp(v, 0., 1.);
}

@vertex fn shadowVertex(@location(0) point: vec3f) -> @builtin(position) vec4f {
  return scene.light * vec4f(point, 1.);
}

struct Quad {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f,
}
@vertex fn screen(@builtin(vertex_index) index: u32) -> Quad {
  let uv = vec2f(f32((index<<1u)&2u), f32(index&2u));
  return Quad(vec4f(uv * vec2f(2.,-2.) + vec2f(-1.,1.),0.,1.), uv);
}
