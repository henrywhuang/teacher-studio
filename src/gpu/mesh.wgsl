struct Paint {
  kind: u32,
  pattern: u32,
  fine: u32,
  weave: f32,
}

@group(0) @binding(1) var skinFilter: sampler;
@group(0) @binding(2) var atlas: texture_2d<f32>;
@group(0) @binding(3) var yarnFilter: sampler;
@group(0) @binding(4) var yarn: texture_3d<f32>;
@group(1) @binding(0) var<uniform> paint: Paint;

struct Vertex {
  // This first stream comes directly from the skinning compute pass.
  @location(0) point: vec3f,
  @location(1) normal: vec3f,
  @location(2) radial: vec4f,
  // These attributes stay in their authored, undeformed coordinate charts.
  @location(3) colour: vec4f,
  @location(4) lid: vec4f,
  @location(5) thread: vec3f,
  @location(6) cut: vec3f,
  @location(7) stitch: vec3f,
  @location(8) chart: vec3f,
}
struct Surface {
  @builtin(position) screen: vec4f,
  @location(0) point: vec3f,
  @location(1) normal: vec3f,
  @location(2) colour: vec3f,
  @location(3) closure: vec3f,
  @location(4) thread: vec3f,
  @location(5) cut: vec3f,
  @location(6) stitch: vec3f,
  @location(7) chart: vec3f,
  @location(8) coverage: f32,
}

// Projected solid angle of the moving knuckles and finger pads. Evaluate
// at each hand vertex, once for the two hands, independently of the camera.
fn palmShade(p: vec3f, n: vec3f) -> f32 {
  var sum = 0.;
  for (var j=0u; j<40u; j+=2u) {
    let a = scene.palms[paint.pattern+j];
    let b = scene.palms[paint.pattern+j+1u];
    let axis = b.xyz-a.xyz;
    let d = a.xyz-p+axis*sat(dot(p-a.xyz,axis)*b.w);
    let q = 1./max(dot(d,d),1.e-10);
    let fraction = sat(a.w*q);
    sum += max(0.,dot(n,d))*sqrt(q*fraction)*fraction;
  }
  return sum/(.66+sum);
}

@vertex fn character(v: Vertex) -> Surface {
  var p = v.point;
  var coverage = 1.;
  if paint.fine != 0u {
    // Integrate narrow swept tubes over the pixel, conserving coverage
    // and the true camera depth of every strand.
    let width = max(1e-9, v.radial.w);
    let kernel = max(width, scene.optics.z);
    coverage = v.radial.w / kernel;
    let offset = v.radial.xyz * (kernel/width - 1.);
    p += offset - scene.view.xyz * dot(scene.view.xyz,offset);
  }
  let clip = scene.camera * vec4f(p,1.);
  var cut = v.cut;
  if paint.kind == 3u { cut.x = palmShade(v.point,v.normal); }
  return Surface(clip, v.point, v.normal, v.colour.xyz, v.lid.xyz - v.colour.xyz,
      v.thread, cut, v.stitch, v.chart, coverage);
}

fn bell(x: f32, centre: f32, width: f32) -> f32 {
  let t = (x-centre) / width;
  return exp(-t*t);
}

fn wave(phase: f32) -> f32 {
  return sin(phase) * (1. - smoothstep(.77,3.6,fwidth(phase)));
}

fn fibreNoise(p: vec3f) -> f32 {
  return textureSample(yarn,yarnFilter,(p+vec3f(.5))/64.).r - .5;
}
