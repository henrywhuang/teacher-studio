// The actor writes row-major 3x4 bind-to-current transforms in metres.
// Preserve the native +Z up, -Y forward coordinates through both passes.
struct Stage {
  wave: vec4f,        // heading cosine, sine, strength, temporal phase
  harmonic: vec4f,    // second and third phases, two alignment lanes
  shape: vec4f,       // fan difference, free tail, free fringe, first thorax row
  limits: vec4f,      // face-framing travel (R/L) and collar lift (R/L), metres
  joints: array<vec4f, 768>,
}
@group(0) @binding(0) var<uniform> stage: Stage;
@group(0) @binding(1) var<storage, read> tasks: array<vec2u>;
@group(0) @binding(2) var<storage, read> topology: array<vec2u>;
@group(0) @binding(3) var<storage, read> pairs: array<u32>;
@group(0) @binding(4) var<storage, read> working: array<f32>;
// 40-byte interleaved vertex: world position, normal, fibre offset & radius.
// Keep scalar addressing. WGSL arrays of vec3f would have a 16-byte stride.
@group(0) @binding(5) var<storage, read_write> vertices: array<f32>;

const localMask = 65535u;
const baseMask = 1048575u;
const worldBit = 4194304u;
const localNormalBit = 8388608u;
override lanes: u32 = 128u;

fn position(i: u32) -> vec3f {
  let k = i * 10u;
  return vec3f(vertices[k], vertices[k+1u], vertices[k+2u]);
}

fn normalPoint(i: u32, inLocal: bool) -> vec3f {
  if (!inLocal) { return position(i); }
  let k = i * 3u;
  return vec3f(working[k], working[k+1u], working[k+2u]);
}

fn posed(i: u32, flags: u32) -> vec3f {
  let j = i * 3u;
  let p = vec3f(working[j], working[j+1u], working[j+2u]);
  // CPU seam constraints are solved in world space on a small, explicit
  // subset of garments. Applying the armature twice would tear these.
  if ((flags & worldBit) != 0u) { return p; }
  let b = 3u * ((topology[i].y >> 8u) & 255u);
  let r = stage.joints[b];
  let point = vec4f(p, 1.);
  var q = vec3f(dot(r, point), dot(stage.joints[b+1u], point),
                dot(stage.joints[b+2u], point));
  let groom = (flags >> 20u) & 3u;
  if (groom == 0u) { return q; }
  let tail = groom == 1u;
  let t = saturate(select((1.553 - p.z) * 7.45, (1.515 - p.z) * 2.53, tail));
  if (t <= .001) { return q; }
  let bend = t * t;
  let local = 1.7 * p.x - 1.26 * t;
  let wave = (.54 + .65 * sin(stage.wave.w + local)
              + .22 * sin(stage.harmonic.x + 1.73*local)
              + .079 * cos(stage.harmonic.y + 3.1*local))
              * stage.wave.z * select(.018,.089,tail) * bend;
  let lift = select(stage.shape.z, stage.shape.y, tail) * bend;
  if (tail) {
    // The soft stop acts only into the torso. Along the coat and away
    // from it, preserve the original phase and displacement.
    let j = u32(stage.shape.w);
    let back = vec3f(stage.joints[j].y, stage.joints[j+1u].y, stage.joints[j+2u].y);
    let across = vec3f(r.x,stage.joints[b+1u].x,stage.joints[b+2u].x);
    let delta = vec3f(wave*stage.wave.xy, wave*wave*1.25+lift*.026) +
                across*(p.x*stage.shape.x*t) + back*(lift*.047);
    let inward = max(0., -dot(back,delta));
    let origin = vec3f(stage.joints[j].w,stage.joints[j+1u].w,stage.joints[j+2u].w);
    let rear = dot(q-origin,back);
    let travel = max(0.,rear-.116);
    let ratio = inward / (.0003 + .0018*bend + travel);
    let nearCoat = saturate((.130-rear)/.036);
    let sweep = dot(delta,delta);
    let glide = .008 * nearCoat*nearCoat * sweep / (sweep+.000625);
    q += delta + back*(glide + inward - inward*inverseSqrt(1. + ratio*ratio));
  } else {
    let travel = select(stage.limits.yw, stage.limits.xz, p.x < 0.) * bend;
    let delta = vec3f(wave * stage.wave.x + r.x * sign(p.x)*lift*.009,
                      wave * stage.wave.y - lift*.018, wave * wave * 3.1 + lift*.006);
    let d2 = dot(delta,delta);
    let free = .5 * travel.x;
    var amount = 1.;
    if (d2 > free*free) {
      let d = sqrt(d2);
      let over = d - free;
      amount = free * (1. + over * inverseSqrt(over*over + free*free)) / d;
    }
    q += delta * amount;
    q.z += travel.y;
  }
  return q;
}

@compute @workgroup_size(lanes)
fn skin(@builtin(workgroup_id) block: vec3u, @builtin(local_invocation_index) lane: u32) {
  let job = tasks[block.x];
  let local = (job.y & localMask) + lane;
  if (local >= (job.y >> 16u)) { return; }
  let i = (job.x & baseMask) + local;
  let v = posed(i, job.x);
  let k = i * 10u;
  vertices[k] = v.x;
  vertices[k+1u] = v.y;
  vertices[k+2u] = v.z;
}

// This dispatch runs after all position writes. Only positions are read,
// and every lane owns a disjoint normal and fibre slot in the same buffer.
@compute @workgroup_size(lanes)
fn normals(@builtin(workgroup_id) block: vec3u, @builtin(local_invocation_index) lane: u32) {
  let job = tasks[block.x];
  let local = (job.y & localMask) + lane;
  if (local >= (job.y >> 16u)) { return; }
  let base = job.x & baseMask;
  let i = base + local;
  let p = position(i);
  let original = topology[i];
  var info = original;
  var normalIndex = i;
  let inLocal = (job.x & localNormalBit) != 0u;
  var centre = normalPoint(i, inLocal);
  if ((original.x & 2147483648u) != 0u) {
    normalIndex = base + (original.x & localMask);
    info = topology[normalIndex];
    centre = normalPoint(normalIndex, inLocal);
  }
  let end = info.x + (info.y & 255u);
  let ring = original.y >> 16u;
  let supportRing = info.y >> 16u;
  let tapered = supportRing != localMask && ((job.x >> 20u) & 3u) == 2u;
  var sum = vec3f(0.);
  for (var k = info.x; k < end; k++) {
    let pair = pairs[k];
    let b = normalPoint(base + (pair & localMask), inLocal);
    let c = normalPoint(base + (pair >> 16u), inLocal);
    let face = cross(b - centre, c - centre);
    sum += face;
  }
  let area = dot(sum, sum);
  var n = sum * inverseSqrt(area + 1.e-36);
  if (inLocal) {
    let j = 3u * ((info.y >> 8u) & 255u);
    n = vec3f(dot(stage.joints[j].xyz, n), dot(stage.joints[j+1u].xyz, n),
              dot(stage.joints[j+2u].xyz, n));
  }
  var offset = vec3f(0.);
  var radius = 1.;
  if (ring != localMask) {
    let first = base + ring;
    // Recentre before summation so micrometre radii survive f32 rounding.
    offset = ((p - position(first)) + (p - position(first+1u)) +
              (p - position(first+2u))) * (1./3.);
    radius = length(offset);
  }
  // Face normals are underdetermined on collapsed triangular sweeps.
  // The shared joint frame lets us use the current radial direction
  // before world rounding. The rendered radius stays with the original
  // vertex, even when the normal belongs to a supported neighbour.
  if (tapered && (job.x & worldBit) == 0u) {
    let first = base + supportRing;
    let bone = (info.y >> 8u) & 255u;
    if (((topology[first].y >> 8u) & 255u) == bone &&
        ((topology[first+1u].y >> 8u) & 255u) == bone &&
        ((topology[first+2u].y >> 8u) & 255u) == bone) {
      let q = normalPoint(normalIndex, true);
      let radial = (q - normalPoint(first, true)) + (q - normalPoint(first+1u, true)) +
                   (q - normalPoint(first+2u, true));
      let d = dot(radial, radial);
      if (d > 1.e-20) {
        let j = 3u * bone;
        let axis = radial * inverseSqrt(d);
        n = vec3f(dot(stage.joints[j].xyz, axis), dot(stage.joints[j+1u].xyz, axis),
                  dot(stage.joints[j+2u].xyz, axis));
      }
    }
  }
  let out = i * 10u;
  vertices[out+3u] = n.x;
  vertices[out+4u] = n.y;
  vertices[out+5u] = n.z;
  vertices[out+6u] = offset.x;
  vertices[out+7u] = offset.y;
  vertices[out+8u] = offset.z;
  vertices[out+9u] = radius;
}
