import{_ as re}from"./index-DLnx_HgZ.js";import{a as oe}from"./actor-kU53jLPa.js";const _=128,A=40,f=524288,G=256,R=256,V=1<<22,se=1<<20,ae=2<<20;async function fe(p,{source:F}={}){const I=F??(await re(async()=>{const{default:e}=await Promise.resolve().then(()=>le);return{default:e}},void 0,import.meta.url)).default,U=p.createShaderModule({label:"Teacher · rig and fibre kernels",code:I}),E=p.createBindGroupLayout({label:"Teacher · deformation resources",entries:["uniform","read-only-storage","read-only-storage","read-only-storage","read-only-storage","storage"].map((e,n)=>({binding:n,visibility:GPUShaderStage.COMPUTE,buffer:{type:e}}))}),W=p.createPipelineLayout({bindGroupLayouts:[E]}),[D,N]=await Promise.all(["skin","normals"].map(e=>p.createComputePipelineAsync({label:"Teacher · "+e,layout:W,compute:{module:U,entryPoint:e,constants:{lanes:_}}}))),{STORAGE:m,UNIFORM:Y,COPY_DST:w,COPY_SRC:H,VERTEX:J}=GPUBufferUsage,x=p.queue,g=[],v=new Map,b=new Float32Array(8+R*12),a={vertices:0,dispatches:0,uploadBytes:0,positionBytes:0,writeCalls:0,allocatedBytes:0,pageCount:0};let j=!1,B=0,y=0,T=0,P=0,S=0;const c=new Float32Array(8);function h(e,n,r){return a.allocatedBytes+=n,p.createBuffer({label:"Teacher · "+e,size:n,usage:r})}const C=h("joints and wind",b.byteLength,Y|w);function K(e,n){let r=g.find(l=>l.n+e<=f&&l.corners+n<=6*f&&l.slots<G);if(r)return r;const s=new Uint32Array(2*(f/_+G)),t=h("work ranges",s.byteLength,m|w),i=h("vertex topology",f*8,m|w),o=h("cyclic triangle pairs",f*6*4,m|w),u=h("joint space",f*12,m|w),d=h("posed attributes",f*A,m|J|H),k=p.createBindGroup({label:"Teacher · skin batch",layout:E,entries:[C,t,i,o,u,d].map((l,z)=>({binding:z,resource:{buffer:l}}))});return r={values:new Float32Array(f*3),n:0,corners:0,slots:0,groups:0,jobs:s,tasks:t,meta:i,pairs:o,working:u,vertex:d,group:k,dirty:[]},g.push(r),a.pageCount=g.length,r}function X(e,n){if(j)throw Error("骨架求解器已釋放。");if(v.has(e))return v.get(e).view;const{geometry:r}=e.mesh,s=r.attributes.position.count,t=K(s,r.index.array.length),{meta:i,pairs:o,fine:u,maxBone:d,repaired:k}=oe(e,n,t.corners),l=t.n,z=e.area==="ponytail"?se:e.area==="fringe"?ae:0,O=t.values.subarray(l*3,(l+s)*3);O.set(r.attributes.position.array);const M={vertex:t.vertex,offset:l*A,count:s,stride:A,fine:u,working:O,repaired:k};return x.writeBuffer(t.meta,l*8,i),x.writeBuffer(t.pairs,t.corners*4,o),t.n+=s,t.corners+=o.length,t.slots++,v.set(e,{page:t,view:M,start:l,maxBone:d,mode:z,flags:0,initialized:!1,queued:!1,upload:null,last:null,rigVersion:-1,windVersion:-1}),M}function Z(e,n,r,s){if(e.length%12||!e.length||e.length>R*12)throw Error("關節矩陣長度錯誤。");let t=T*12!==e.length;if(!t){for(let o=0;o<e.length;o++)if(b[8+o]!==e[o]){t=!0;break}}t&&(P++,b.set(e,8),T=e.length/12,y=32+e.length*4);const i=n.Heading*Math.PI/180;c[0]=Math.cos(i),c[1]=Math.sin(i),c[2]=n.Wind,c[3]=n.Wind?r*n.Tempo*2.4:0,c[4]=(n.Fan-s)*.66,c[5]=1-n.Drape,c[6]=1-n.LockGuide;for(let o=0;o<7;o++)if(b[o]!==c[o]){b.set(c),S++,y=Math.max(y,32);break}}function $(e,n){if(!e)return!1;for(let r=0;r<e.length;r++)if(e[r]!==n[r])return!1;return!0}function Q(e,n,r=!0,s=!1){const t=v.get(e);if(!t||t.maxBone>=T)throw Error("分件尚未綁定至有效骨架。"+e.id);const i=!!(t.flags&V)!=!!s;if(r||!t.initialized||i){if(!(n instanceof Float32Array)||n.length!==t.view.count*3)throw Error("分件座標長度錯誤。"+e.id);t.upload=$(t.last,n)?null:n}!t.upload&&!i&&!t.queued&&(s||t.rigVersion===P&&(!t.mode||t.windVersion===S))||(t.flags=t.start|t.mode|(s?V:0),t.queued||(t.page.dirty.push(t),t.queued=!0,B++))}function q(e,n,r,s){x.writeBuffer(e,n,r.buffer,r.byteOffset,s),a.uploadBytes+=s,a.writeCalls++}function L(e,n,r){const s=(r-n)*12;x.writeBuffer(e.working,n*12,e.values.buffer,n*12,s),a.uploadBytes+=s,a.writeCalls++}function ee(e){let n=0,r=!1;const s=e.jobs;let t=0,i=0;for(const o of e.dirty){const{count:u}=o.view;o.upload&&(o.upload===o.view.working?(i!==o.start&&(i>t&&L(e,t,i),t=o.start),i=o.start+u):q(e.working,o.start*12,o.upload,u*12),a.positionBytes+=u*12,o.last??=new Float32Array(u*3),o.last.set(o.upload),o.upload=null,o.initialized=!0);const d=u<<16>>>0,k=Math.ceil(u/_);if(s[n]!==o.flags||s[n+1]!==d){r=!0;for(let l=0;l<u;l+=_)s[n++]=o.flags,s[n++]=d|l}else n+=k*2;o.queued=!1,o.rigVersion=P,o.windVersion=S,a.vertices+=u}return i>t&&L(e,t,i),e.dirty.length=0,(r||e.groups!==n/2)&&q(e.tasks,0,s,n*4),e.groups=n/2,e.groups}function te(e,n){if(a.vertices=a.dispatches=a.uploadBytes=a.positionBytes=a.writeCalls=0,!B||j)return!1;y&&q(C,0,b,y),y=B=0;const r=e.beginComputePass({label:"Teacher · pose then surface normals",timestampWrites:n});for(const s of g){if(!s.dirty.length)continue;const t=ee(s);r.setBindGroup(0,s.group),r.setPipeline(D),r.dispatchWorkgroups(t),r.setPipeline(N),r.dispatchWorkgroups(t),a.dispatches+=2}return r.end(),!0}function ne(){if(!j){j=!0,C.destroy();for(const e of g)for(const n of[e.tasks,e.meta,e.pairs,e.working,e.vertex])n.destroy();v.clear(),g.length=0,a.allocatedBytes=a.pageCount=0}}return{attach:X,begin:Z,move:Q,get:e=>v.get(e)?.view,encode:te,dispose:ne,stats:a}}const ie=`// The actor writes row-major 3x4 bind-to-current transforms in metres.
// Preserve the native +Z up, -Y forward coordinates through both passes.
struct Stage {
  wave: vec4f,        // heading cosine, sine, strength, temporal phase
  shape: vec4f,       // fan difference, free tail, free fringe, reserved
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
override lanes: u32 = 128u;

fn position(i: u32) -> vec3f {
  let k = i * 10u;
  return vec3f(vertices[k], vertices[k+1u], vertices[k+2u]);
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
  let phase = stage.wave.w - 1.26 * t + 1.7 * p.x;
  let wave = (.54 + .65 * sin(phase) + .22 * sin(1.73*phase + .41) +
              .079 * cos(3.1*phase)) * stage.wave.z * select(.018,.089,tail) * bend;
  let lift = select(stage.shape.z, stage.shape.y, tail) * bend;
  q.x += wave * stage.wave.x + r.x * select(sign(p.x)*lift*.009, p.x*stage.shape.x*t, tail);
  q.y += wave * stage.wave.y + lift * select(-.018, .047, tail);
  q.z += wave * wave * select(3.1, 1.25, tail) + lift * select(.006, .026, tail);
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
  var centre = p;
  if ((original.x & 2147483648u) != 0u) {
    let source = base + (original.x & localMask);
    info = topology[source];
    centre = position(source);
  }
  let end = info.x + (info.y & 255u);
  let ring = original.y >> 16u;
  let tapered = ring != localMask && ((job.x >> 20u) & 3u) == 2u;
  var scale = 0.;
  var sum = vec3f(0.);
  for (var k = info.x; k < end; k++) {
    let pair = pairs[k];
    let b = position(base + (pair & localMask));
    let c = position(base + (pair >> 16u));
    let face = cross(b - centre, c - centre);
    sum += face;
    if (tapered) { scale += dot(face, face); }
  }
  let area = dot(sum, sum);
  var n = sum * inverseSqrt(area + 1.e-36);
  var offset = vec3f(0.);
  var radius = 1.;
  if (ring != localMask) {
    let first = base + ring;
    // Recentre before summation so micrometre radii survive f32 rounding.
    offset = ((p - position(first)) + (p - position(first+1u)) +
              (p - position(first+2u))) * (1./3.);
    radius = length(offset);
    if (tapered && area < .01 * scale && radius > .000003) {
      let stable = smoothstep(.0015, .01, area / scale);
      let dir = mix(offset / radius, n, stable);
      n = dir * inverseSqrt(dot(dir, dir) + 1.e-36);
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
`,le=Object.freeze(Object.defineProperty({__proto__:null,default:ie},Symbol.toStringTag,{value:"Module"}));export{fe as c};
