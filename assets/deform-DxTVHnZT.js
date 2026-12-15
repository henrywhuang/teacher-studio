import{_ as re}from"./index-DpIp99ql.js";import{a as ae,l as se}from"./actor-Dkfuafi5.js";const B=128,A=40,ie=544*1024,g=ie,M=256,G=256,V=1<<22,le=[.006,.006,0,0],ue=1<<23,ce=1<<20,fe=2<<20;async function be(p,{source:F}={}){const N=F??(await re(async()=>{const{default:e}=await Promise.resolve().then(()=>ge);return{default:e}},void 0,import.meta.url)).default,U=p.createShaderModule({label:"Teacher · rig and fibre kernels",code:N}),E=p.createBindGroupLayout({label:"Teacher · deformation resources",entries:["uniform","read-only-storage","read-only-storage","read-only-storage","read-only-storage","storage"].map((e,n)=>({binding:n,visibility:GPUShaderStage.COMPUTE,buffer:{type:e}}))}),W=p.createPipelineLayout({bindGroupLayouts:[E]}),[D,Y]=await Promise.all(["skin","normals"].map(e=>p.createComputePipelineAsync({label:"Teacher · "+e,layout:W,compute:{module:U,entryPoint:e,constants:{lanes:B}}}))),{STORAGE:k,UNIFORM:H,COPY_DST:j,COPY_SRC:J,VERTEX:K}=GPUBufferUsage,x=p.queue,b=[],m=new Map,v=16,y=new Float32Array(v+G*12),i={vertices:0,dispatches:0,uploadBytes:0,positionBytes:0,writeCalls:0,allocatedBytes:0,pageCount:0};let P=!1,L=0,h=0,_=0,T=0,q=0;const c=new Float32Array(v);function w(e,n,o){return i.allocatedBytes+=n,p.createBuffer({label:"Teacher · "+e,size:n,usage:o})}const C=w("joints and wind",y.byteLength,H|j);function X(e,n){let o=b.find(s=>s.n+e<=g&&s.corners+n<=6*g&&s.slots<M);if(o)return o;const r=new Uint32Array(2*(g/B+M)),t=w("work ranges",r.byteLength,k|j),l=w("vertex topology",g*8,k|j),a=w("cyclic triangle pairs",g*6*4,k|j),u=w("joint space",g*12,k|j),f=w("posed attributes",g*A,k|K|J),d=p.createBindGroup({label:"Teacher · skin batch",layout:E,entries:[C,t,l,a,u,f].map((s,S)=>({binding:S,resource:{buffer:s}}))});return o={values:new Float32Array(g*3),n:0,corners:0,slots:0,groups:0,jobs:r,tasks:t,meta:l,pairs:a,working:u,vertex:f,group:d,dirty:[]},b.push(o),i.pageCount=b.length,o}function Z(e,n){if(P)throw Error("骨架求解器已釋放。");if(m.has(e))return m.get(e).view;const{geometry:o}=e.mesh,r=o.attributes.position.count,t=X(r,o.index.array.length),{meta:l,pairs:a,fine:u,maxBone:f,repaired:d}=ae(e,n,t.corners),s=t.n,S=e.area==="ponytail"?ce:e.area==="fringe"?fe:0,I=t.values.subarray(s*3,(s+r)*3);I.set(o.attributes.position.array);const O={vertex:t.vertex,offset:s*A,count:r,stride:A,fine:u,working:I,repaired:d};return x.writeBuffer(t.meta,s*8,l),x.writeBuffer(t.pairs,t.corners*4,a),t.n+=r,t.corners+=a.length,t.slots++,m.set(e,{page:t,view:O,start:s,maxBone:f,mode:S,local:se(e,n),flags:0,initialized:!1,queued:!1,upload:null,last:null,rigVersion:-1,windVersion:-1}),O}function $(e,n,o,r,t=0,l=le){if(e.length%12||!e.length||e.length>G*12)throw Error("關節矩陣長度錯誤。");let a=_*12!==e.length;if(!a){for(let s=0;s<e.length;s++)if(y[v+s]!==e[s]){a=!0;break}}a&&(T++,y.set(e,v),_=e.length/12,h=4*(v+e.length));const u=n.Heading*Math.PI/180;c[0]=Math.cos(u),c[1]=Math.sin(u),c[2]=n.Wind;const f=n.Wind?o*n.Tempo*2.4:0,d=2*Math.PI;if(c[3]=f%d,c[4]=(f*1.73+.41)%d,c[5]=f*3.1%d,c[8]=(n.Fan-r)*.66,c[9]=1-n.Drape,c[10]=1-n.LockGuide,!Number.isInteger(t)||t<0||t>=_)throw Error("胸椎索引錯誤。");c[11]=3*t,c.set(l,12);for(let s=v-1;s>=0;s--)if(y[s]!==c[s]){y.set(c),q++,h=Math.max(h,s<8?32:4*v);break}}function Q(e,n){if(!e)return!1;for(let o=0;o<e.length;o++)if(e[o]!==n[o])return!1;return!0}function ee(e,n,o=!0,r=!1){const t=m.get(e);if(!t||t.maxBone>=_)throw Error("分件尚未綁定至有效骨架。"+e.id);const l=!!(t.flags&V)!=!!r;if(o||!t.initialized||l){if(!(n instanceof Float32Array)||n.length!==t.view.count*3)throw Error("分件座標長度錯誤。"+e.id);t.upload=Q(t.last,n)?null:n}!t.upload&&!l&&!t.queued&&(r||t.rigVersion===T&&(!t.mode||t.windVersion===q))||(t.flags=t.start|t.mode|(r?V:t.local?ue:0),t.queued||(t.page.dirty.push(t),t.queued=!0,L++))}function z(e,n,o,r){x.writeBuffer(e,n,o.buffer,o.byteOffset,r),i.uploadBytes+=r,i.writeCalls++}function R(e,n,o){const r=(o-n)*12;x.writeBuffer(e.working,n*12,e.values.buffer,n*12,r),i.uploadBytes+=r,i.writeCalls++}function te(e){let n=0,o=!1;const r=e.jobs;let t=0,l=0;for(const a of e.dirty){const{count:u}=a.view;a.upload&&(a.upload===a.view.working?(l!==a.start&&(l>t&&R(e,t,l),t=a.start),l=a.start+u):z(e.working,a.start*12,a.upload,u*12),i.positionBytes+=u*12,a.last??=new Float32Array(u*3),a.last.set(a.upload),a.upload=null,a.initialized=!0);const f=u<<16>>>0,d=Math.ceil(u/B);if(r[n]!==a.flags||r[n+1]!==f){o=!0;for(let s=0;s<u;s+=B)r[n++]=a.flags,r[n++]=f|s}else n+=d*2;a.queued=!1,a.rigVersion=T,a.windVersion=q,i.vertices+=u}return l>t&&R(e,t,l),e.dirty.length=0,(o||e.groups!==n/2)&&z(e.tasks,0,r,n*4),e.groups=n/2,e.groups}function ne(e,n){if(i.vertices=i.dispatches=i.uploadBytes=i.positionBytes=i.writeCalls=0,!L||P)return!1;h&&z(C,0,y,h),h=L=0;const o=e.beginComputePass({label:"Teacher · pose then surface normals",timestampWrites:n});for(const r of b){if(!r.dirty.length)continue;const t=te(r);o.setBindGroup(0,r.group),o.setPipeline(D),o.dispatchWorkgroups(t),o.setPipeline(Y),o.dispatchWorkgroups(t),i.dispatches+=2}return o.end(),!0}function oe(){if(!P){P=!0,C.destroy();for(const e of b)for(const n of[e.tasks,e.meta,e.pairs,e.working,e.vertex])n.destroy();m.clear(),b.length=0,i.allocatedBytes=i.pageCount=0}}return{attach:Z,begin:$,move:ee,get:e=>m.get(e)?.view,encode:ne,dispose:oe,stats:i}}const de=`// The actor writes row-major 3x4 bind-to-current transforms in metres.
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
`,ge=Object.freeze(Object.defineProperty({__proto__:null,default:de},Symbol.toStringTag,{value:"Module"}));export{be as c};
