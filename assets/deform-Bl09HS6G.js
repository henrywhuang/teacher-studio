import{_ as oe}from"./index-CfUhbACk.js";import{a as re,l as ae}from"./actor-CSKJe8Hy.js";const B=128,A=40,se=544*1024,f=se,R=256,G=256,V=1<<22,ie=1<<23,le=1<<20,ue=2<<20;async function pe(d,{source:I}={}){const F=I??(await oe(async()=>{const{default:e}=await Promise.resolve().then(()=>fe);return{default:e}},void 0,import.meta.url)).default,N=d.createShaderModule({label:"Teacher · rig and fibre kernels",code:F}),z=d.createBindGroupLayout({label:"Teacher · deformation resources",entries:["uniform","read-only-storage","read-only-storage","read-only-storage","read-only-storage","storage"].map((e,n)=>({binding:n,visibility:GPUShaderStage.COMPUTE,buffer:{type:e}}))}),U=d.createPipelineLayout({bindGroupLayouts:[z]}),[W,D]=await Promise.all(["skin","normals"].map(e=>d.createComputePipelineAsync({label:"Teacher · "+e,layout:U,compute:{module:N,entryPoint:e,constants:{lanes:B}}}))),{STORAGE:m,UNIFORM:Y,COPY_DST:h,COPY_SRC:H,VERTEX:J}=GPUBufferUsage,j=d.queue,p=[],v=new Map,b=new Float32Array(8+G*12),l={vertices:0,dispatches:0,uploadBytes:0,positionBytes:0,writeCalls:0,allocatedBytes:0,pageCount:0};let x=!1,P=0,y=0,_=0,L=0,C=0;const c=new Float32Array(8);function w(e,n,o){return l.allocatedBytes+=n,d.createBuffer({label:"Teacher · "+e,size:n,usage:o})}const T=w("joints and wind",b.byteLength,Y|h);function K(e,n){let o=p.find(u=>u.n+e<=f&&u.corners+n<=6*f&&u.slots<R);if(o)return o;const r=new Uint32Array(2*(f/B+R)),t=w("work ranges",r.byteLength,m|h),i=w("vertex topology",f*8,m|h),a=w("cyclic triangle pairs",f*6*4,m|h),s=w("joint space",f*12,m|h),g=w("posed attributes",f*A,m|J|H),k=d.createBindGroup({label:"Teacher · skin batch",layout:z,entries:[T,t,i,a,s,g].map((u,q)=>({binding:q,resource:{buffer:u}}))});return o={values:new Float32Array(f*3),n:0,corners:0,slots:0,groups:0,jobs:r,tasks:t,meta:i,pairs:a,working:s,vertex:g,group:k,dirty:[]},p.push(o),l.pageCount=p.length,o}function X(e,n){if(x)throw Error("骨架求解器已釋放。");if(v.has(e))return v.get(e).view;const{geometry:o}=e.mesh,r=o.attributes.position.count,t=K(r,o.index.array.length),{meta:i,pairs:a,fine:s,maxBone:g,repaired:k}=re(e,n,t.corners),u=t.n,q=e.area==="ponytail"?le:e.area==="fringe"?ue:0,O=t.values.subarray(u*3,(u+r)*3);O.set(o.attributes.position.array);const M={vertex:t.vertex,offset:u*A,count:r,stride:A,fine:s,working:O,repaired:k};return j.writeBuffer(t.meta,u*8,i),j.writeBuffer(t.pairs,t.corners*4,a),t.n+=r,t.corners+=a.length,t.slots++,v.set(e,{page:t,view:M,start:u,maxBone:g,mode:q,local:ae(e,n),flags:0,initialized:!1,queued:!1,upload:null,last:null,rigVersion:-1,windVersion:-1}),M}function Z(e,n,o,r,t=0){if(e.length%12||!e.length||e.length>G*12)throw Error("關節矩陣長度錯誤。");let i=_*12!==e.length;if(!i){for(let s=0;s<e.length;s++)if(b[8+s]!==e[s]){i=!0;break}}i&&(L++,b.set(e,8),_=e.length/12,y=32+e.length*4);const a=n.Heading*Math.PI/180;if(c[0]=Math.cos(a),c[1]=Math.sin(a),c[2]=n.Wind,c[3]=n.Wind?o*n.Tempo*2.4:0,c[4]=(n.Fan-r)*.66,c[5]=1-n.Drape,c[6]=1-n.LockGuide,!Number.isInteger(t)||t<0||t>=_)throw Error("胸椎索引錯誤。");c[7]=3*t;for(let s=0;s<8;s++)if(b[s]!==c[s]){b.set(c),C++,y=Math.max(y,32);break}}function $(e,n){if(!e)return!1;for(let o=0;o<e.length;o++)if(e[o]!==n[o])return!1;return!0}function Q(e,n,o=!0,r=!1){const t=v.get(e);if(!t||t.maxBone>=_)throw Error("分件尚未綁定至有效骨架。"+e.id);const i=!!(t.flags&V)!=!!r;if(o||!t.initialized||i){if(!(n instanceof Float32Array)||n.length!==t.view.count*3)throw Error("分件座標長度錯誤。"+e.id);t.upload=$(t.last,n)?null:n}!t.upload&&!i&&!t.queued&&(r||t.rigVersion===L&&(!t.mode||t.windVersion===C))||(t.flags=t.start|t.mode|(r?V:t.local?ie:0),t.queued||(t.page.dirty.push(t),t.queued=!0,P++))}function S(e,n,o,r){j.writeBuffer(e,n,o.buffer,o.byteOffset,r),l.uploadBytes+=r,l.writeCalls++}function E(e,n,o){const r=(o-n)*12;j.writeBuffer(e.working,n*12,e.values.buffer,n*12,r),l.uploadBytes+=r,l.writeCalls++}function ee(e){let n=0,o=!1;const r=e.jobs;let t=0,i=0;for(const a of e.dirty){const{count:s}=a.view;a.upload&&(a.upload===a.view.working?(i!==a.start&&(i>t&&E(e,t,i),t=a.start),i=a.start+s):S(e.working,a.start*12,a.upload,s*12),l.positionBytes+=s*12,a.last??=new Float32Array(s*3),a.last.set(a.upload),a.upload=null,a.initialized=!0);const g=s<<16>>>0,k=Math.ceil(s/B);if(r[n]!==a.flags||r[n+1]!==g){o=!0;for(let u=0;u<s;u+=B)r[n++]=a.flags,r[n++]=g|u}else n+=k*2;a.queued=!1,a.rigVersion=L,a.windVersion=C,l.vertices+=s}return i>t&&E(e,t,i),e.dirty.length=0,(o||e.groups!==n/2)&&S(e.tasks,0,r,n*4),e.groups=n/2,e.groups}function te(e,n){if(l.vertices=l.dispatches=l.uploadBytes=l.positionBytes=l.writeCalls=0,!P||x)return!1;y&&S(T,0,b,y),y=P=0;const o=e.beginComputePass({label:"Teacher · pose then surface normals",timestampWrites:n});for(const r of p){if(!r.dirty.length)continue;const t=ee(r);o.setBindGroup(0,r.group),o.setPipeline(W),o.dispatchWorkgroups(t),o.setPipeline(D),o.dispatchWorkgroups(t),l.dispatches+=2}return o.end(),!0}function ne(){if(!x){x=!0,T.destroy();for(const e of p)for(const n of[e.tasks,e.meta,e.pairs,e.working,e.vertex])n.destroy();v.clear(),p.length=0,l.allocatedBytes=l.pageCount=0}}return{attach:X,begin:Z,move:Q,get:e=>v.get(e)?.view,encode:te,dispose:ne,stats:l}}const ce=`// The actor writes row-major 3x4 bind-to-current transforms in metres.
// Preserve the native +Z up, -Y forward coordinates through both passes.
struct Stage {
  wave: vec4f,        // heading cosine, sine, strength, temporal phase
  shape: vec4f,       // fan difference, free tail, free fringe, first thorax row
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
  let phase = stage.wave.w - 1.26 * t + 1.7 * p.x;
  let wave = (.54 + .65 * sin(phase) + .22 * sin(1.73*phase + .41) +
              .079 * cos(3.1*phase)) * stage.wave.z * select(.018,.089,tail) * bend;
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
    q.x += wave * stage.wave.x + r.x * sign(p.x)*lift*.009;
    q.y += wave * stage.wave.y - lift*.018;
    q.z += wave * wave * 3.1 + lift*.006;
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
  let inLocal = (job.x & localNormalBit) != 0u;
  var centre = normalPoint(i, inLocal);
  if ((original.x & 2147483648u) != 0u) {
    let source = base + (original.x & localMask);
    info = topology[source];
    centre = normalPoint(source, inLocal);
  }
  let end = info.x + (info.y & 255u);
  let ring = original.y >> 16u;
  let tapered = ring != localMask && ((job.x >> 20u) & 3u) == 2u;
  var scale = 0.;
  var sum = vec3f(0.);
  for (var k = info.x; k < end; k++) {
    let pair = pairs[k];
    let b = normalPoint(base + (pair & localMask), inLocal);
    let c = normalPoint(base + (pair >> 16u), inLocal);
    let face = cross(b - centre, c - centre);
    sum += face;
    if (tapered) { scale += dot(face, face); }
  }
  let area = dot(sum, sum);
  var n = sum * inverseSqrt(area + 1.e-36);
  if (inLocal) {
    let j = 3u * ((original.y >> 8u) & 255u);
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
`,fe=Object.freeze(Object.defineProperty({__proto__:null,default:ce},Symbol.toStringTag,{value:"Module"}));export{pe as c};
