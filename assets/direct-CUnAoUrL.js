import{V as F}from"./three-DUO6vBN-.js";import{f as ee,n as te,p as ne,l as ie,b as re,F as se,c as ae}from"./actor-C4zIlVs-.js";import{c as oe}from"./deform-ShBV04Pu.js";import"./index-CjsLpuUf.js";const V=`struct Frame {
  camera: mat4x4f,
  light: mat4x4f,
  right: vec4f,
  up: vec4f,
  view: vec4f,
  focus: vec4f,
  key: vec4f,
  fill: vec4f,
  rim: vec4f,
  head: vec4f,
  left: vec4f,
  crown: vec4f,
  action: vec4f,   // blink L / R, funnel, groom
  film: vec4f,     // horizontal and vertical spans in metres, film resolution
  size: vec4f,     // canvas and illumination resolutions
  optics: vec4f,   // light span, shadow texel, filter footprint, diffusion
  centre: array<vec4f, 7>,
  conic: array<vec4f, 7>,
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
`,le=`struct Paint {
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
  return Surface(clip, v.point, v.normal, v.colour.xyz, v.lid.xyz - v.colour.xyz,
      v.thread, v.cut, v.stitch, v.chart, coverage);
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
`,ce=`// Integrate the triangular raglan seam profile across the raster footprint.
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
`,fe=`// Pigments in the exported buffers and skin bake are display-referred sRGB.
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
  let stem = select(0.,sat(v.cut.z),paint.kind == 1u);
  let neck = smoothstep(.29,.8,stem);
  let baked = smoothstep(.652,.824,pigment.g);
  // The warm local pigment is sampled in bind space. Remove its
  // baked neck bounce before evaluating current direct illumination.
  let throatTone = smoothstep(.012,.28,stem) * (1.-.34*smoothstep(.54,.94,stem));
  pigment = mix(pigment,vec3f(.933,.697,.554),throatTone*(.02+.90*baked));
  let scatter = select(.088,.145,paint.kind == 2u);
  let glow = vec3f(.8,.48,.31)*(scatter*rim+.033*grazing);
  let bright = select(.64,.46,paint.kind == 1u);
  var rgb = pigment*mix(1.029-.015*neck,ambient,bright) + glow*(1.-.55*neck);
  let glint = select(.027-.018*neck,.167,paint.kind == 4u);
  rgb += vec3f(1.,.90,.81)*glint*sheen;
  if paint.kind == 1u {
    let rose = smoothstep(.3,.39,1.-pigment.g/max(.1,pigment.r));
    let lip = max(.49*v.stitch.z,rose*bell(v.chart.x,.54,.134)*bell(v.chart.y,.244,.049));
    rgb += vec3f(1.,.92,.91)*lip*(.124*pow(specular,69.)+.026*sheen);
    rgb += vec3f(.04,.021,.016)*lip;
    rgb += vec3f(.0,.008,.016)*(1.-neck);
    rgb += vec3f(.026,.039,.044)*sat(-n.z)*(1.-neck);
    // Restore the broad frontal fill without lifting shadows below the jaw.
    let plane = smoothstep(.035,.078,depth)*smoothstep(-.081,-.009,level);
    rgb += pigment*vec3f(.026,.021,.012)*plane;
    let lateral = smoothstep(.025,.059,abs(x));
    let hollow = 1.-.84*smoothstep(.017,.058,depth)+.44*(1.-smoothstep(-.035,-.002,depth));
    let jaw = lateral*hollow*(1.-smoothstep(-.047,.006,level))*smoothstep(-.13,-.105,level);
    rgb *= vec3f(1.) - jaw*smoothstep(.12,.91,abs(dot(n,scene.left.xyz)))*vec3f(.145,.132,.117);
  }
  if paint.kind <= 2u {
    let earLight = sign(x)*dot(scene.key.xyz,scene.left.xyz);
    let shade = .287 - .222*smoothstep(.43,.82,earLight);
    let canopy = scene.action.w*v.stitch.x*select(shade,.092,paint.kind == 1u);
    rgb *= vec3f(1.) - vec3f(1.,.868,.717)*canopy;
    let cheek = max(smoothstep(.021,.058,abs(x)),smoothstep(-.005,.049,depth));
    let opening = smoothstep(-.071,-.011,depth)*cheek;
    let edge = smoothstep(.16,.85,abs(dot(n,scene.right.xyz)));
    let bounce = select(opening*(.072+.101*edge),.066,paint.kind == 2u);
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
    if paint.kind == 2u { rgb *= vec3f(.985,.983,.985); }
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
  if paint.kind == 1u {
    let faceLight = 1.-smoothstep(.21,.62,-n.z)*backlight;
    let falloff = faceLight*(1.-smoothstep(.09,.51,v.cut.z));
    let cool = .48*deficit + .094*n.z - .087*n.z*n.z - .032*slope;
    bank = falloff*(cool + .036*n.x + .052*diagonal - .017*edge - .008);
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
  if paint.kind == 3u || paint.kind == 4u {
    // At floor level the warm return is weaker than at the raised palm.
    let high = smoothstep(.19,1.23,v.point.z);
    let fill = .95*deficit + .056*n.y + .11*n.z - .117*slope - .085*edge;
    bank = fill + mix(-.026,.104,high) - .042*diagonal - .065*n.z*n.z;
    rgb *= mix(vec3f(.991,.994,1.017),vec3f(1.014,1.,1.),high);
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
  if paint.kind == 3u || paint.kind == 4u {
    let reach = smoothstep(.25,1.35,v.point.z);
    answer *= 1. + sky*(.036*(1.-reach)-.112*reach*max(0.,n.z));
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
  let normal = select(face,unit(v.normal),dot(v.normal,v.normal)>1.e-16);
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
    case 1u,2u,3u,4u: {
      rgb = skin(v,n,ambient,rim,grazing,sheen,specular,roundLip,backlight);
    }
    case 5u: { rgb = dye*(.898+.102*ambient) + vec3f(.02*grazing); }
    case 6u: { rgb = cornea(v,n,facing); }
    case 7u,8u: { rgb = dye*(.83+.17*ambient); }
    case 9u: { rgb = dye*vec3f(1.014,.97,.978)*(.974+.026*ambient) + vec3f(.014*sheen); }
    case 10u: {
      let tone = mix(vec3f(.56,.231,.33),vec3f(1.08,1.045,1.11),roundLip);
      rgb = dye*tone*(.65+.35*ambient);
    }
    case 21u: {
      let tone = mix(vec3f(2.12,1.92,2.13),vec3f(1.12,1.07,1.1),roundLip);
      rgb = dye*tone*(.82+.18*ambient) + vec3f(.066,.044,.048)*sheen;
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
  if paint.kind == 3u || paint.kind == 4u {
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
`,de=`@group(1) @binding(0) var smoothFilter: sampler;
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
`,he=`@group(1) @binding(0) var taps: sampler;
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
`,C=4,B="rgba8unorm",I="depth24plus",_="depth32float",Z={shaderLocation:0,offset:0,format:"float32x3"},ue={arrayStride:40,attributes:[Z,{shaderLocation:1,offset:12,format:"float32x3"},{shaderLocation:2,offset:24,format:"float32x4"}]},pe={arrayStride:56,attributes:[{shaderLocation:3,offset:0,format:"unorm8x4"},{shaderLocation:4,offset:4,format:"unorm8x4"},{shaderLocation:5,offset:8,format:"float32x3"},{shaderLocation:6,offset:20,format:"float32x3"},{shaderLocation:7,offset:32,format:"float32x3"},{shaderLocation:8,offset:44,format:"float32x3"}]},O={srcFactor:"one",dstFactor:"one-minus-src-alpha"},me={color:O,alpha:O};function ve(s){const e=GPUShaderStage.FRAGMENT,r=GPUShaderStage.VERTEX|e,n=(o,l)=>s.createBindGroupLayout({label:o,entries:l}),t=o=>({binding:o,visibility:e,sampler:{}}),i=(o,l={})=>({binding:o,visibility:e,texture:l}),a={binding:0,visibility:r,buffer:{minBindingSize:576}},d=i(2,{sampleType:"depth",multisampled:!0});return{frame:n("Camera and light",[a]),model:n("Skin and weave",[a,t(1),i(2),t(3),i(4,{viewDimension:"3d"})]),paint:n("Material parameters",[{binding:0,visibility:r,buffer:{minBindingSize:16,hasDynamicOffset:!0}}]),estimate:n("Shadow inputs",[t(0),i(1),d,i(3,{sampleType:"depth"})]),resolve:n("Compositing inputs",[t(0),i(1),d,i(4)]),taps:n("Softbox integration",[t(0),i(1)])}}function U(s,e,r,n){return s.createBindGroup({label:r,layout:e,entries:Object.entries(n).map(([t,i])=>({binding:Number(t),resource:i}))})}async function D(s,e,...r){const n=s.createShaderModule({label:e,code:r.join(`
`)});if(n.getCompilationInfo){const i=(await n.getCompilationInfo()).messages.filter(a=>a.type==="error");if(i.length)throw new Error(e+" "+i.map(a=>a.lineNum+" "+a.message).join(`
`))}return n}async function ge(s,e){const r=ve(s),[n,t,i]=await Promise.all([D(s,"Teacher",V,le,ce,fe),D(s,"Light field",V,de),D(s,"Diffusion",V,he)]),a=(...c)=>s.createPipelineLayout({bindGroupLayouts:c}),d=a(r.model,r.paint),o=a(r.frame,r.taps),l=c=>s.createRenderPipelineAsync(c);function f(c,u,g=!1,b="shade"){const y={format:B};return g&&(y.blend=me),l({label:c,layout:d,vertex:{module:n,entryPoint:"character",buffers:[ue,pe]},fragment:{module:n,entryPoint:b,targets:[y]},primitive:{topology:"triangle-list",frontFace:"ccw",cullMode:u},depthStencil:{format:I,depthCompare:"less-equal",depthWriteEnabled:!g},multisample:{count:C}})}const m=(c,u,g,b=B)=>l({label:u,layout:g,vertex:{module:c,entryPoint:"screen"},fragment:{module:c,entryPoint:u,targets:[{format:b}]}}),p={shadow:l({label:"Shadow map",layout:a(r.frame),vertex:{module:n,entryPoint:"shadowVertex",buffers:[{arrayStride:40,attributes:[Z]}]},primitive:{topology:"triangle-list"},depthStencil:{format:_,depthCompare:"less",depthWriteEnabled:!0}}),opaque:f("Opaque","none"),lining:f("Inside cheeks","back"),fine:f("Filtered fibres","back",!0),sapphire:f("Crystal","back",!0,"sapphire"),estimate:m(t,"estimate",a(r.frame,r.estimate)),horizontal:m(i,"horizontal",o),vertical:m(i,"vertical",o),mip:m(i,"mip",o),present:m(t,"present",a(r.frame,r.resolve),e)},v=await Promise.all(Object.values(p));return{...Object.fromEntries(Object.keys(p).map((c,u)=>[c,v[u]])),group:r}}function W(s,e,r,n,t,i,a,d){const o=2/a,l=2/d,f=-1/(ee-te);s[e]=n.x*o,s[e+1]=t.x*l,s[e+2]=i.x*f,s[e+4]=n.y*o,s[e+5]=t.y*l,s[e+6]=i.y*f,s[e+8]=n.z*o,s[e+9]=t.z*l,s[e+10]=i.z*f,s[e+12]=-r.dot(n)*o,s[e+13]=-r.dot(t)*l,s[e+14]=.5-r.dot(i)*f,s[e+15]=1}function be(s,e,r){let n=1/0;for(const{area:t,side:i,mesh:a}of s)!a.visible||e!==i||t!=="sole"&&t!=="shoe"||a.geometry.boundingBox&&(n=Math.min(n,a.geometry.boundingBox.min.z));return Number.isFinite(n)?n:r.z-.1}function E(s,e,r,n,t,i,a,d,o,l,f){const{right:m,up:h,target:p,width:v,height:c}=r,u=88+e*4,g=116+e*4;s[u]=.5+((n-p.x)*m.x+(t-p.y)*m.y)/v,s[u+1]=.5+((n-p.x)*h.x+(t-p.y)*h.y-p.z*h.z)/c,s[u+2]=f;const b=(i*m.x+a*m.y)*d,y=(i*h.x+a*h.y)*d,S=(i*m.y-a*m.x)*o,w=(i*h.y-a*h.x)*o,T=l*l+.57*(c/s[79])**2,P=(b*b+S*S+T)/(v*v),x=(y*y+w*w+T)/(c*c),z=(b*y+S*w)/(v*c),k=Math.max(1e-16,P*x-z*z);s[g]=.5*x/k,s[g+1]=-z/k,s[g+2]=.5*P/k}function ye(s,e,r,n){let t=0,i=0,a=0,d=0;for(const h of["L","R"]){const p=r["foot."+h],v=r["toe."+h],c=v.x-p.x,u=v.y-p.y,g=Math.max(.001,Math.hypot(c,u)),b=c/g,y=u/g,S=Math.max(0,be(n,h,p)),w=Math.exp(-Math.min(.8,S)*65);E(s,d++,e,p.x-.018*b,p.y-.018*y,b,y,.035,.025,.0035,w*.54),E(s,d++,e,p.x+.121*b,p.y+.121*y,b,y,.051,.035,.0033,w*.56),E(s,d++,e,p.x+.064*b,p.y+.064*y,b,y,.122,.066,.015,w*.192),i+=w*(p.x+.058*b),a+=w*(p.y+.058*y),t+=w}const o=r["foot.L"],l=r["foot.R"],f=Math.min(.58,.29+Math.hypot(o.x-l.x,o.y-l.y)*.16),m=1/Math.max(1e-4,t);E(s,6,e,i*m,a*m,1,0,f,.195,.044,Math.min(.142,t*.141))}class xe{data=new Float32Array(144);key=new F;vector=new F;origin=new F;right=new F;up=new F;constructor(e){this.uniform=e.createBuffer({label:"Optics",size:this.data.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})}write(e,r,n,t,i,a,d,o){const{data:l,key:f,vector:m,origin:h}=this,{right:p,up:v,target:c,towards:u,width:g,height:b}=r,{points:y}=n,{w:S,h:w,screenW:T,screenH:P,lw:x,lh:z}=i;W(l,0,c,p,v,u,g,b),p.toArray(l,32),v.toArray(l,36),u.toArray(l,40),c.toArray(l,44),f.set(0,0,.15).addScaledVector(p,.49).addScaledVector(v,.48).addScaledVector(u,1.03).normalize().toArray(l,48),m.set(0,0,.07).addScaledVector(p,-.68).addScaledVector(v,.24).addScaledVector(u,.58).normalize().toArray(l,52),m.set(0,0,.12).addScaledVector(p,.67).addScaledVector(v,.49).addScaledVector(u,-.37).normalize().toArray(l,56),y.head.toArray(l,60),l[63]=Number(o),m.crossVectors(y.up,y.forward).normalize().toArray(l,64),y.up.toArray(l,68);let k;switch(r.view.focus){case"head":h.copy(y.head),k=.85;break;case"bust":h.copy(y.head).addScaledVector(v,-.28),k=1.49;break;case"hand.L":case"hand.R":h.copy(y[r.view.focus]),k=.72;break;default:h.copy(y.head).lerp(y["foot.L"],.25).lerp(y["foot.R"],.25),k=2.76}this.right.crossVectors(v,f).normalize(),this.up.crossVectors(f,this.right),W(l,16,h,this.right,this.up,f,k,k),l[72]=n.blinkL,l[73]=n.blinkR,l[74]=n.funnel??0,l[75]=Number(a),l[76]=g,l[77]=b,l[78]=S,l[79]=w,l[80]=T,l[81]=P,l[82]=x,l[83]=z,l[84]=k,l[85]=1/d,l[86]=.88*b/w,l[87]=Math.max(.96,Math.min(2.7,.00245*z/b)),ye(l,r,y,t),e.writeBuffer(this.uniform,0,l)}dispose(){this.uniform.destroy()}}function we(s){const r=s.createTexture({label:"Fibre field",dimension:"3d",size:[64,64,64],format:"r8unorm",mipLevelCount:7,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});let n=2410440990,t=new Uint8Array(64**3);for(let i=0;i<t.length;i++)n^=n<<13,n^=n>>>17,n^=n<<5,t[i]=n&255;for(let i=64,a=0;i>=1&&(s.queue.writeTexture({texture:r,mipLevel:a},t,{bytesPerRow:i,rowsPerImage:i},[i,i,i]),i!==1);i>>=1,a++){const d=new Uint8Array((i>>1)**3),o=i*i;let l=0;for(let f=0;f<i;f+=2)for(let m=0;m<i;m+=2)for(let h=0;h<i;h+=2){const p=h+m*i+f*o,v=p+o;d[l++]=t[p]+t[p+1]+t[p+i]+t[p+i+1]+t[v]+t[v+1]+t[v+i]+t[v+i+1]+4>>3}t=d}return r}class ze{image=null;version=0;constructor(e,r,n){this.device=e,this.programs=r,this.optics={buffer:n.uniform},this.scene=U(e,r.group.frame,"Frame",[this.optics]);const t={minFilter:"linear",magFilter:"linear"};this.soft=e.createSampler(t),this.anisotropic=e.createSampler({...t,mipmapFilter:"linear",maxAnisotropy:8}),this.repeat=e.createSampler({...t,mipmapFilter:"linear",addressModeU:"repeat",addressModeV:"repeat",addressModeW:"repeat"}),this.noise=we(e),this.weave=this.noise.createView(),this.setImage(null)}taps(e){return U(this.device,this.programs.group.taps,"Filter",[this.soft,e])}setImage(e){if(e===this.image&&this.atlas)return;const{device:r,programs:n}=this,t=e?.naturalWidth||e?.width||1,i=e?.naturalHeight||e?.height||1,a=1+Math.floor(Math.log2(Math.max(t,i))),d=r.createTexture({label:"Facial pigment",size:[t,i],format:B,mipLevelCount:a,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});try{if(e){r.queue.copyExternalImageToTexture({source:e,flipY:!0},{texture:d},[t,i]);const o=r.createCommandEncoder({label:"Skin mip chain"});let l=d.createView({baseMipLevel:0,mipLevelCount:1});for(let f=1;f<a;f++){const m=d.createView({baseMipLevel:f,mipLevelCount:1}),h=o.beginRenderPass({colorAttachments:[{view:m,loadOp:"clear",storeOp:"store"}]});h.setPipeline(n.mip),h.setBindGroup(0,this.scene),h.setBindGroup(1,this.taps(l)),h.draw(3),h.end(),l=m}r.queue.submit([o.finish()])}this.character=U(r,n.group.model,"Character light and colour",[this.optics,this.anisotropic,d.createView(),this.repeat,this.weave]),this.atlas?.destroy(),this.atlas=d,this.image=e,this.version++}catch(o){throw d.destroy(),o}}dispose(){this.atlas?.destroy(),this.noise.destroy()}}const ke={head:1,ear:2,hand:3,foot:3,nail:4,sclera:5,iris:6,lash:7,brow:7,lid:8,teeth:9,tongue:21,mouth:10,crown:11,fringe:11,ponytail:11,tie:12,yoga:13,coat:14,pants:14,top:14,lining:14,form:14,shoe:15,sole:16,watch:17,button:18,pin:19,detail:20},Se=new Set(["lash","brow","lid","mouth","tongue","teeth","iris","sclera"]),Q=56,j=s=>s<=0?0:s>=1?1:s*s*(3-2*s);function Pe(s){const e=s.attributes.uv.array,r=s.attributes.position.array,n=s.index.array,t=[],i=3*Math.max(1,Math.floor(n.length/480));for(let a=0;a<n.length;a+=i){const d=n[a],o=n[a+1],l=Math.hypot(r[d*3]-r[o*3],r[d*3+1]-r[o*3+1],r[d*3+2]-r[o*3+2]),f=Math.hypot(e[d*2]-e[o*2],e[d*2+1]-e[o*2+1]);l>1e-6&&f>1e-7&&t.push(f/l)}return t.sort((a,d)=>a-d),t.length?3950/t[Math.floor(t.length*.64)]:0}function Y(s,e,r){const n=new Uint8Array(s),t=new Float32Array(s),i=e.color.array,a=e.lidColor.array,d=e.cloth.array,o=e.cut.array,l=e.stitch.array,f=e.uv.array,m=e.mask.array,h=e.position.array,p=r.area==="head";for(let v=0,c=0,u=0;v<m.length;v++,c+=3,u+=14){const g=4*u;if(n[g]=i[c],n[g+1]=i[c+1],n[g+2]=i[c+2],n[g+3]=255,n[g+4]=a[c],n[g+5]=a[c+1],n[g+6]=a[c+2],n[g+7]=255,t[u+2]=d[c],t[u+3]=d[c+1],t[u+4]=d[c+2],t[u+5]=o[c],t[u+6]=o[c+1],t[u+7]=o[c+2],t[u+8]=l[c],t[u+9]=l[c+1],t[u+10]=l[c+2],t[u+11]=f[v*2],t[u+12]=f[v*2+1],t[u+13]=m[v],p){const b=1.436+.018*j((Math.abs(h[c])-.016)/.03);t[u+7]=j((1.463-h[c+2])/.1),t[u+13]*=j((h[c+2]-b)/.015)}}}function Me(s,e){const r=e.mesh.geometry,n=r.index.array,t=s.createBuffer({label:e.id+" topology",size:Math.ceil(n.byteLength/4)*4,usage:GPUBufferUsage.INDEX,mappedAtCreation:!0}),i=new n.constructor(t.getMappedRange(),0,n.length);let a=n.length;if(e.id==="p91"){const d=r.attributes.color.array,o=f=>d[f*3]===251&&d[f*3+1]===253&&d[f*3+2]===255;let l=n.length;a=0;for(let f=0;f<n.length;f+=3){const m=n[f],h=n[f+1],p=n[f+2],v=o(m)&&o(h)&&o(p),c=v?l-=3:a;i[c]=m,i[c+1]=h,i[c+2]=p,v||(a+=3)}}else i.set(n);return t.unmap(),{gpu:t,format:n.BYTES_PER_ELEMENT===2?"uint16":"uint32",solid:a,glass:n.length-a}}function H(s,e){s.setVertexBuffer(0,e.vertex,e.offset||0,e.count*e.stride)}class Te{gather=ne();parts=[];layers=[];pending=!0;constructor(e,r,n,t){this.device=e,this.programs=r,this.textures=n,this.deformer=t,this.step=Math.max(16,e.limits.minUniformBufferOffsetAlignment),this.table=e.createBuffer({label:"Material table",size:256*this.step,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.paint=U(e,r.group.paint,"Surface",[{buffer:this.table,size:16}])}attach(e){const r=this.deformer.get(e);if(!r||r.stride!==40)throw new Error("角色 GPU 頂點結構不符。"+e.id);const{device:n}=this,{geometry:t}=e.mesh,i={attributes:{...t.attributes},setAttribute(p,v){this.attributes[p]=v}},a={id:e.id,area:e.area,mesh:{geometry:i}};e.id==="p64"&&(i.boundingBox=t.boundingBox,ie(i));const d=re(a);this.gather(a);const o=ke[e.area]??20,l=new Uint32Array([o,d,Number(r.fine),0]);o===14&&!d&&(new Float32Array(l.buffer)[3]=Pe(t));const f=this.parts.length*this.step;if(f+16>this.table.size)throw new Error("角色材質數量超出上限。");n.queue.writeBuffer(this.table,f,l);const m=Me(n,e),h={surface:e,state:r,offset:f,index:m,charts:i,casts:!r.fine&&!Se.has(e.area),mode:r.fine?"fine":e.id==="p26"?"lining":"opaque",visible:!1,vertex:null,stitch:null};this.parts.push(h),o===1&&(this.head=e),this.pending=!0}upload(e){const{device:r}=this,n=e.charts.attributes;if(e.vertex){if(e.stitch!==n.stitch){const t=new ArrayBuffer(e.state.count*Q);Y(t,n,e.surface),r.queue.writeBuffer(e.vertex,0,t)}}else{const t=r.createBuffer({label:e.surface.id+" pigment",size:e.state.count*Q,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST,mappedAtCreation:!0});Y(t.getMappedRange(),n,e.surface),t.unmap(),e.vertex=t}e.stitch=n.stitch}prepare(){const{textures:e}=this,r=this.head?.map?.image||null;r!==e.image&&(e.setImage(r),this.pending=!0);let n=this.pending;this.hasHair=!1;for(const t of this.parts)this.pending&&this.upload(t),t.visible!==t.surface.mesh.visible&&(t.visible=t.surface.mesh.visible,n=!0),t.visible&&t.surface.area==="crown"&&(this.hasHair=!0);this.pending=!1,n&&this.record()}record(){const{device:e,programs:r,textures:n}=this,t=e.createRenderBundleEncoder({label:"Casters",colorFormats:[],depthStencilFormat:_}),i=e.createRenderBundleEncoder({label:"Character",colorFormats:[B],depthStencilFormat:I,sampleCount:C});t.setPipeline(r.shadow),t.setBindGroup(0,n.scene),i.setBindGroup(0,n.character);let a=0;const d=this.parts.filter(o=>o.visible);for(const o of d)o.casts&&(H(t,o.state),t.setIndexBuffer(o.index.gpu,o.index.format),t.drawIndexed(o.index.solid),a++);for(const o of["opaque","lining","fine","sapphire"]){i.setPipeline(r[o]);const l=o==="sapphire";for(const f of d)(l?!f.index.glass:f.mode!==o)||(H(i,f.state),i.setVertexBuffer(1,f.vertex),i.setIndexBuffer(f.index.gpu,f.index.format),i.setBindGroup(1,this.paint,[f.offset]),i.drawIndexed(l?f.index.glass:f.index.solid,1,l?f.index.solid:0),a++)}this.shadow=[t.finish()],this.model=[i.finish()],this.draws=a}dispose(){for(const e of this.parts)e.index.gpu.destroy(),e.vertex?.destroy();this.parts.length=0,this.shadow=this.model=null,this.table.destroy()}}const q=(s,e="store")=>({view:s,loadOp:"clear",clearValue:[0,0,0,0],storeOp:e}),X=s=>({view:s,depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"store"}),K=()=>GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING;function G(s,e,r,n,t){const i=s.beginRenderPass(e);i.setPipeline(r),i.setBindGroup(0,n),i.setBindGroup(1,t),i.draw(3),i.end()}class Ae{w=0;h=0;allocated=[];constructor(e,r,n,t){this.device=e,this.programs=r,this.textures=n,this.shadowSize=t,this.shadowMap=e.createTexture({label:"Softbox depth",format:_,size:[t,t],usage:K()}),this.shadow=this.shadowMap.createView(),this.shadowPass={label:"Cast",colorAttachments:[],depthStencilAttachment:X(this.shadow)}}view(e,r,n,t=B,i=1,a=!1){const d=this.device.createTexture({label:e,format:t,size:[r,n],sampleCount:i,usage:a?GPUTextureUsage.RENDER_ATTACHMENT:K()});return this.allocated.push(d),d.createView()}free(){for(const e of this.allocated)e.destroy();this.allocated.length=0}resize(e,r,n){this.screenW=e,this.screenH=r;const t=Math.max(1,Math.round(e*n)),i=Math.max(1,Math.round(r*n));if(t===this.w&&i===this.h)return;this.free(),this.w=t,this.h=i;const{device:a,programs:d,textures:o}=this;this.lw=Math.ceil(.38*t),this.lh=Math.ceil(.38*i);const l=this.view("Film",t,i),f=this.view("Edge samples",t,i,B,C,!0),m=this.view("Camera depth",t,i,I,C),h=this.view("Illumination",this.lw,this.lh),p=this.view("Diffusion",this.lw,this.lh);this.scenePass={label:"Surface",depthStencilAttachment:X(m),colorAttachments:[{...q(f,"discard"),resolveTarget:l}]},this.estimate=U(a,d.group.estimate,"Incident light",[o.soft,l,m,this.shadow]),this.resolve=U(a,d.group.resolve,"Composite",{0:o.soft,1:l,2:m,4:h}),this.lightPass={label:"Illumination",colorAttachments:[q(h)]},this.workPass={label:"Diffusion",colorAttachments:[q(p)]},this.along=o.taps(h),this.across=o.taps(p),this.screenPass={label:"Presentation",colorAttachments:[q(null)]}}encode(e,r,n,t){const{programs:i,textures:a}=this;this.shadowPass.timestampWrites=t?.shadow;const d=e.beginRenderPass(this.shadowPass);d.executeBundles(r.shadow),d.end();const o=e.beginRenderPass(this.scenePass);o.executeBundles(r.model),o.end(),G(e,this.lightPass,i.estimate,a.scene,this.estimate),G(e,this.workPass,i.horizontal,a.scene,this.along),G(e,this.lightPass,i.vertical,a.scene,this.across),this.screenPass.colorAttachments[0].view=n,this.screenPass.timestampWrites=t?.present,G(e,this.screenPass,i.present,a.scene,this.resolve),this.screenPass.colorAttachments[0].view=null}dispose(){this.free(),this.shadowMap.destroy()}}const $=[1,.875,.75,.625,.5],Ue=s=>s==="detail"?"detail":"auto",J=230;class Be{band=0;scale=1;lastMotion=-1/0;changed=-1/0;warm=0;cool=0;dirty=!0;constructor(e,r){this.stats=r,this.set(e)}set(e){this.mode=Ue(e),this.stats.quality=this.mode,this.dirty=!0,this.warm=this.cool=0}needsRender(){return this.dirty||this.scale<1&&performance.now()-this.lastMotion>=J}choose(e){const r=performance.now();e&&(this.lastMotion=r);const n=r-this.lastMotion>=J;return this.scale=this.mode==="detail"||n?1:$[this.band],this.dirty=!1,this.stats.scale=this.scale,this.scale}observe(e,r,n,t,i){if(!(e>.02&&e<500))return;const a=this.stats;if(a.gpuMs=a.gpuMs?.72*a.gpuMs+.28*e:e,!n||this.mode==="detail"||t!==this.band)return;const o=e>(i?13.1:19)&&(i||r>.0185),l=e<(i?8.3:12)&&r<.019;this.warm=o?this.warm+1:Math.max(0,this.warm-1),this.cool=l?this.cool+1:0;const f=performance.now();if(this.warm>=3&&this.band<$.length-1&&f-this.changed>350)this.band+=1;else if(this.cool>=9&&this.band>0&&f-this.changed>1200)this.band-=1;else return;this.changed=f,this.warm=this.cool=0}}class Le{busy=!1;disposed=!1;next=0;constructor(e,r,n){if(this.device=e,this.quality=r,this.stats=n,n.timer="completion",!e.features.has("timestamp-query"))return;this.queries=e.createQuerySet({type:"timestamp",count:6,label:"Frame cost"});const t=i=>({querySet:this.queries,beginningOfPassWriteIndex:i,endOfPassWriteIndex:i+1});this.stamps={pose:t(0),shadow:t(2),present:t(4)},this.resolve=e.createBuffer({label:"Frame timing",size:48,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}),this.read=e.createBuffer({label:"Frame timing readback",size:48,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),n.timer="timestamp"}begin(e,r){const n=performance.now();return this.busy||n<this.next?null:(this.next=n+(e?62:285),{now:n,delta:r,moving:e,band:this.quality.band,stamps:this.stamps})}finish(e,r,n){r?.stamps&&(r.count=n?6:4,e.resolveQuerySet(this.queries,6-r.count,r.count,this.resolve,0),e.copyBufferToBuffer(this.resolve,0,this.read,0,r.count*8))}async measure(e){if(e){this.busy=!0;try{let r;if(e.stamps){if(await this.read.mapAsync(GPUMapMode.READ),this.disposed)return;try{const n=new BigUint64Array(this.read.getMappedRange());r=Number(n[e.count-1]-n[0])/1e6,this.stats.computeMs=e.count===6?Number(n[1]-n[0])/1e6:0}finally{this.read.unmap()}}else await this.device.queue.onSubmittedWorkDone(),r=performance.now()-e.now;this.disposed||this.quality.observe(r,e.delta,e.moving,e.band,!!e.stamps)}catch{this.stamps=null,this.stats.timer="completion"}finally{this.busy=!1}}}dispose(){this.disposed=!0,this.queries?.destroy(),this.resolve?.destroy(),this.read?.destroy()}}async function Fe(s,{device:e,deformer:r,quality:n="auto"}){let t,i,a,d,o,l,f=!1,m=1,h=1,p=0,v=0,c=1;const u=window.matchMedia("(pointer: coarse)").matches,g=u?25e5:75e5,b=Math.min(6144,e.limits.maxTextureDimension2D),y=navigator.gpu.getPreferredCanvasFormat(),S={frames:0,draws:0,width:0,height:0,computeMs:0,gpuMs:0},w=new Be(n,S);function T(){f||(f=!0,t?.unconfigure(),l?.dispose(),d?.dispose(),o?.dispose(),a?.dispose(),i?.dispose())}function P(x,z,k=1){if(f||x<1||z<1)return;p=x,v=z,c=k;const N=Math.min(3,Math.max(2,k,window.devicePixelRatio||1)),R=w.mode==="detail"?3:N,A=Math.min(R,Math.sqrt(g/(x*z)),b/Math.max(x,z)),M=Math.max(1,Math.round(x*A)),L=Math.max(1,Math.round(z*A));M===s.width&&L===s.height&&m===M&&h===L||(m=s.width=M,h=s.height=L,w.dirty=!0)}try{e.pushErrorScope("validation");let x;try{const z=await ge(e,y);i=new xe(e),a=new ze(e,z,i),d=new Te(e,z,a,r),o=new Ae(e,z,a,u?1024:1536),l=new Le(e,w,S)}finally{x=await e.popErrorScope()}if(x)throw new Error(x.message);if(t=s.getContext("webgpu"),!t)throw new Error("無法啟用 WebGPU 畫布。");t.configure({device:e,format:y,alphaMode:"premultiplied"}),P(s.clientWidth||s.width,s.clientHeight||s.height)}catch(x){throw T(),x}return{stats:S,resize:P,dispose:T,setQuality(x){w.set(x),P(p,v,c)},needsRender(){return!f&&w.needsRender()},attach(x){f||(d.attach(x),w.dirty=!0)},draw(x,z,k,N=0,R=!1){if(f)return;d.prepare(),o.resize(m,h,w.choose(R)),i.write(e.queue,x,z,k,o,d.hasHair,o.shadowSize,!!a.image);const A=l.begin(R,N),M=e.createCommandEncoder({label:"Teacher Studio"}),L=r.encode(M,A?.stamps?.pose);o.encode(M,d,t.getCurrentTexture().createView(),A?.stamps),l.finish(M,A,L),e.queue.submit([M.finish()]),l.measure(A),S.frames++,S.draws=d.draws+4,S.width=o.w,S.height=o.h}}}async function Re(){const s=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(!s||s.info?.isFallbackAdapter||s.isFallbackAdapter)throw Error("沒有可用的硬體介面");const e=s.features.has("timestamp-query")?["timestamp-query"]:[];return s.requestDevice({label:"Teacher Studio",requiredFeatures:e})}async function Ne(s,e){const r=new se;let n,t,i,a,d=null,o=!1,l=!1,f=0,m=!1;function h(c){o||d||(d=c,l&&e.onLost?.(c))}function p(){o||(o=!0,f++,i?.dispose(),a?.dispose(),t?.dispose(),n?.destroy())}function v(c,u,g=1){o||c<1||u<1||(r.resize(c,u),i.resize(c,u,g))}try{if(n=await Re(),n.lost.then(({reason:c,message:u})=>h(Error(u||"GPU "+c))),n.addEventListener("uncapturederror",c=>{c.preventDefault(),h(c.error)}),t=await oe(n),i=await Fe(s,{device:n,deformer:t,onError:h,quality:e.quality}),a=await ae({...e,deformer:t},c=>i.attach(c)),e.initialActor&&r.setActor(e.initialActor),v(s.clientWidth||s.width,s.clientHeight||s.height,window.devicePixelRatio),d)throw d;s.dataset.engine="WebGPU",l=!0}catch(c){throw p(),c}return{get controls(){return a?.controls},resize:v,dispose:p,stats:i.stats,geometryStats:t.stats,setCamera(c){r.setCamera(c)},setQuality(c){i.setQuality?.(c),r.dirty=!0},async setActor(c){const u=++f;try{if(await a.setActor(c),o||u!==f)return;r.setActor(c),m=!0}catch(g){if(!o&&u===f)throw g}},blink(c="LR"){o||(a.blink(c),r.dirty=!0)},render(c,u,g){if(!(o||d))try{const b=a.update(c,u,g);if(!b||!b.moved&&!r.dirty&&!i.needsRender())return;const y=m||r.dirty||b.motionChanged;r.fit(a.surfaces,b),i.draw(r,b,a.surfaces,g,y),m=!1}catch(b){h(b)}}}}export{Ne as createDirect};
