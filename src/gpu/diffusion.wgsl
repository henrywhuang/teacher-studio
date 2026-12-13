@group(1) @binding(0) var taps: sampler;
@group(1) @binding(1) var source: texture_2d<f32>;

fn soften(uv: vec2f,axis: vec2f) -> vec4f {
  let r = scene.optics.w*axis/scene.size.zw;
  let d = 1.38461538*r;
  let e = 3.23076923*r;
  var value = .22702703*textureSampleLevel(source,taps,uv,0.);
  value += .31621622*(textureSampleLevel(source,taps,uv-d,0.)+textureSampleLevel(source,taps,uv+d,0.));
  value += .07027027*(textureSampleLevel(source,taps,uv-e,0.)+textureSampleLevel(source,taps,uv+e,0.));
  return value;
}

@fragment fn horizontal(q: Quad) -> @location(0) vec4f {
  return soften(q.uv, vec2f(1.,0.));
}
@fragment fn vertical(q: Quad) -> @location(0) vec4f {
  return soften(q.uv, vec2f(0.,1.));
}
@fragment fn mip(q: Quad) -> @location(0) vec4f {
  return textureSampleLevel(source,taps,q.uv,0.);
}
