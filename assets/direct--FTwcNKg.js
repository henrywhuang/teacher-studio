import{t as ne,P as J,f as ie,n as se,p as re,b as ae,c as oe,k as le,F as ce,d as fe}from"./actor-C2usg3mI.js";import{V as E}from"./three-Dm9MErgW.js";import{c as de}from"./deform-CEO-vpO2.js";import"./index-C4als8M_.js";function O(r,e,s,n,t,i,o,d){const l=2/o,a=2/d,f=-1/(ie-se);r[e]=n.x*l,r[e+1]=t.x*a,r[e+2]=i.x*f,r[e+4]=n.y*l,r[e+5]=t.y*a,r[e+6]=i.y*f,r[e+8]=n.z*l,r[e+9]=t.z*a,r[e+10]=i.z*f,r[e+12]=-s.dot(n)*l,r[e+13]=-s.dot(t)*a,r[e+14]=.5-s.dot(i)*f,r[e+15]=1}function he(r,e,s){let n=1/0;for(const{area:t,side:i,mesh:o}of r)!o.visible||e!==i||t!=="sole"&&t!=="shoe"||o.geometry.boundingBox&&(n=Math.min(n,o.geometry.boundingBox.min.z));return Number.isFinite(n)?n:s.z-.1}function R(r,e,s,n,t,i,o,d,l,a,f){const{right:m,up:h,target:p,width:v,height:c}=s,u=88+e*4,b=116+e*4;r[u]=.5+((n-p.x)*m.x+(t-p.y)*m.y)/v,r[u+1]=.5+((n-p.x)*h.x+(t-p.y)*h.y-p.z*h.z)/c,r[u+2]=f;const y=(i*m.x+o*m.y)*d,g=(i*h.x+o*h.y)*d,k=(i*m.y-o*m.x)*l,w=(i*h.y-o*h.x)*l,T=a*a+.57*(c/r[79])**2,M=(y*y+k*k+T)/(v*v),x=(g*g+w*w+T)/(c*c),z=(y*g+k*w)/(v*c),S=Math.max(1e-16,M*x-z*z);r[b]=.5*x/S,r[b+1]=-z/S,r[b+2]=.5*M/S}function ue(r,e,s,n){let t=0,i=0,o=0,d=0;for(const h of["L","R"]){const p=s["foot."+h],v=s["toe."+h],c=v.x-p.x,u=v.y-p.y,b=Math.max(.001,Math.hypot(c,u)),y=c/b,g=u/b,k=Math.max(0,he(n,h,p)),w=Math.exp(-Math.min(.8,k)*65);R(r,d++,e,p.x-.018*y,p.y-.018*g,y,g,.035,.025,.0035,w*.54),R(r,d++,e,p.x+.121*y,p.y+.121*g,y,g,.051,.035,.0033,w*.56),R(r,d++,e,p.x+.064*y,p.y+.064*g,y,g,.122,.066,.015,w*.192),i+=w*(p.x+.058*y),o+=w*(p.y+.058*g),t+=w}const l=s["foot.L"],a=s["foot.R"],f=Math.min(.58,.29+Math.hypot(l.x-a.x,l.y-a.y)*.16),m=1/Math.max(1e-4,t);R(r,6,e,i*m,o*m,1,0,f,.195,.044,Math.min(.142,t*.141))}const ee=144+2*J;class pe{data=new Float32Array(ee);key=new E;vector=new E;origin=new E;right=new E;up=new E;constructor(e){this.uniform=e.createBuffer({label:"Optics",size:this.data.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})}write(e,s,n,t,i,o,d,l){const{data:a,key:f,vector:m,origin:h}=this,{right:p,up:v,target:c,towards:u,width:b,height:y}=s,{points:g}=n,{w:k,h:w,screenW:T,screenH:M,lw:x,lh:z}=i;O(a,0,c,p,v,u,b,y),p.toArray(a,32),v.toArray(a,36),u.toArray(a,40),c.toArray(a,44),f.set(0,0,.15).addScaledVector(p,.49).addScaledVector(v,.48).addScaledVector(u,1.03).normalize().toArray(a,48),m.set(0,0,.07).addScaledVector(p,-.68).addScaledVector(v,.24).addScaledVector(u,.58).normalize().toArray(a,52),m.set(0,0,.12).addScaledVector(p,.67).addScaledVector(v,.49).addScaledVector(u,-.37).normalize().toArray(a,56),g.head.toArray(a,60),a[63]=Number(l),m.crossVectors(g.up,g.forward).normalize().toArray(a,64),g.up.toArray(a,68),a[59]=n.lipDepth??.097,a[67]=n.lipLevel??-.073,a[71]=n.aperture??0;let S;switch(s.view.focus){case"head":h.copy(g.head),S=.85;break;case"bust":h.copy(g.head).addScaledVector(v,-.28),S=1.49;break;case"hand.L":case"hand.R":h.copy(g[s.view.focus]),S=.72;break;default:h.copy(g.head).lerp(g["foot.L"],.25).lerp(g["foot.R"],.25),S=2.76}this.right.crossVectors(v,f).normalize(),this.up.crossVectors(f,this.right),O(a,16,h,this.right,this.up,f,S,S),a[72]=n.blinkL,a[73]=n.blinkR,a[74]=n.funnel??0,a[75]=Number(o),a[76]=b,a[77]=y,a[78]=k,a[79]=w,a[80]=T,a[81]=M,a[82]=x,a[83]=z,a[84]=S,a[85]=1/d,a[86]=.88*y/w,a[87]=Math.max(.96,Math.min(2.7,.00245*z/y)),n.track?ne(g,t,(P,...L)=>R(a,P,s,...L)):ue(a,s,g,t);for(const P of t)P.occluders&&a.set(P.occluders.field,144+(P.side==="L"?J:0));e.writeBuffer(this.uniform,0,a)}dispose(){this.uniform.destroy()}}const j=`struct Frame {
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
`,me=`struct Paint {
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
`,ve=`// Integrate the triangular raglan seam profile across the raster footprint.
// This retains the continuous stitch even on the low-density upper yoke.
fn integral(x: f32) -> f32 {
  let t = clamp(x,-1.,1.);
  return .5 + t*(1. - .5*abs(t));
}

fn lineCoverage(d: f32) -> f32 {
  let w = max(.002,.5*fwidth(d));
  return (integral(d+w)-integral(d-w))/(2.*w);
}

fn relief(height: f32) -> f32 {
  // WebGPU screen-space Y is downwards.
  let slope = dpdx(height)*scene.right.xyz - dpdy(height)*scene.up.xyz;
  return clamp(-.88*dot(slope,scene.key.xyz)/max(1.e-6,scene.optics.z),-.14,.14);
}

fn knit(dye: vec3f, n: vec3f, v: Surface) -> vec3f {
  let navy = 1.-smoothstep(.28,.64,dye.r);
  let q = vec3f(v.chart.xy,.1);
  let slub = fibreNoise(.56*q);
  let offset = mix(.52,1.3,navy)*fibreNoise(.9*q);
  let rib = wave(1.35*q.x+offset);
  let loopYarn = wave(2.2*q.y+offset);
  let twist = (.11+.08*navy)*rib + (.042+.068*navy)*loopYarn + .435*slub;
  var amount = twist*(.121+.055*navy) + .36*relief(.00016*(.3+.08*navy)*twist);
  let seam = lineCoverage(.78*v.cut.y);
  if v.cut.z > .5 {
    amount += (clamp(v.cut.x,.84,1.06)-1.)*.39 - (.104+.099*navy)*seam;
  }
  amount += mix(.058,.13,navy) * dot(n,vec3f(-.12,-.085,.96));
  return dye * (1.+amount);
}

fn suiting(dye: vec3f,p: vec3f) -> vec3f {
  let fine = fibreNoise(.77*p);
  let along = fibreNoise(p*vec3f(.68,.075,.54));
  let across = fibreNoise(p*vec3f(.062,.74,.18));
  let twill = wave(dot(p,vec3f(3.43,-4.53,.72)) + 2.32*fine);
  let grain = .52*fine + .42*along + .34*across + .14*twill;
  let slub = fibreNoise(.08*p);
  return dye * (1. + .21*grain + .06*slub + .32*relief(.000056*grain));
}

fn jacket(dye: vec3f,n: vec3f,v: Surface) -> vec3f {
  let p = select(v.thread,vec3f(v.chart.xy,0.),paint.pattern == 4u);
  let bias = vec3f(.831*p.x+.556*p.y,.831*p.y-.556*p.x,p.z);
  let twillBias = fibreNoise(bias*vec3f(.24,1.13,.47));
  let warp = fibreNoise(p*vec3f(.61,.0165,.171));
  let weft = fibreNoise(p*vec3f(.0167,.62,.0794));
  let fibres = fibreNoise(p*1.02);
  let slub = fibreNoise(p*vec3f(.085,.085,.054));
  let twill = wave(dot(p,vec3f(3.9,-5.72,.45)) + 5.25*fibres);
  let grain = .46*(warp+weft) + .84*fibres + .79*twillBias + .29*slub + .086*twill;
  var selvage = 0.;
  if paint.pattern == 3u && v.cut.z > .5 {
    let d = v.cut.x;
    selvage = -.44*(1.-smoothstep(0.,1.52,d)) + .12*bell(d,1.52,.9) - .096*bell(d,5.28,.86);
  }
  if paint.pattern == 4u {
    let d = v.chart.y;
    selvage = -.29*bell(d,0.,1.3) + .055*bell(d,2.,1.6);
  }
  let bump = relief(.0000576*grain + .00034*selvage);
  var amount = .21*grain + .51*selvage + .41*bump;
  if paint.pattern == 1u { amount += .032 + .032*n.y + .014*n.z - .17*n.x*n.y; }
  if paint.pattern == 3u || paint.pattern == 4u { amount += .06*n.z - .099*n.x*n.y; }
  let facing = 1. - select(.68,.884,paint.pattern == 1u)*v.cut.y;
  return dye * clamp(1.+amount,.52,1.39) * facing;
}

fn jersey(dye: vec3f, v: Surface, yoga: bool) -> vec3f {
  let uv = v.chart.xy * paint.weave;
  let p = select(vec3f(uv,dot(uv,vec2f(-.26,1.05))),v.thread,yoga);
  let warp = 1.28*(p.x+.79*p.y);
  let weft = 1.61*p.z;
  let grain = sin(warp)*sin(weft+.71*sin(warp));
  let rate = max(fwidth(warp),fwidth(weft));
  let coarse = wave(.297*p.x+1.32*sin(.175*p.y))*wave(.284*p.z);
  var m = .096*grain*(1.-smoothstep(.53,3.2,rate)) + .029*coarse;
  if yoga {
    let w = vec3f(2.9,3.2,2.6);
    let valley = (vec3f(1.) - smoothstep(vec3f(0.),w,abs(v.cut))) * v.stitch;
    let ridge = (vec3f(1.) - smoothstep(vec3f(.3),vec3f(2.3),abs(abs(v.cut)-w-vec3f(1.45)))) * v.stitch;
    let seam = max(max(valley.x,valley.y),valley.z);
    let edge = max(max(ridge.x,ridge.y),ridge.z);
    m += (.11+.04*sin(p.z+.26*p.x))*edge - .32*seam;
  } else {
    m += .019*wave(.66*p.x-.32*p.z+.65*sin(.12*p.x));
  }
  // White interlock scatters between adjacent loops, so high-frequency
  // contrast is much lower than it is on dyed technical jersey.
  if !yoga && dye.r > .75 {
    return dye * vec3f(1.009,1.014,1.027) * (1.+.22*m);
  }
  return dye * (1.+m);
}

fn garment(dye: vec3f,n: vec3f,v: Surface) -> vec3f {
  switch paint.pattern {
    case 5u: { return knit(dye,n,v); }
    case 6u: { return suiting(dye,v.thread); }
    case 0u: { return jersey(dye,v,paint.kind == 13u); }
    default: { return jacket(dye,n,v); }
  }
}

// Fit the dark cloth to the studio's fixed front bank. This directional
// term follows the animated fabric normal in world space. Raised fibres
// return a broader, neutral sheen at grazing incidence.
fn darkYarn(n: vec3f, facing: f32, kind: u32) -> vec3f {
  let front = -n.y*vec3f(5.3,5.9,7.2);
  let sheen = (1.-facing)*vec3f(15.6,16.2,18.3);
  var absorption = vec3f(4.2,7.6,11.);
  if kind == 5u { absorption += vec3f(1.4,.9,0.); }
  if kind == 6u { absorption += vec3f(5.9,4.5,4.); }
  return (front+sheen-absorption)/255.;
}
`,ge=`// Pigments in the exported buffers and skin bake are display-referred sRGB.
// RGB targets are UNORM throughout; no second transfer function is applied.
fn cornea(v: Surface, n: vec3f, facing: f32) -> vec3f {
  let dx = dpdx(v.thread.xy);
  let dy = dpdy(v.thread.xy);
  let determinantUV = dx.x*dy.y - dx.y*dy.x;
  let tangent = dpdx(v.point)*dy.y - dpdy(v.point)*dx.y;
  let t = unit(tangent - n*dot(n,tangent))*sign(determinantUV);
  let b = cross(n,t);
  let source = unit(scene.view.xyz + vec3f(.1333,-.9538,.2693));
  let centre = 28.*vec2f(dot(source,t),dot(source,b));
  let xy = v.thread.xy - centre;
  let radius = length(xy);
  let dxdy = min(4.,.35*length(fwidth(v.thread.xy)));
  let edge = smoothstep(.05,.4,facing);
  let halo = .135*(1.-smoothstep(4.,12.75+dxdy,radius));
  let core = 1.-smoothstep(max(.35,3.9-dxdy),8.8+dxdy,radius);
  let soft = 1.-smoothstep(.6,3.6+.5*dxdy,length(xy+vec2f(9.5,8.)));
  let hue = mix(v.colour,vec3f(.84,.86,.95),(halo+.26*soft)*edge);
  return mix(hue,vec3f(.985,.98,1.),core*edge*step(1.e-9,abs(determinantUV)));
}

fn hair(v: Surface, pigment: vec3f, n: vec3f, halfDir: vec3f, gloss: f32) -> vec3f {
  if paint.fine != 0u { return pigment + vec3f(.025,.021,.019)*gloss; }
  // Derive the current fibre tangent from the root-to-tip material chart.
  let dx = dpdx(v.chart.xy);
  let dy = dpdy(v.chart.xy);
  let det = dx.x*dy.y - dx.y*dy.x;
  let axis = (dpdx(v.point)*dy.y - dpdy(v.point)*dx.y)*sign(det);
  let axial = dpdx(v.point)*dpdx(v.thread.z)+dpdy(v.point)*dpdy(v.thread.z);
  let d = select(axis,axial,abs(det)<1.e-12);
  let flow = unit(d - n*dot(n,d));
  let fibre = v.thread.x + .54*v.thread.y;
  let streak = wave(1.29*fibre+.58*sin(v.thread.z*1.41+.08*fibre));
  let satin = wave(3.93*fibre+.5*sin(.86*fibre+v.thread.z));
  let strand = wave(8.63*fibre+.35*sin(1.16*v.thread.z+1.24*fibre));
  let fine = fibreNoise(1.27*v.thread)+.44*fibreNoise(2.54*v.thread);
  let grain = .33*streak + .32*satin + .17*strand + .72*fine;
  // Keep the broad reflection on the brushed direction while the
  // smaller secondary lobe follows the moving fill.
  let room = unit(scene.view.xyz + unit(vec3f(.42,-1.,.66)));
  let roomAngle = dot(flow,room) + .095*grain;
  let c = dot(flow,halfDir) + .095*grain;
  let lobe = .54*bell(roomAngle,-.095,.157) + .43*bell(c,-.095,.136) + .30*bell(c,.19,.235);
  let spec = mix(gloss,lobe,smoothstep(.25,.9,length(flow)));
  let facing = smoothstep(-.2,.84,dot(scene.key.xyz,n));
  let scatter = .81 + .19*wave(.39*v.thread.x-.31*v.thread.y);
  let base = pigment*(.956 + grain*.31);
  return base + vec3f(.088,.074,.068)*(.97+.31*grain)*scatter*facing*spec;
}

fn steel(n: vec3f, tint: vec3f, facing: f32) -> vec3f {
  let direction = reflect(-scene.view.xyz,n);
  let x = dot(direction,scene.right.xyz);
  let y = dot(direction,scene.up.xyz);
  var room = .23 + .26*smoothstep(-.27,.38,y);
  room += .37*bell(x+y*.33,.37,.16) + .36*bell(y,-.23,.12);
  room += .52*bell(y-x*.08,.81,.08);
  return mix(tint,room*vec3f(.95,.98,1.04),.67) + vec3f(.2*pow(1.-facing,3.));
}

// The two ears carry weighted skull normals in their otherwise unused
// three-float field. Length is the skin fraction, direction is in bind
// space. Zero is unrestricted cartilage, including older asset packs.
fn faceWeight(v: Surface) -> f32 {
  if paint.kind == 2u { return sat(length(v.thread)); }
  return select(0.,1.,paint.kind == 1u);
}

fn skin(v: Surface, n: vec3f, ambient: f32, rim: f32, grazing: f32,
        sheen: f32, specular: f32, roundLip: f32, backlight: f32) -> vec3f {
  let forward = cross(scene.left.xyz,scene.crown.xyz);
  let relative = v.point-scene.head.xyz;
  let x = dot(relative,scene.left.xyz);
  let depth = dot(relative,forward);
  let level = dot(relative,scene.crown.xyz);
  var pigment = v.colour;
  if paint.kind == 1u {
    let blink = mix(scene.action.y,scene.action.x,smoothstep(-.008,.008,x));
    let closure = sat(2.14*blink);
    // Withdraw only the open-eyelid area of the bake as each eye closes.
    let lids = smoothstep(vec2f(.006),vec2f(.24),v.cut.xy);
    var covered = max(lids.x*sat(2.4*scene.action.x),lids.y*sat(2.4*scene.action.y));
    covered = max(covered,closure*smoothstep(.01,.09,length(v.closure)));
    let bake = textureSample(atlas,skinFilter,v.chart.xy).rgb;
    pigment = mix(pigment,bake,sat(v.chart.z)*(1.-covered)*scene.head.w);
    pigment += v.closure*closure;
    pigment = sqrt(mix(pigment*pigment,v.thread*v.thread,sat(v.stitch.y*roundLip)));
  }
  // Articular charts use the actual phalanx stations. Filter the
  // narrow creases continuously as they approach a screen pixel.
  if paint.kind == 3u {
    let phase = v.thread.x;
    let d = abs(phase-round(phase));
    let gate = sat(v.thread.y + .43*v.thread.z);
    let soft = 1.-smoothstep(.024,.104,abs(fwidth(phase)));
    let folds = 1.-smoothstep(.0,.031,d) + .4*(1.-smoothstep(0.,.019,abs(d-.064)));
    pigment *= 1.-gate*(1.-smoothstep(0.,.232,d))*vec3f(.01,.055,.075);
    pigment *= 1.-gate*soft*folds*vec3f(.065,.102,.12);
    // Second-order diffuse irradiance from the studio lights. Coefficients
    // are fixed in scene space for every posture. The soft shadow field
    // follows the actual knuckles, palm and pads, even between gestures.
    let linear = dot(n,vec3f(-.055,.060,.189));
    let mixed = dot(n*n.yzx,vec3f(-.090,-.060,.046));
    let axial = dot(n.xy*n.xy,vec2f(-.050,.044));
    let light = 0.985 + 1.02*(linear+mixed+axial);
    let relief = vec3f(1.) - v.cut.x*vec3f(.71,.83,.91)*0.86;
    return (pigment*vec3f(.986,1.,1.017)*light + vec3f(1.,.90,.82)*(.014*sheen+.012*grazing+.011*rim))*relief;
  }
  let stem = select(0.,sat(v.cut.z),paint.kind == 1u);
  let neck = smoothstep(.29,.8,stem);
  let baked = smoothstep(.652,.824,pigment.g);
  // The warm local pigment is sampled in bind space. Remove its
  // baked neck bounce before evaluating current direct illumination.
  let throatTone = smoothstep(.012,.28,stem) * (1.-.34*smoothstep(.54,.94,stem));
  pigment = mix(pigment,vec3f(.933,.697,.554),throatTone*(.02+.90*baked));
  let tissue = faceWeight(v);
  let scatter = select(.088,mix(.145,.088,tissue),paint.kind == 2u);
  let glow = vec3f(.8,.48,.31)*(scatter*rim+.033*grazing);
  let bright = mix(.64,.46,tissue);
  var rgb = pigment*mix(1.029-.015*neck,ambient,bright) + glow*(1.-.55*neck);
  let glint = select(.027-.018*neck,.167,paint.kind == 4u);
  rgb += vec3f(1.,.90,.81)*glint*sheen;
  if paint.kind == 1u {
    let rose = smoothstep(.3,.39,1.-pigment.g/max(.1,pigment.r));
    let lip = max(.49*v.stitch.z,rose*bell(v.chart.x,.54,.134)*bell(v.chart.y,.244,.049));
    rgb += vec3f(1.,.92,.91)*lip*(.124*pow(specular,69.)+.026*sheen);
    rgb += vec3f(.04,.021,.016)*lip;
  }
  if paint.kind <= 2u {
    let original = rgb;
    rgb += vec3f(.0,.008,.016)*(1.-neck);
    rgb += vec3f(.026,.039,.044)*sat(-n.z)*(1.-neck);
    // Restore the broad frontal fill without lifting shadows below the jaw.
    let plane = smoothstep(.035,.078,depth)*smoothstep(-.081,-.009,level);
    rgb += pigment*vec3f(.026,.021,.012)*plane;
    let lateral = smoothstep(.025,.059,abs(x));
    let hollow = 1.-.84*smoothstep(.017,.058,depth)+.44*(1.-smoothstep(-.035,-.002,depth));
    let jaw = lateral*hollow*(1.-smoothstep(-.047,.006,level))*smoothstep(-.13,-.105,level);
    rgb *= vec3f(1.) - jaw*smoothstep(.12,.91,abs(dot(n,scene.left.xyz)))*vec3f(.145,.132,.117);
    rgb = mix(original,rgb,tissue);
    let earLight = sign(x)*dot(scene.key.xyz,scene.left.xyz);
    let shade = .287 - .222*smoothstep(.43,.82,earLight);
    let canopy = scene.action.w*v.stitch.x*mix(shade,.092,tissue);
    rgb *= vec3f(1.) - vec3f(1.,.868,.717)*canopy;
    let cheek = max(smoothstep(.021,.058,abs(x)),smoothstep(-.005,.049,depth));
    let opening = smoothstep(-.071,-.011,depth)*cheek;
    let edge = smoothstep(.16,.85,abs(dot(n,scene.right.xyz)));
    let bounce = mix(.066,opening*(.072+.101*edge),tissue);
    let shelter = (1.-opening)*(1.-smoothstep(-.064,-.019,depth));
    rgb *= vec3f(1.) - scene.action.w*backlight*shelter*vec3f(.145,.135,.116);
    // The hair and occiput shade the back of the neck. Work in the
    // moving head basis so a chin tuck also shields the upper throat.
    let nape = (1.-smoothstep(-.035,.046,depth))*scene.action.w;
    let lateralNeck = smoothstep(.012,.042,abs(x))*(1.-smoothstep(.03,.077,depth));
    let jawShade = scene.action.w*neck*lateralNeck;
    rgb *= vec3f(1.) - vec3f(.045,.036,.029)*jawShade;
    let falloff = neck*(.06+.68*nape)*(.43+.57*backlight);
    rgb *= vec3f(1.) - vec3f(.107,.103,.080)*falloff;
    // Soft occlusion in the ear bowl and beneath the moving mandible.
    // Its axis follows the neck, independent of the orbit camera.
    let occipital = 1.-smoothstep(-.021,.084,depth);
    let drape = smoothstep(-.086,-.018,level);
    let cover = mix(.009,.036,occipital)*(1.-.37*drape);
    rgb *= vec3f(1.) - vec3f(.82,.46,.14)*neck*cover;
    if paint.kind == 2u { rgb *= mix(vec3f(.985,.983,.985),vec3f(1.),tissue); }
    let throat = max(neck,1.-smoothstep(-.114,-.064,level));
    rgb += vec3f(.97,1.,1.04)*bounce*backlight*(.57-.65*throat+.18*throat*throat);
    let softbox = smoothstep(.01,.86,-dot(forward,scene.key.xyz));
    rgb *= vec3f(1.) - vec3f(.078,.082,.081)*softbox*scene.action.w;
    rgb *= vec3f(1.) - vec3f(.036,.034,.036)*throat*backlight*scene.action.w;
  }
  return rgb;
}

// Diffuse response calibrated on the same 3-D surfaces from a full orbit.
// Its inputs are material, normal and lighting, with no pose-specific terms.
fn studioFill(v: Surface, colour: vec3f, n: vec3f, ambient: f32, facing: f32,
              forward: vec3f, backlight: f32) -> vec3f {
  var rgb = colour;
  let dye = v.colour;
  // Use the studio's fixed fill on diffuse material. The softbox
  // travelling with the camera still supplies glints and casts shadows.
  let tissue = faceWeight(v);
  let deficit = 1.-ambient;
  let slope = n.x*n.x;
  let diagonal = n.x*n.y;
  let edge = 1.-facing;
  var bank = 0.;
  if paint.kind == 14u {
    switch paint.pattern {
      case 0u: {
        if dye.r > .75 {
          bank = 1.36*deficit + .188*n.z - .47*slope - .11*n.z*n.z - .042
               + .12*smoothstep(.075,.245,deficit);
        }
      }
      case 1u,3u: {
        bank = 1.55*deficit + .12*n.z - .13*slope + .037*n.x - .022*n.y - .019;
      }
      case 2u: {
        bank = 1.51*deficit + .36*n.z - .19*diagonal - .19*n.z*n.z - .08;
      }
      case 6u: {
        if dye.r > .32 {
          bank = 1.83*deficit + .179*n.z - .192*diagonal - .084*edge - .041;
        }
      }
      default: {}
    }
  }
  if paint.kind == 13u {
    bank = 1.62*deficit + .22*n.z - .1*slope - .129*edge - .047;
  }
  if paint.kind == 1u || paint.kind == 2u {
    let faceLight = 1.-smoothstep(.21,.62,-n.z)*backlight;
    let falloff = faceLight*(1.-smoothstep(.09,.51,v.cut.z));
    let cool = .48*deficit + .094*n.z - .087*n.z*n.z - .032*slope;
    bank = tissue*falloff*(cool + .036*n.x + .052*diagonal - .017*edge - .008);
    let collar = smoothstep(.25,.71,v.cut.z);
    rgb += vec3f(.010,.004,.001)*collar;
  }
  if paint.kind == 11u || paint.kind == 12u {
    // The part is sheltered by the two raised banks. The lighter
    // highlights of the scalp bake should not get a second full key.
    let rel = v.point-scene.head.xyz;
    let part = bell(dot(rel,scene.left.xyz),.006,.011);
    let level = dot(rel,scene.crown.xyz);
    let roots = smoothstep(.021,.058,dot(rel,forward)) * bell(level,.113,.018);
    let shade = .286*part*roots*smoothstep(.145,.225,dye.r);
    let umber = smoothstep(.142,.273,dye.r);
    bank = .046*n.x + .064*diagonal + .067*edge + .021*n.z - .023;
    rgb *= (1.-shade)*mix(vec3f(.955,.94,.91),vec3f(1.066,1.075,1.065),umber);
  }
  if paint.kind == 22u {
    // The ankle loses the reflected floor light as it rises.
    let high = smoothstep(.19,1.23,v.point.z);
    let fill = .95*deficit + .056*n.y + .11*n.z - .117*slope - .085*edge;
    bank = fill - .026 - .042*diagonal - .065*n.z*n.z;
    rgb *= mix(vec3f(1.022,1.012,1.026),vec3f(.936,.962,.991),high);
  }
  return rgb * (1.+clamp(bank,-.18,.44));
}

// The two broad lights depend on surface height and orientation. The
// squared blend joins the normal orbit with a continuous first derivative.
fn verticalFill(v: Surface, colour: vec3f, n: vec3f, facing: f32,
                forward: vec3f) -> vec3f {
  if abs(scene.view.z) <= .18 { return colour; }
  var answer = colour;
  let edge = 1.-facing;
  // The added ceiling fill fades as the character looks upward.
  // The key light already illuminates the upturned face.
  let rise = sat((scene.view.z-.18)/.82);
  let low = sat((-scene.view.z-.18)/.82);
  let sky = rise*rise;
  let floorBounce = low*low;
  if paint.kind == 1u || paint.kind == 2u {
    let flux = (1. - smoothstep(.04,.48,forward.z))*sky*(.084+.024*n.z-.012*edge);
    answer += flux*vec3f(.83,1.,1.067);
  }
  if paint.kind == 3u {
    // Counter the travelling softbox above the upper plane of the hand.
    answer *= 1. + .106*floorBounce - .143*smoothstep(.18,.91,scene.view.z);
  }
  if paint.kind == 22u {
    let reach = smoothstep(.25,1.35,v.point.z);
    answer *= 1. + .035*low*(1.-reach) + sky*(.036*(1.-reach)-.112*reach*max(0.,n.z));
  }
  if paint.kind == 11u || paint.kind == 12u {
    answer += (.026-.016*n.z)*sky*vec3f(1.,.81,.85);
  }
  if paint.kind == 13u {
    let heightWeight = smoothstep(.92,1.78,v.point.z);
    let ceiling = sky*(.05*heightWeight + .016*edge + .001);
    let ground = floorBounce*max(.0,.004+.041*edge+.021*n.z);
    answer += vec3f(.82,.958,1.245)*(ceiling+ground);
  }
  return answer;
}

@fragment fn shade(v: Surface) -> @location(0) vec4f {
  let face = unit(cross(dpdy(v.point),dpdx(v.point)));
  var normal = select(face,unit(v.normal),dot(v.normal,v.normal)>1.e-16);
  if paint.kind == 2u {
    let up = scene.crown.xyz;
    let side = scene.left.xyz;
    let support = side*v.thread.x - cross(side,up)*v.thread.y + up*v.thread.z;
    normal = unit((1.-faceWeight(v))*normal + support);
  }
  let view = scene.view.xyz;
  let n = select(normal,-normal,dot(normal,view)<0.);
  let facing = sat(dot(n,view));
  let key = sat(.33+.67*dot(n,scene.key.xyz));
  let fill = sat(.55+.45*dot(n,scene.fill.xyz));
  let rim = pow(max(dot(n,scene.rim.xyz),0.),2.);
  let grazing = pow(1.-facing,3.);
  let halfDir = unit(scene.key.xyz+view);
  let specular = sat(dot(n,halfDir));
  let sheen = pow(specular,28.);
  let ambient = .6 + .335*key + .125*fill + .042*n.z;
  let forward = cross(scene.left.xyz,scene.crown.xyz);
  let backlight = smoothstep(.08,.86,-dot(forward,view));
  let roundLip = smoothstep(.1,.81,scene.action.z);
  let dye = v.colour;
  var rgb: vec3f;
  switch paint.kind {
    case 1u,2u,3u,4u,22u: {
      rgb = skin(v,n,ambient,rim,grazing,sheen,specular,roundLip,backlight);
    }
    case 5u: { rgb = dye*(.898+.102*ambient) + vec3f(.02*grazing); }
    case 6u: { rgb = cornea(v,n,facing); }
    case 7u,8u: { rgb = dye*(.83+.17*ambient); }
    case 9u: {
      // Arch and embrasure coordinates stay fixed on every crown.
      let number = abs(v.thread.x);
      let lower = v.thread.x < 0.;
      let front = sat(dot(n,forward));
      let groove = pow(sat(v.thread.z),7.);
      let incisal = smoothstep(.48,.90,v.thread.y);
      let occlusion = 1.-.174*groove-.081*(1.-incisal);
      let depth = 1.-.297*smoothstep(2.74,4.34,number)-.023*smoothstep(5.,7.,number);
      let window = .738+.319*front+.039*max(0.,-dot(n,scene.crown.xyz))-.014*smoothstep(1.,2.9,number)+.074*smoothstep(3.,4.,number);
      let warm = mix(vec3f(1.038,1.075,1.108),vec3f(1.075,.984,.965),smoothstep(2.48,4.2,number));
      rgb = dye*warm*occlusion*depth*window*select(1.,.966,lower);
      rgb += vec3f(.037,.035,.034)*sheen*incisal*depth;
      if number < .5 {
        rgb = dye*(.58+.60*front)*select(.83,1.,v.thread.y>0.);
      }
      // A sliver of enamel behind closing lips receives little skylight.
      // Use the opening of the mesh, independent of the camera and teeth.
      let slit = smoothstep(.062,.23,scene.action.z)*(1.-smoothstep(.00018,.0026,scene.crown.w));
      rgb *= 1.-.70*slit;
    }
    case 10u: {
      let tone = mix(vec3f(.56,.231,.33),vec3f(1.08,1.045,1.11),roundLip);
      rgb = dye*tone*(.65+.35*ambient);
      if v.thread.x>.5 {
        rgb = mix(vec3f(.469,.194,.197),dye*vec3f(.93,.99,1.),roundLip) * (.72+.28*ambient);
      }
    }
    case 21u: {
      // Approximate the part of the softbox visible through the lip slit.
      // Operate in head space so turning the camera cannot move the shadow.
      let rel = v.point - scene.head.xyz;
      let distanceIn = max(.004,scene.rim.w - dot(rel,forward));
      let offAxis = dot(rel,scene.crown.xyz) - scene.left.w;
      let radius = max(0.,scene.crown.w);
      let sky = radius * inverseSqrt(radius*radius + distanceIn*distanceIn + offAxis*offAxis);
      let opening = sat(.285 + 1.28*sky);
      let tissue = mix(dye,v.thread*vec3f(1.07,1.035,1.08),.53*roundLip);
      rgb = mix(vec3f(.095,.026,.026),tissue,opening)*(.8+.2*ambient)
        + vec3f(.031,.022,.019)*sheen*sky;
    }
    case 11u,12u: {
      rgb = hair(v,dye*(.47+ambient*.54),n,halfDir,sheen);
      rgb += vec3f(.098,.089,.087)*rim + vec3f(.041,.039,.04)*grazing + vec3f(.005,.008,.011);
      // A broad key already lights the dark fibres. Avoid double-counting
      // their rim when the ponytail is between the light and the viewer.
      let side = 1.-abs(dot(forward,view));
      rgb *= vec3f(1.) - vec3f(.12,.117,.101)*backlight - vec3f(.094,.088,.071)*side;
      rgb += vec3f(.004,.005,.007)*(1.-side)*(1.-backlight);
    }
    case 13u,14u: {
      let nap = select(1.,sqrt(clamp(1.+.39*n.z,.62,1.42)),paint.kind == 13u);
      let edge = vec3f(.056,.060,.064)*rim + vec3f(.025,.027,.031)*grazing;
      let inner = paint.pattern == 1u || paint.pattern == 2u || paint.pattern == 4u;
      rgb = garment(dye,n,v)*nap*ambient + (edge + vec3f(.021*sheen))*(1.-.75*select(0.,v.cut.y,inner));
      if paint.kind == 14u && (paint.pattern == 1u || paint.pattern == 3u) {
        // Light reflected by the opal onto the adjacent weave. Both the
        // centre and the 9 mm outer seat live in tailoring coordinates.
        let radial = v.thread - vec3f(113.55,1601.39,-127.9);
        let light = 1. / (1.+dot(radial,radial)/182.);
        rgb += vec3f(.08,.52,.33)*light*light;
        rgb *= vec3f(.955,1.01,1.015);
      }
      if paint.kind == 13u || (paint.pattern >= 5u && dye.r < .32) {
        rgb = max(.62*rgb, rgb + darkYarn(n,facing,paint.pattern));
        if paint.kind == 13u { rgb += vec3f(.021,.022,.028)*key*smoothstep(-.35,.73,-n.y); }
      }
    }
    case 15u,16u: {
      rgb = dye*ambient + vec3f(.035*rim + select(.016,.058,paint.kind == 15u)*sheen);
    }
    case 17u: {
      rgb = steel(n,dye,facing);
      if dye.g > .95 && dye.r-dye.b > .046 { rgb = dye*(.84+.16*ambient); }
      if dye.g < .53 { rgb = mix(dye*(.51+.29*ambient),rgb,.19); }
    }
    case 19u: {
      if dye.g < .92 {
        rgb = mix(steel(n,dye,facing),dye,.53)+vec3f(.001,.068,.062);
      } else {
        let r = length(v.thread.xy);
        // The curved glass face has a luminous core and a turquoise
        // perimeter. Integrate its emission separately from room reflections.
        let edge = smoothstep(.10,1.21,r);
        let opal = mix(vec3f(.919,1.036,1.043),vec3f(.334,.793,.803),edge);
        rgb = opal*(.984+.016*ambient) + vec3f(.16*sheen+.086*grazing);

      }
    }
    default: { rgb = dye*ambient + vec3f(.025*grazing+.065*sheen); }
  }
  rgb *= .79 + .21*smoothstep(.0005,.034,v.point.z);
  // Lower fill on surfaces facing away from the front light bank.
  let rear = smoothstep(-.48,.91,n.y);
  if paint.kind == 22u {
    rgb *= vec3f(.945,.965,.976)-vec3f(.156,.146,.14)*rear;
  }
  if paint.kind == 14u && paint.pattern == 6u {
    rgb *= vec3f(.882,.909,.906)-vec3f(.041,.039,.039)*rear;
  }
  if paint.kind == 14u && paint.pattern >= 1u && paint.pattern <= 4u {
    rgb *= vec3f(.972,.997,.985)-vec3f(.178,.126,.133)*rear;
  }

  rgb = studioFill(v,rgb,n,ambient,facing,forward,backlight);
  rgb = verticalFill(v,rgb,n,facing,forward);
  let alpha = sat(v.coverage);
  return vec4f(clamp(rgb,vec3f(0.),vec3f(1.))*alpha,alpha);
}

@fragment fn sapphire(v: Surface) -> @location(0) vec4f {
  let n = unit(v.normal);
  let grazing = 1.-sat(dot(n,scene.view.xyz));
  let shine = pow(sat(dot(reflect(-scene.view.xyz,n),scene.key.xyz)),18.);
  let alpha = .044+.073*shine+.105*pow(grazing,4.);
  return vec4f(vec3f(.91,.966,1.)*alpha,alpha);
}
`,be=`@group(1) @binding(0) var smoothFilter: sampler;
@group(1) @binding(1) var film: texture_2d<f32>;
@group(1) @binding(2) var depth: texture_depth_multisampled_2d;
@group(1) @binding(3) var blockers: texture_depth_2d;
@group(1) @binding(4) var illumination: texture_2d<f32>;

// A single depth sample guides the broad, filtered illumination. The
// multisample resolve preserves the coverage of all four colour samples.
fn depthAt(p: vec2i) -> f32 {
  return textureLoad(depth,clamp(p,vec2i(0),vec2i(scene.film.zw)-vec2i(1)),0);
}
fn pairGap(p: vec2i, offset: vec2i, z: f32) -> vec2f {
  return 8.*(vec2f(z)-vec2f(depthAt(p+offset),depthAt(p-offset)));
}
fn horizon(p: vec2i,z: f32) -> f32 {
  var valley = 0.;
  var axis = vec2f(.86803,.49652);
  let turn = mat2x2f(-.737369,.67549,-.67549,-.737369);
  for (var j = 0; j < 9; j++) {
    let u = (f32(j)+.45)/9.;
    let r = .0012+.022*u*u;
    // Opposing integer taps cancel the slope of an unoccluded plane.
    let d = vec2i(round(axis * vec2f(1.,-1.) * r * scene.film.zw/scene.film.xy));
    let gap = pairGap(p,d,z);
    let confidence = 1.-smoothstep(.019,.053,max(abs(gap.x),abs(gap.y)));
    valley += confidence*smoothstep(.00023+r*.074,.0016+r*.88,gap.x+gap.y);
    axis = turn*axis;
  }
  return sat(valley*.165);
}
fn castVisibility(ndc: vec3f) -> f32 {
  let uv = ndc.xy*vec2f(.5,-.5)+vec2f(.5);
  let edge = max(abs(uv.x-.5),abs(uv.y-.5));
  if edge >= .5 { return 0.; }
  let stepSize = scene.optics.y;
  let span = scene.optics.x;
  let width = max(1.5*stepSize,.0023/span);
  let bias = .00068+span*stepSize;
  let turn = mat2x2f(-.737369,.67549,-.67549,-.737369);
  let size = vec2i(textureDimensions(blockers));
  var axis = vec2f(.315,.949);
  var amount = 0.;
  for (var j = 0; j < 9; j++) {
    let offset = axis*vec2f(1.,-1.)*sqrt((.4+f32(j))/9.)*width;
    let pos = clamp(vec2i((uv+offset)*vec2f(size)),vec2i(0),size-vec2i(1));
    let gap = (ndc.z - textureLoad(blockers,pos,0))*8.;
    amount += smoothstep(bias,bias+.004,gap);
    axis = turn*axis;
  }
  return (1.-smoothstep(.39,.5,edge))*(amount/9.);
}

@fragment fn estimate(v: Quad) -> @location(0) vec4f {
  let p = vec2i(v.uv*scene.film.zw);
  let z = depthAt(p);
  if z >= .999995 { return vec4f(0.); }
  let plane = (v.uv-vec2f(.5))*scene.film.xy;
  let point = scene.focus.xyz + scene.right.xyz*plane.x - scene.up.xyz*plane.y
              + scene.view.xyz*(.5-z)*8.;
  let light = (scene.light*vec4f(point,1.)).xyz;
  let pigment = textureSampleLevel(film,smoothFilter,v.uv,0.);
  let energy = dot(pigment.rgb,vec3f(.34,.53,.13))/max(.2,pigment.a);
  return vec4f(castVisibility(light),horizon(p,z),energy,1.);
}

fn ridge(p: vec2i, d: vec2i, z: f32) -> f32 {
  let gap = pairGap(p,d,z);
  let confidence = 1.-smoothstep(.021,.046,max(abs(gap.x),abs(gap.y)));
  return confidence*smoothstep(.0011,.0041,gap.x+gap.y);
}
fn underfold(uv: vec2f) -> f32 {
  let p = vec2i(uv*scene.film.zw);
  let z = depthAt(p);
  let d = max(vec2i(1),vec2i(round(.0022*scene.film.zw/scene.film.xy)));
  let sides = max(ridge(p,vec2i(0,d.y),z),ridge(p,vec2i(d.x,0),z));
  let diagonal = max(ridge(p,d,z),ridge(p,vec2i(d.x,-d.y),z));
  return max(sides,diagonal);
}

fn floorContact(uv: vec2f) -> f32 {
  if scene.view.z < -.12 { return 0.; }
  var weight = 0.;
  for (var j = 0; j < 7; j++) {
    let delta = uv-scene.centre[j].xy;
    let c = scene.conic[j];
    let d = c.x*delta.x*delta.x + c.y*delta.x*delta.y + c.z*delta.y*delta.y;
    if d < 8. { weight += scene.centre[j].z*exp(-max(0.,d)); }
  }
  return min(.71,weight)*smoothstep(-.12,.006,scene.view.z);
}

@fragment fn present(v: Quad) -> @location(0) vec4f {
  let colour = textureSampleLevel(film,smoothFilter,v.uv,0.);
  var rgb = colour.rgb;
  if colour.a > .1 {
    let light = textureSampleLevel(illumination,smoothFilter,v.uv,0.);
    let factors = light.rg/max(.13,light.a);
    let skin = smoothstep(.46,.78,rgb.r)*smoothstep(.035,.17,rgb.r-rgb.b);
    let change = light.b/max(.1,light.a)-dot(rgb,vec3f(.34,.53,.13));
    let safe = skin*(1.-smoothstep(.075,.23,abs(change)))*smoothstep(.65,.98,colour.a);
    rgb += vec3f(.24,.136,.071)*safe*change;
    let shadow = mix(vec3f(.207),vec3f(.06,.113,.142),skin);
    let ambient = mix(vec3f(.253),vec3f(.126,.17,.194),skin);
    let enamel = smoothstep(.88,.985,rgb.r)*(1.-smoothstep(.11,.19,rgb.r-rgb.b));
    let darkTwill = smoothstep(.119,.206,rgb.b-rgb.r)*(1.-smoothstep(.57,.75,rgb.b));
    var fold = 0.;
    if darkTwill > .01 && factors.y > .021 {
      let broad = smoothstep(.092,.63,factors.y);
      let sharp = underfold(v.uv)*smoothstep(.021,.157,factors.y);
      let suit = smoothstep(.154,.235,rgb.b-rgb.r);
      fold = darkTwill*(.284*broad+.274*sharp)*(1.-.54*suit);
    }
    let loss = (factors.x*shadow+factors.y*ambient)*(1.-.56*enamel);
    rgb *= vec3f(1.) - min(vec3f(.89),loss + vec3f(fold));
  }
  var contact = 0.;
  if colour.a < 1. {
    contact = (1.-colour.a)*floorContact(vec2f(v.uv.x,1.-v.uv.y));
  }
  return vec4f(rgb+vec3f(.144,.109,.093)*contact,colour.a+contact);
}
`,ye=`@group(1) @binding(0) var taps: sampler;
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
`,N=4,F="rgba8unorm",I="depth24plus",_="depth32float",te={shaderLocation:0,offset:0,format:"float32x3"},xe={arrayStride:40,attributes:[te,{shaderLocation:1,offset:12,format:"float32x3"},{shaderLocation:2,offset:24,format:"float32x4"}]},we={arrayStride:56,attributes:[{shaderLocation:3,offset:0,format:"unorm8x4"},{shaderLocation:4,offset:4,format:"unorm8x4"},{shaderLocation:5,offset:8,format:"float32x3"},{shaderLocation:6,offset:20,format:"float32x3"},{shaderLocation:7,offset:32,format:"float32x3"},{shaderLocation:8,offset:44,format:"float32x3"}]},W={srcFactor:"one",dstFactor:"one-minus-src-alpha"},ze={color:W,alpha:W};function ke(r){const e=GPUShaderStage.FRAGMENT,s=GPUShaderStage.VERTEX|e,n=(l,a)=>r.createBindGroupLayout({label:l,entries:a}),t=l=>({binding:l,visibility:e,sampler:{}}),i=(l,a={})=>({binding:l,visibility:e,texture:a}),o={binding:0,visibility:s,buffer:{minBindingSize:4*ee}},d=i(2,{sampleType:"depth",multisampled:!0});return{frame:n("Camera and light",[o]),model:n("Skin and weave",[o,t(1),i(2),t(3),i(4,{viewDimension:"3d"})]),paint:n("Material parameters",[{binding:0,visibility:s,buffer:{minBindingSize:16,hasDynamicOffset:!0}}]),estimate:n("Shadow inputs",[t(0),i(1),d,i(3,{sampleType:"depth"})]),resolve:n("Compositing inputs",[t(0),i(1),d,i(4)]),taps:n("Softbox integration",[t(0),i(1)])}}function B(r,e,s,n){return r.createBindGroup({label:s,layout:e,entries:Object.entries(n).map(([t,i])=>({binding:Number(t),resource:i}))})}async function V(r,e,...s){const n=r.createShaderModule({label:e,code:s.join(`
`)});if(n.getCompilationInfo){const i=(await n.getCompilationInfo()).messages.filter(o=>o.type==="error");if(i.length)throw new Error(e+" "+i.map(o=>o.lineNum+" "+o.message).join(`
`))}return n}async function Se(r,e){const s=ke(r),[n,t,i]=await Promise.all([V(r,"Teacher",j,me,ve,ge),V(r,"Light field",j,be),V(r,"Diffusion",j,ye)]),o=(...c)=>r.createPipelineLayout({bindGroupLayouts:c}),d=o(s.model,s.paint),l=o(s.frame,s.taps),a=c=>r.createRenderPipelineAsync(c);function f(c,u,b=!1,y="shade"){const g={format:F};return b&&(g.blend=ze),a({label:c,layout:d,vertex:{module:n,entryPoint:"character",buffers:[xe,we]},fragment:{module:n,entryPoint:y,targets:[g]},primitive:{topology:"triangle-list",frontFace:"ccw",cullMode:u},depthStencil:{format:I,depthCompare:"less-equal",depthWriteEnabled:!b},multisample:{count:N}})}const m=(c,u,b,y=F)=>a({label:u,layout:b,vertex:{module:c,entryPoint:"screen"},fragment:{module:c,entryPoint:u,targets:[{format:y}]}}),p={shadow:a({label:"Shadow map",layout:o(s.frame),vertex:{module:n,entryPoint:"shadowVertex",buffers:[{arrayStride:40,attributes:[te]}]},primitive:{topology:"triangle-list"},depthStencil:{format:_,depthCompare:"less",depthWriteEnabled:!0}}),opaque:f("Opaque","none"),lining:f("Inside cheeks","back"),fine:f("Filtered fibres","back",!0),sapphire:f("Crystal","back",!0,"sapphire"),estimate:m(t,"estimate",o(s.frame,s.estimate)),horizontal:m(i,"horizontal",l),vertical:m(i,"vertical",l),mip:m(i,"mip",l),present:m(t,"present",o(s.frame,s.resolve),e)},v=await Promise.all(Object.values(p));return{...Object.fromEntries(Object.keys(p).map((c,u)=>[c,v[u]])),group:s}}function Pe(r){const s=r.createTexture({label:"Fibre field",dimension:"3d",size:[64,64,64],format:"r8unorm",mipLevelCount:7,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});let n=2410440990,t=new Uint8Array(64**3);for(let i=0;i<t.length;i++)n^=n<<13,n^=n>>>17,n^=n<<5,t[i]=n&255;for(let i=64,o=0;i>=1&&(r.queue.writeTexture({texture:s,mipLevel:o},t,{bytesPerRow:i,rowsPerImage:i},[i,i,i]),i!==1);i>>=1,o++){const d=new Uint8Array((i>>1)**3),l=i*i;let a=0;for(let f=0;f<i;f+=2)for(let m=0;m<i;m+=2)for(let h=0;h<i;h+=2){const p=h+m*i+f*l,v=p+l;d[a++]=t[p]+t[p+1]+t[p+i]+t[p+i+1]+t[v]+t[v+1]+t[v+i]+t[v+i+1]+4>>3}t=d}return s}class Me{image=null;version=0;constructor(e,s,n){this.device=e,this.programs=s,this.optics={buffer:n.uniform},this.scene=B(e,s.group.frame,"Frame",[this.optics]);const t={minFilter:"linear",magFilter:"linear"};this.soft=e.createSampler(t),this.anisotropic=e.createSampler({...t,mipmapFilter:"linear",maxAnisotropy:8}),this.repeat=e.createSampler({...t,mipmapFilter:"linear",addressModeU:"repeat",addressModeV:"repeat",addressModeW:"repeat"}),this.noise=Pe(e),this.weave=this.noise.createView(),this.setImage(null)}taps(e){return B(this.device,this.programs.group.taps,"Filter",[this.soft,e])}setImage(e){if(e===this.image&&this.atlas)return;const{device:s,programs:n}=this,t=e?.naturalWidth||e?.width||1,i=e?.naturalHeight||e?.height||1,o=1+Math.floor(Math.log2(Math.max(t,i))),d=s.createTexture({label:"Facial pigment",size:[t,i],format:F,mipLevelCount:o,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});try{if(e){s.queue.copyExternalImageToTexture({source:e,flipY:!0},{texture:d},[t,i]);const l=s.createCommandEncoder({label:"Skin mip chain"});let a=d.createView({baseMipLevel:0,mipLevelCount:1});for(let f=1;f<o;f++){const m=d.createView({baseMipLevel:f,mipLevelCount:1}),h=l.beginRenderPass({colorAttachments:[{view:m,loadOp:"clear",storeOp:"store"}]});h.setPipeline(n.mip),h.setBindGroup(0,this.scene),h.setBindGroup(1,this.taps(a)),h.draw(3),h.end(),a=m}s.queue.submit([l.finish()])}this.character=B(s,n.group.model,"Character light and colour",[this.optics,this.anisotropic,d.createView(),this.repeat,this.weave]),this.atlas?.destroy(),this.atlas=d,this.image=e,this.version++}catch(l){throw d.destroy(),l}}dispose(){this.atlas?.destroy(),this.noise.destroy()}}const Ae=new Set(["lash","brow","lid","mouth","tongue","teeth","iris","sclera"]),Q=56,D=r=>r<=0?0:r>=1?1:r*r*(3-2*r);function Te(r){const e=r.attributes.uv.array,s=r.attributes.position.array,n=r.index.array,t=[],i=3*Math.max(1,Math.floor(n.length/480));for(let o=0;o<n.length;o+=i){const d=n[o],l=n[o+1],a=Math.hypot(s[d*3]-s[l*3],s[d*3+1]-s[l*3+1],s[d*3+2]-s[l*3+2]),f=Math.hypot(e[d*2]-e[l*2],e[d*2+1]-e[l*2+1]);a>1e-6&&f>1e-7&&t.push(f/a)}return t.sort((o,d)=>o-d),t.length?3950/t[Math.floor(t.length*.64)]:0}function Y(r,e,s){const n=new Uint8Array(r),t=new Float32Array(r),i=e.color.array,o=e.lidColor.array,d=e.cloth.array,l=e.cut.array,a=e.stitch.array,f=e.uv.array,m=e.mask.array,h=e.position.array,p=s.area==="head";for(let v=0,c=0,u=0;v<m.length;v++,c+=3,u+=14){const b=4*u;if(n[b]=i[c],n[b+1]=i[c+1],n[b+2]=i[c+2],n[b+3]=255,n[b+4]=o[c],n[b+5]=o[c+1],n[b+6]=o[c+2],n[b+7]=255,t[u+2]=d[c],t[u+3]=d[c+1],t[u+4]=d[c+2],t[u+5]=l[c],t[u+6]=l[c+1],t[u+7]=l[c+2],t[u+8]=a[c],t[u+9]=a[c+1],t[u+10]=a[c+2],t[u+11]=f[v*2],t[u+12]=f[v*2+1],t[u+13]=m[v],p){const y=1.436+.018*D((Math.abs(h[c])-.016)/.03);t[u+7]=D((1.463-h[c+2])/.1),t[u+13]*=D((h[c+2]-y)/.015)}}}function Ue(r,e){const s=e.mesh.geometry,n=s.index.array,t=r.createBuffer({label:e.id+" topology",size:Math.ceil(n.byteLength/4)*4,usage:GPUBufferUsage.INDEX,mappedAtCreation:!0}),i=new n.constructor(t.getMappedRange(),0,n.length);let o=n.length;if(e.id==="p91"){const d=s.attributes.color.array,l=f=>d[f*3]===251&&d[f*3+1]===253&&d[f*3+2]===255;let a=n.length;o=0;for(let f=0;f<n.length;f+=3){const m=n[f],h=n[f+1],p=n[f+2],v=l(m)&&l(h)&&l(p),c=v?a-=3:o;i[c]=m,i[c+1]=h,i[c+2]=p,v||(o+=3)}}else i.set(n);return t.unmap(),{gpu:t,format:n.BYTES_PER_ELEMENT===2?"uint16":"uint32",solid:o,glass:n.length-o}}function H(r,e){r.setVertexBuffer(0,e.vertex,e.offset||0,e.count*e.stride)}class Le{gather=re();parts=[];layers=[];pending=!0;constructor(e,s,n,t){this.device=e,this.programs=s,this.textures=n,this.deformer=t,this.step=Math.max(16,e.limits.minUniformBufferOffsetAlignment),this.table=e.createBuffer({label:"Material table",size:256*this.step,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.paint=B(e,s.group.paint,"Surface",[{buffer:this.table,size:16}])}attach(e){const s=this.deformer.get(e);if(!s||s.stride!==40)throw new Error("角色 GPU 頂點結構不符。"+e.id);const{device:n}=this,{geometry:t}=e.mesh,i={attributes:{...t.attributes},setAttribute(p,v){this.attributes[p]=v}},o={id:e.id,area:e.area,mesh:{geometry:i}};e.id==="p64"&&(i.boundingBox=t.boundingBox,ae(i));const d=oe(o);this.gather(o);const l=le[e.area]??20,a=new Uint32Array([l,d,Number(s.fine),0]);e.area==="hand"&&(a[1]=e.side==="L"?40:0),l===14&&!d&&(new Float32Array(a.buffer)[3]=Te(t));const f=this.parts.length*this.step;if(f+16>this.table.size)throw new Error("角色材質數量超出上限。");n.queue.writeBuffer(this.table,f,a);const m=Ue(n,e),h={surface:e,state:s,offset:f,index:m,charts:i,casts:!s.fine&&!Ae.has(e.area),mode:s.fine?"fine":e.id==="p26"?"lining":"opaque",visible:!1,vertex:null,stitch:null};this.parts.push(h),l===1&&(this.head=e),this.pending=!0}upload(e){const{device:s}=this,n=e.charts.attributes;if(e.vertex){if(e.stitch!==n.stitch){const t=new ArrayBuffer(e.state.count*Q);Y(t,n,e.surface),s.queue.writeBuffer(e.vertex,0,t)}}else{const t=s.createBuffer({label:e.surface.id+" pigment",size:e.state.count*Q,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST,mappedAtCreation:!0});Y(t.getMappedRange(),n,e.surface),t.unmap(),e.vertex=t}e.stitch=n.stitch}prepare(){const{textures:e}=this,s=this.head?.map?.image||null;s!==e.image&&(e.setImage(s),this.pending=!0);let n=this.pending;this.hasHair=!1;for(const t of this.parts)this.pending&&this.upload(t),t.visible!==t.surface.mesh.visible&&(t.visible=t.surface.mesh.visible,n=!0),t.visible&&t.surface.area==="crown"&&(this.hasHair=!0);this.pending=!1,n&&this.record()}record(){const{device:e,programs:s,textures:n}=this,t=e.createRenderBundleEncoder({label:"Casters",colorFormats:[],depthStencilFormat:_}),i=e.createRenderBundleEncoder({label:"Character",colorFormats:[F],depthStencilFormat:I,sampleCount:N});t.setPipeline(s.shadow),t.setBindGroup(0,n.scene),i.setBindGroup(0,n.character);let o=0;const d=this.parts.filter(l=>l.visible);for(const l of d)l.casts&&(H(t,l.state),t.setIndexBuffer(l.index.gpu,l.index.format),t.drawIndexed(l.index.solid),o++);for(const l of["opaque","lining","fine","sapphire"]){i.setPipeline(s[l]);const a=l==="sapphire";for(const f of d)(a?!f.index.glass:f.mode!==l)||(H(i,f.state),i.setVertexBuffer(1,f.vertex),i.setIndexBuffer(f.index.gpu,f.index.format),i.setBindGroup(1,this.paint,[f.offset]),i.drawIndexed(a?f.index.glass:f.index.solid,1,a?f.index.solid:0),o++)}this.shadow=[t.finish()],this.model=[i.finish()],this.draws=o}dispose(){for(const e of this.parts)e.index.gpu.destroy(),e.vertex?.destroy();this.parts.length=0,this.shadow=this.model=null,this.table.destroy()}}const C=(r,e="store")=>({view:r,loadOp:"clear",clearValue:[0,0,0,0],storeOp:e}),X=r=>({view:r,depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"store"}),K=()=>GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING;function G(r,e,s,n,t){const i=r.beginRenderPass(e);i.setPipeline(s),i.setBindGroup(0,n),i.setBindGroup(1,t),i.draw(3),i.end()}class Be{w=0;h=0;allocated=[];constructor(e,s,n,t){this.device=e,this.programs=s,this.textures=n,this.shadowSize=t,this.shadowMap=e.createTexture({label:"Softbox depth",format:_,size:[t,t],usage:K()}),this.shadow=this.shadowMap.createView(),this.shadowPass={label:"Cast",colorAttachments:[],depthStencilAttachment:X(this.shadow)}}view(e,s,n,t=F,i=1,o=!1){const d=this.device.createTexture({label:e,format:t,size:[s,n],sampleCount:i,usage:o?GPUTextureUsage.RENDER_ATTACHMENT:K()});return this.allocated.push(d),d.createView()}free(){for(const e of this.allocated)e.destroy();this.allocated.length=0}resize(e,s,n){this.screenW=e,this.screenH=s;const t=Math.max(1,Math.round(e*n)),i=Math.max(1,Math.round(s*n));if(t===this.w&&i===this.h)return;this.free(),this.w=t,this.h=i;const{device:o,programs:d,textures:l}=this;this.lw=Math.ceil(.38*t),this.lh=Math.ceil(.38*i);const a=this.view("Film",t,i),f=this.view("Edge samples",t,i,F,N,!0),m=this.view("Camera depth",t,i,I,N),h=this.view("Illumination",this.lw,this.lh),p=this.view("Diffusion",this.lw,this.lh);this.scenePass={label:"Surface",depthStencilAttachment:X(m),colorAttachments:[{...C(f,"discard"),resolveTarget:a}]},this.estimate=B(o,d.group.estimate,"Incident light",[l.soft,a,m,this.shadow]),this.resolve=B(o,d.group.resolve,"Composite",{0:l.soft,1:a,2:m,4:h}),this.lightPass={label:"Illumination",colorAttachments:[C(h)]},this.workPass={label:"Diffusion",colorAttachments:[C(p)]},this.along=l.taps(h),this.across=l.taps(p),this.screenPass={label:"Presentation",colorAttachments:[C(null)]}}encode(e,s,n,t){const{programs:i,textures:o}=this;this.shadowPass.timestampWrites=t?.shadow;const d=e.beginRenderPass(this.shadowPass);d.executeBundles(s.shadow),d.end();const l=e.beginRenderPass(this.scenePass);l.executeBundles(s.model),l.end(),G(e,this.lightPass,i.estimate,o.scene,this.estimate),G(e,this.workPass,i.horizontal,o.scene,this.along),G(e,this.lightPass,i.vertical,o.scene,this.across),this.screenPass.colorAttachments[0].view=n,this.screenPass.timestampWrites=t?.present,G(e,this.screenPass,i.present,o.scene,this.resolve),this.screenPass.colorAttachments[0].view=null}dispose(){this.free(),this.shadowMap.destroy()}}const Z=[1,.875,.75,.625,.5],Fe=r=>r==="detail"?"detail":"auto",$=230;class qe{band=0;scale=1;lastMotion=-1/0;changed=-1/0;warm=0;cool=0;dirty=!0;constructor(e,s){this.stats=s,this.set(e)}set(e){this.mode=Fe(e),this.stats.quality=this.mode,this.dirty=!0,this.warm=this.cool=0}needsRender(){return this.dirty||this.scale<1&&performance.now()-this.lastMotion>=$}choose(e){const s=performance.now();e&&(this.lastMotion=s);const n=s-this.lastMotion>=$;return this.scale=this.mode==="detail"||n?1:Z[this.band],this.dirty=!1,this.stats.scale=this.scale,this.scale}observe(e,s,n,t,i){if(!(e>.02&&e<500))return;const o=this.stats;if(o.gpuMs=o.gpuMs?.72*o.gpuMs+.28*e:e,!n||this.mode==="detail"||t!==this.band)return;const l=e>(i?13.1:19)&&(i||s>.0185),a=e<(i?8.3:12)&&s<.019;this.warm=l?this.warm+1:Math.max(0,this.warm-1),this.cool=a?this.cool+1:0;const f=performance.now();if(this.warm>=3&&this.band<Z.length-1&&f-this.changed>350)this.band+=1;else if(this.cool>=9&&this.band>0&&f-this.changed>1200)this.band-=1;else return;this.changed=f,this.warm=this.cool=0}}class Ee{busy=!1;disposed=!1;next=0;constructor(e,s,n){if(this.device=e,this.quality=s,this.stats=n,n.timer="completion",!e.features.has("timestamp-query"))return;this.queries=e.createQuerySet({type:"timestamp",count:6,label:"Frame cost"});const t=i=>({querySet:this.queries,beginningOfPassWriteIndex:i,endOfPassWriteIndex:i+1});this.stamps={pose:t(0),shadow:t(2),present:t(4)},this.resolve=e.createBuffer({label:"Frame timing",size:48,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}),this.read=e.createBuffer({label:"Frame timing readback",size:48,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),n.timer="timestamp"}begin(e,s){const n=performance.now();return this.busy||n<this.next?null:(this.next=n+(e?62:285),{now:n,delta:s,moving:e,band:this.quality.band,stamps:this.stamps})}finish(e,s,n){s?.stamps&&(s.count=n?6:4,e.resolveQuerySet(this.queries,6-s.count,s.count,this.resolve,0),e.copyBufferToBuffer(this.resolve,0,this.read,0,s.count*8))}async measure(e){if(e){this.busy=!0;try{let s;if(e.stamps){if(await this.read.mapAsync(GPUMapMode.READ),this.disposed)return;try{const n=new BigUint64Array(this.read.getMappedRange());s=Number(n[e.count-1]-n[0])/1e6,this.stats.computeMs=e.count===6?Number(n[1]-n[0])/1e6:0}finally{this.read.unmap()}}else await this.device.queue.onSubmittedWorkDone(),s=performance.now()-e.now;this.disposed||this.quality.observe(s,e.delta,e.moving,e.band,!!e.stamps)}catch{this.stamps=null,this.stats.timer="completion"}finally{this.busy=!1}}}dispose(){this.disposed=!0,this.queries?.destroy(),this.resolve?.destroy(),this.read?.destroy()}}async function Re(r,{device:e,deformer:s,quality:n="auto"}){let t,i,o,d,l,a,f=!1,m=1,h=1,p=0,v=0,c=1;const u=window.matchMedia("(pointer: coarse)").matches,b=u?25e5:75e5,y=Math.min(6144,e.limits.maxTextureDimension2D),g=navigator.gpu.getPreferredCanvasFormat(),k={frames:0,draws:0,width:0,height:0,computeMs:0,gpuMs:0},w=new qe(n,k);function T(){f||(f=!0,t?.unconfigure(),a?.dispose(),d?.dispose(),l?.dispose(),o?.dispose(),i?.dispose())}function M(x,z,S=1){if(f||x<1||z<1)return;p=x,v=z,c=S;const P=Math.min(3,Math.max(2,S,window.devicePixelRatio||1)),L=w.mode==="detail"?3:P,U=Math.min(L,Math.sqrt(b/(x*z)),y/Math.max(x,z)),A=Math.max(1,Math.round(x*U)),q=Math.max(1,Math.round(z*U));A===r.width&&q===r.height&&m===A&&h===q||(m=r.width=A,h=r.height=q,w.dirty=!0)}try{e.pushErrorScope("validation");let x;try{const z=await Se(e,g);i=new pe(e),o=new Me(e,z,i),d=new Le(e,z,o,s),l=new Be(e,z,o,u?1024:1536),a=new Ee(e,w,k)}finally{x=await e.popErrorScope()}if(x)throw new Error(x.message);if(t=r.getContext("webgpu"),!t)throw new Error("無法啟用 WebGPU 畫布。");t.configure({device:e,format:g,alphaMode:"premultiplied"}),M(r.clientWidth||r.width,r.clientHeight||r.height)}catch(x){throw T(),x}return{stats:k,resize:M,dispose:T,setQuality(x){w.set(x),M(p,v,c)},needsRender(){return!f&&w.needsRender()},attach(x){f||(d.attach(x),w.dirty=!0)},draw(x,z,S,P=0,L=!1){if(f)return;d.prepare(),l.resize(m,h,w.choose(L)),i.write(e.queue,x,z,S,l,d.hasHair,l.shadowSize,!!o.image);const U=a.begin(L,P),A=e.createCommandEncoder({label:"Teacher Studio"}),q=s.encode(A,U?.stamps?.pose);l.encode(A,d,t.getCurrentTexture().createView(),U?.stamps),a.finish(A,U,q),e.queue.submit([A.finish()]),a.measure(U),k.frames++,k.draws=d.draws+4,k.width=l.w,k.height=l.h}}}async function Ce(){const r=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(!r||r.info?.isFallbackAdapter||r.isFallbackAdapter)throw Error("沒有可用的硬體介面");const e=r.features.has("timestamp-query")?["timestamp-query"]:[];return r.requestDevice({label:"Teacher Studio",requiredFeatures:e})}async function De(r,e){const s=new ce;let n,t,i,o,d=null,l=!1,a=!1,f=0,m=!1;function h(c){l||d||(d=c,a&&e.onLost?.(c))}function p(){l||(l=!0,f++,i?.dispose(),o?.dispose(),t?.dispose(),n?.destroy())}function v(c,u,b=1){l||c<1||u<1||(s.resize(c,u),i.resize(c,u,b))}try{if(n=await Ce(),n.lost.then(({reason:c,message:u})=>h(Error(u||"GPU "+c))),n.addEventListener("uncapturederror",c=>{c.preventDefault(),h(c.error)}),t=await de(n),i=await Re(r,{device:n,deformer:t,onError:h,quality:e.quality}),o=await fe({...e,deformer:t},c=>i.attach(c)),e.initialActor&&s.setActor(e.initialActor),v(r.clientWidth||r.width,r.clientHeight||r.height,window.devicePixelRatio),d)throw d;r.dataset.engine="WebGPU",a=!0}catch(c){throw p(),c}return{get controls(){return o?.controls},get tongueSection(){return o?.tongueSection},get lipSection(){return o?.lipSection},resize:v,dispose:p,stats:i.stats,geometryStats:t.stats,setCamera(c){s.setCamera(c)},setQuality(c){i.setQuality?.(c),s.dirty=!0},async setActor(c){const u=++f;try{if(await o.setActor(c),l||u!==f)return;s.setActor(c),m=!0}catch(b){if(!l&&u===f)throw b}},blink(c="LR"){l||(o.blink(c),s.dirty=!0)},render(c,u,b,y){if(!(l||d))try{const g=o.update(c,u,b,y);if(!g||!g.moved&&!s.dirty&&!i.needsRender())return;const k=m||s.dirty||g.motionChanged;s.fit(o.surfaces,g),i.draw(s,g,o.surfaces,b,k),m=!1}catch(g){h(g)}}}}export{De as createDirect};
