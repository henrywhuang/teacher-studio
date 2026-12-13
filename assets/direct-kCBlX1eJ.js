import{V as Y}from"./three-D2YlZnSU.js";import{f as Pe,n as Me,p as Ae,a as Te,b as Be,F as Ue,c as Ee}from"./actor-c25MdjqV.js";import{_ as Le}from"./index-DkGtD100.js";const ee=`struct Frame {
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
`,Ce=`struct Paint {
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
`,Re=`// Integrate the triangular raglan seam profile across the raster footprint.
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
`,Fe=`// Pigments in the exported buffers and skin bake are display-referred sRGB.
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
  let c = dot(flow,halfDir) + .095*grain;
  let lobe = bell(c,-.095,.136) + .34*bell(c,.19,.235);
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
  let neck = select(0.,sat(v.cut.z),paint.kind == 1u);
  let baked = smoothstep(.652,.824,pigment.g);
  pigment = mix(pigment,vec3f(.911,.671,.531),neck*(.08+.74*baked));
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
    rgb += vec3f(.027,.016,.014)*lip;
    rgb += vec3f(.0,.008,.016)*(1.-neck);
    rgb += vec3f(.026,.039,.044)*sat(-n.z)*(1.-neck);
    // Restore the broad frontal fill without lifting shadows below the jaw.
    let plane = smoothstep(.035,.078,depth)*smoothstep(-.081,-.009,level);
    rgb += pigment*vec3f(.018,.014,.006)*plane;
    let lateral = smoothstep(.025,.059,abs(x));
    let hollow = 1.-.84*smoothstep(.017,.058,depth)+.44*(1.-smoothstep(-.035,-.002,depth));
    let jaw = lateral*hollow*(1.-smoothstep(-.047,.006,level))*smoothstep(-.13,-.105,level);
    rgb *= vec3f(1.) - jaw*smoothstep(.12,.91,abs(dot(n,scene.left.xyz)))*vec3f(.145,.132,.117);
  }
  if paint.kind <= 2u {
    let earLight = sign(x)*dot(scene.key.xyz,scene.left.xyz);
    let shade = .287 - .222*smoothstep(.43,.82,earLight);
    let canopy = scene.action.w*v.stitch.x*select(shade,.118,paint.kind == 1u);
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
    rgb *= vec3f(1.) - vec3f(.036,.033,.027)*jawShade;
    let falloff = neck*(.06+.68*nape)*(.43+.57*backlight);
    rgb *= vec3f(1.) - vec3f(.107,.103,.080)*falloff;
    let throat = max(neck,1.-smoothstep(-.114,-.064,level));
    rgb += vec3f(.97,1.,1.04)*bounce*backlight*(.57-.65*throat+.18*throat*throat);
    let softbox = smoothstep(.01,.86,-dot(forward,scene.key.xyz));
    rgb *= vec3f(1.) - vec3f(.078,.082,.081)*softbox*scene.action.w;
    rgb *= vec3f(1.) - vec3f(.036,.034,.036)*throat*backlight*scene.action.w;
  }
  return rgb;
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
      rgb *= vec3f(1.) - vec3f(.095,.092,.081)*backlight - vec3f(.076,.072,.062)*side;
    }
    case 13u,14u: {
      let nap = select(1.,sqrt(clamp(1.+.39*n.z,.62,1.42)),paint.kind == 13u);
      let edge = vec3f(.056,.060,.064)*rim + vec3f(.025,.027,.031)*grazing;
      let inner = paint.pattern == 1u || paint.pattern == 2u || paint.pattern == 4u;
      rgb = garment(dye,n,v)*nap*ambient + (edge + vec3f(.021*sheen))*(1.-.75*select(0.,v.cut.y,inner));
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
        rgb = mix(steel(n,dye,facing),dye,.4);
      } else {
        let r = length(v.thread.xy);
        var opal = mix(vec3f(.922,.98,1.),vec3f(.47,.822,.852),smoothstep(.22,.75,r));
        opal = mix(opal,vec3f(.245,.643,.668),smoothstep(.7,1.,r));
        rgb = opal*(.85+.15*ambient) + vec3f(.34*sheen+.15*grazing);
      }
    }
    default: { rgb = dye*ambient + vec3f(.025*grazing+.065*sheen); }
  }
  rgb *= .79 + .21*smoothstep(.0005,.034,v.point.z);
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
`,Ge=`@group(1) @binding(0) var smoothFilter: sampler;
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
      fold = darkTwill*(.284*broad+.274*sharp);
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
`,qe=`@group(1) @binding(0) var taps: sampler;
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
`,$=4,I="rgba8unorm",re="depth24plus",ie="depth32float",we={shaderLocation:0,offset:0,format:"float32x3"},Ve={arrayStride:40,attributes:[we,{shaderLocation:1,offset:12,format:"float32x3"},{shaderLocation:2,offset:24,format:"float32x4"}]},_e={arrayStride:56,attributes:[{shaderLocation:3,offset:0,format:"unorm8x4"},{shaderLocation:4,offset:4,format:"unorm8x4"},{shaderLocation:5,offset:8,format:"float32x3"},{shaderLocation:6,offset:20,format:"float32x3"},{shaderLocation:7,offset:32,format:"float32x3"},{shaderLocation:8,offset:44,format:"float32x3"}]},le={srcFactor:"one",dstFactor:"one-minus-src-alpha"},Ne={color:le,alpha:le};function De(i){const e=GPUShaderStage.FRAGMENT,s=GPUShaderStage.VERTEX|e,n=(a,c)=>i.createBindGroupLayout({label:a,entries:c}),t=a=>({binding:a,visibility:e,sampler:{}}),r=(a,c={})=>({binding:a,visibility:e,texture:c}),o={binding:0,visibility:s,buffer:{minBindingSize:576}},f=r(2,{sampleType:"depth",multisampled:!0});return{frame:n("Camera and light",[o]),model:n("Skin and weave",[o,t(1),r(2),t(3),r(4,{viewDimension:"3d"})]),paint:n("Material parameters",[{binding:0,visibility:s,buffer:{minBindingSize:16,hasDynamicOffset:!0}}]),estimate:n("Shadow inputs",[t(0),r(1),f,r(3,{sampleType:"depth"})]),resolve:n("Compositing inputs",[t(0),r(1),f,r(4)]),taps:n("Softbox integration",[t(0),r(1)])}}function j(i,e,s,n){return i.createBindGroup({label:s,layout:e,entries:Object.entries(n).map(([t,r])=>({binding:Number(t),resource:r}))})}async function te(i,e,...s){const n=i.createShaderModule({label:e,code:s.join(`
`)});if(n.getCompilationInfo){const r=(await n.getCompilationInfo()).messages.filter(o=>o.type==="error");if(r.length)throw new Error(e+" "+r.map(o=>o.lineNum+" "+o.message).join(`
`))}return n}async function je(i,e){const s=De(i),[n,t,r]=await Promise.all([te(i,"Teacher",ee,Ce,Re,Fe),te(i,"Light field",ee,Ge),te(i,"Diffusion",ee,qe)]),o=(...d)=>i.createPipelineLayout({bindGroupLayouts:d}),f=o(s.model,s.paint),a=o(s.frame,s.taps),c=d=>i.createRenderPipelineAsync(d);function l(d,u,p=!1,b="shade"){const w={format:I};return p&&(w.blend=Ne),c({label:d,layout:f,vertex:{module:n,entryPoint:"character",buffers:[Ve,_e]},fragment:{module:n,entryPoint:b,targets:[w]},primitive:{topology:"triangle-list",frontFace:"ccw",cullMode:u},depthStencil:{format:re,depthCompare:"less-equal",depthWriteEnabled:!p},multisample:{count:$}})}const g=(d,u,p,b=I)=>c({label:u,layout:p,vertex:{module:d,entryPoint:"screen"},fragment:{module:d,entryPoint:u,targets:[{format:b}]}}),v={shadow:c({label:"Shadow map",layout:o(s.frame),vertex:{module:n,entryPoint:"shadowVertex",buffers:[{arrayStride:40,attributes:[we]}]},primitive:{topology:"triangle-list"},depthStencil:{format:ie,depthCompare:"less",depthWriteEnabled:!0}}),opaque:l("Opaque","none"),lining:l("Inside cheeks","back"),fine:l("Filtered fibres","back",!0),sapphire:l("Crystal","back",!0,"sapphire"),estimate:g(t,"estimate",o(s.frame,s.estimate)),horizontal:g(r,"horizontal",a),vertical:g(r,"vertical",a),mip:g(r,"mip",a),present:g(t,"present",o(s.frame,s.resolve),e)},x=await Promise.all(Object.values(v));return{...Object.fromEntries(Object.keys(v).map((d,u)=>[d,x[u]])),group:s}}function fe(i,e,s,n,t,r,o,f){const a=2/o,c=2/f,l=-1/(Pe-Me);i[e]=n.x*a,i[e+1]=t.x*c,i[e+2]=r.x*l,i[e+4]=n.y*a,i[e+5]=t.y*c,i[e+6]=r.y*l,i[e+8]=n.z*a,i[e+9]=t.z*c,i[e+10]=r.z*l,i[e+12]=-s.dot(n)*a,i[e+13]=-s.dot(t)*c,i[e+14]=.5-s.dot(r)*l,i[e+15]=1}function Ie(i,e,s){let n=1/0;for(const{area:t,side:r,mesh:o}of i)!o.visible||e!==r||t!=="sole"&&t!=="shoe"||o.geometry.boundingBox&&(n=Math.min(n,o.geometry.boundingBox.min.z));return Number.isFinite(n)?n:s.z-.1}function Q(i,e,s,n,t,r,o,f,a,c,l){const{right:g,up:m,target:v,width:x,height:d}=s,u=88+e*4,p=116+e*4;i[u]=.5+((n-v.x)*g.x+(t-v.y)*g.y)/x,i[u+1]=.5+((n-v.x)*m.x+(t-v.y)*m.y-v.z*m.z)/d,i[u+2]=l;const b=(r*g.x+o*g.y)*f,w=(r*m.x+o*m.y)*f,A=(r*g.y-o*g.x)*a,T=(r*m.y-o*m.x)*a,F=c*c+.57*(d/i[79])**2,R=(b*b+A*A+F)/(x*x),P=(w*w+T*T+F)/(d*d),B=(b*w+A*T)/(x*d),U=Math.max(1e-16,R*P-B*B);i[p]=.5*P/U,i[p+1]=-B/U,i[p+2]=.5*R/U}function Oe(i,e,s,n){let t=0,r=0,o=0,f=0;for(const m of["L","R"]){const v=s["foot."+m],x=s["toe."+m],d=x.x-v.x,u=x.y-v.y,p=Math.max(.001,Math.hypot(d,u)),b=d/p,w=u/p,A=Math.max(0,Ie(n,m,v)),T=Math.exp(-Math.min(.8,A)*65);Q(i,f++,e,v.x-.018*b,v.y-.018*w,b,w,.035,.025,.0035,T*.54),Q(i,f++,e,v.x+.121*b,v.y+.121*w,b,w,.051,.035,.0033,T*.56),Q(i,f++,e,v.x+.064*b,v.y+.064*w,b,w,.122,.066,.015,T*.192),r+=T*(v.x+.058*b),o+=T*(v.y+.058*w),t+=T}const a=s["foot.L"],c=s["foot.R"],l=Math.min(.58,.29+Math.hypot(a.x-c.x,a.y-c.y)*.16),g=1/Math.max(1e-4,t);Q(i,6,e,r*g,o*g,1,0,l,.195,.044,Math.min(.142,t*.141))}class We{data=new Float32Array(144);key=new Y;vector=new Y;origin=new Y;right=new Y;up=new Y;constructor(e){this.uniform=e.createBuffer({label:"Optics",size:this.data.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})}write(e,s,n,t,r,o,f,a){const{data:c,key:l,vector:g,origin:m}=this,{right:v,up:x,target:d,towards:u,width:p,height:b}=s,{points:w}=n,{w:A,h:T,screenW:F,screenH:R,lw:P,lh:B}=r;fe(c,0,d,v,x,u,p,b),v.toArray(c,32),x.toArray(c,36),u.toArray(c,40),d.toArray(c,44),l.set(0,0,.15).addScaledVector(v,.49).addScaledVector(x,.48).addScaledVector(u,1.03).normalize().toArray(c,48),g.set(0,0,.07).addScaledVector(v,-.68).addScaledVector(x,.24).addScaledVector(u,.58).normalize().toArray(c,52),g.set(0,0,.12).addScaledVector(v,.67).addScaledVector(x,.49).addScaledVector(u,-.37).normalize().toArray(c,56),w.head.toArray(c,60),c[63]=Number(a),g.crossVectors(w.up,w.forward).normalize().toArray(c,64),w.up.toArray(c,68);let U;switch(s.view.focus){case"head":m.copy(w.head),U=.85;break;case"bust":m.copy(w.head).addScaledVector(x,-.28),U=1.49;break;case"hand.L":case"hand.R":m.copy(w[s.view.focus]),U=.72;break;default:m.copy(w.head).lerp(w["foot.L"],.25).lerp(w["foot.R"],.25),U=2.76}this.right.crossVectors(x,l).normalize(),this.up.crossVectors(l,this.right),fe(c,16,m,this.right,this.up,l,U,U),c[72]=n.blinkL,c[73]=n.blinkR,c[74]=n.funnel??0,c[75]=Number(o),c[76]=p,c[77]=b,c[78]=A,c[79]=T,c[80]=F,c[81]=R,c[82]=P,c[83]=B,c[84]=U,c[85]=1/f,c[86]=.88*b/T,c[87]=Math.max(.96,Math.min(2.7,.00245*B/b)),Oe(c,s,w,t),e.writeBuffer(this.uniform,0,c)}dispose(){this.uniform.destroy()}}function Ye(i){const s=i.createTexture({label:"Fibre field",dimension:"3d",size:[64,64,64],format:"r8unorm",mipLevelCount:7,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});let n=2410440990,t=new Uint8Array(64**3);for(let r=0;r<t.length;r++)n^=n<<13,n^=n>>>17,n^=n<<5,t[r]=n&255;for(let r=64,o=0;r>=1&&(i.queue.writeTexture({texture:s,mipLevel:o},t,{bytesPerRow:r,rowsPerImage:r},[r,r,r]),r!==1);r>>=1,o++){const f=new Uint8Array((r>>1)**3),a=r*r;let c=0;for(let l=0;l<r;l+=2)for(let g=0;g<r;g+=2)for(let m=0;m<r;m+=2){const v=m+g*r+l*a,x=v+a;f[c++]=t[v]+t[v+1]+t[v+r]+t[v+r+1]+t[x]+t[x+1]+t[x+r]+t[x+r+1]+4>>3}t=f}return s}class Qe{image=null;version=0;constructor(e,s,n){this.device=e,this.programs=s,this.optics={buffer:n.uniform},this.scene=j(e,s.group.frame,"Frame",[this.optics]);const t={minFilter:"linear",magFilter:"linear"};this.soft=e.createSampler(t),this.anisotropic=e.createSampler({...t,mipmapFilter:"linear",maxAnisotropy:8}),this.repeat=e.createSampler({...t,mipmapFilter:"linear",addressModeU:"repeat",addressModeV:"repeat",addressModeW:"repeat"}),this.noise=Ye(e),this.weave=this.noise.createView(),this.setImage(null)}taps(e){return j(this.device,this.programs.group.taps,"Filter",[this.soft,e])}setImage(e){if(e===this.image&&this.atlas)return;const{device:s,programs:n}=this,t=e?.naturalWidth||e?.width||1,r=e?.naturalHeight||e?.height||1,o=1+Math.floor(Math.log2(Math.max(t,r))),f=s.createTexture({label:"Facial pigment",size:[t,r],format:I,mipLevelCount:o,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});try{if(e){s.queue.copyExternalImageToTexture({source:e,flipY:!0},{texture:f},[t,r]);const a=s.createCommandEncoder({label:"Skin mip chain"});let c=f.createView({baseMipLevel:0,mipLevelCount:1});for(let l=1;l<o;l++){const g=f.createView({baseMipLevel:l,mipLevelCount:1}),m=a.beginRenderPass({colorAttachments:[{view:g,loadOp:"clear",storeOp:"store"}]});m.setPipeline(n.mip),m.setBindGroup(0,this.scene),m.setBindGroup(1,this.taps(c)),m.draw(3),m.end(),c=g}s.queue.submit([a.finish()])}this.character=j(s,n.group.model,"Character light and colour",[this.optics,this.anisotropic,f.createView(),this.repeat,this.weave]),this.atlas?.destroy(),this.atlas=f,this.image=e,this.version++}catch(a){throw f.destroy(),a}}dispose(){this.atlas?.destroy(),this.noise.destroy()}}const He={head:1,ear:2,hand:3,foot:3,nail:4,sclera:5,iris:6,lash:7,brow:7,lid:8,teeth:9,tongue:21,mouth:10,crown:11,fringe:11,ponytail:11,tie:12,yoga:13,coat:14,pants:14,top:14,lining:14,form:14,shoe:15,sole:16,watch:17,button:18,pin:19,detail:20},Xe=new Set(["lash","brow","lid","mouth","tongue","teeth","iris","sclera"]),de=56,ne=i=>i<=0?0:i>=1?1:i*i*(3-2*i);function Je(i){const e=i.attributes.uv.array,s=i.attributes.position.array,n=i.index.array,t=[],r=3*Math.max(1,Math.floor(n.length/480));for(let o=0;o<n.length;o+=r){const f=n[o],a=n[o+1],c=Math.hypot(s[f*3]-s[a*3],s[f*3+1]-s[a*3+1],s[f*3+2]-s[a*3+2]),l=Math.hypot(e[f*2]-e[a*2],e[f*2+1]-e[a*2+1]);c>1e-6&&l>1e-7&&t.push(l/c)}return t.sort((o,f)=>o-f),t.length?3950/t[Math.floor(t.length*.64)]:0}function ue(i,e,s){const n=new Uint8Array(i),t=new Float32Array(i),r=e.color.array,o=e.lidColor.array,f=e.cloth.array,a=e.cut.array,c=e.stitch.array,l=e.uv.array,g=e.mask.array,m=e.position.array,v=s.id==="p64"?s.mesh.geometry.boundingBox:null,x=s.area==="head";for(let d=0,u=0,p=0;d<g.length;d++,u+=3,p+=14){const b=4*p;if(n[b]=r[u],n[b+1]=r[u+1],n[b+2]=r[u+2],n[b+3]=255,n[b+4]=o[u],n[b+5]=o[u+1],n[b+6]=o[u+2],n[b+7]=255,t[p+2]=f[u],t[p+3]=f[u+1],t[p+4]=f[u+2],t[p+5]=a[u],t[p+6]=a[u+1],t[p+7]=a[u+2],t[p+8]=c[u],t[p+9]=c[u+1],t[p+10]=c[u+2],t[p+11]=l[d*2],t[p+12]=l[d*2+1],t[p+13]=g[d],x){const w=1.436+.018*ne((Math.abs(m[u])-.016)/.03);t[p+7]=ne((1.427-m[u+2])/.035),t[p+13]*=ne((m[u+2]-w)/.015)}if(v){const{min:w,max:A}=v;t[p+2]=(2*m[u]-w.x-A.x)/(A.x-w.x),t[p+3]=(2*m[u+2]-w.z-A.z)/(A.z-w.z)}}}function $e(i,e){const s=e.mesh.geometry,n=s.index.array,t=i.createBuffer({label:e.id+" topology",size:Math.ceil(n.byteLength/4)*4,usage:GPUBufferUsage.INDEX,mappedAtCreation:!0}),r=new n.constructor(t.getMappedRange(),0,n.length);let o=n.length;if(e.id==="p91"){const f=s.attributes.color.array,a=l=>f[l*3]===251&&f[l*3+1]===253&&f[l*3+2]===255;let c=n.length;o=0;for(let l=0;l<n.length;l+=3){const g=n[l],m=n[l+1],v=n[l+2],x=a(g)&&a(m)&&a(v),d=x?c-=3:o;r[d]=g,r[d+1]=m,r[d+2]=v,x||(o+=3)}}else r.set(n);return t.unmap(),{gpu:t,format:n.BYTES_PER_ELEMENT===2?"uint16":"uint32",solid:o,glass:n.length-o}}function he(i,e){i.setVertexBuffer(0,e.vertex,e.offset||0,e.count*e.stride)}class Ke{gather=Ae();parts=[];layers=[];pending=!0;constructor(e,s,n,t){this.device=e,this.programs=s,this.textures=n,this.deformer=t,this.step=Math.max(16,e.limits.minUniformBufferOffsetAlignment),this.table=e.createBuffer({label:"Material table",size:256*this.step,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.paint=j(e,s.group.paint,"Surface",[{buffer:this.table,size:16}])}attach(e){const s=this.deformer.get(e);if(!s||s.stride!==40)throw new Error("角色 GPU 頂點結構不符。"+e.id);const{device:n}=this,{geometry:t}=e.mesh,r={attributes:{...t.attributes},setAttribute(v,x){this.attributes[v]=x}},o={id:e.id,area:e.area,mesh:{geometry:r}},f=Te(o);this.gather(o);const a=He[e.area]??20,c=new Uint32Array([a,f,Number(s.fine),0]);a===14&&!f&&(new Float32Array(c.buffer)[3]=Je(t));const l=this.parts.length*this.step;if(l+16>this.table.size)throw new Error("角色材質數量超出上限。");n.queue.writeBuffer(this.table,l,c);const g=$e(n,e),m={surface:e,state:s,offset:l,index:g,charts:r,casts:!s.fine&&!Xe.has(e.area),mode:s.fine?"fine":e.id==="p26"?"lining":"opaque",visible:!1,vertex:null,stitch:null};this.parts.push(m),a===1&&(this.head=e),this.pending=!0}upload(e){const{device:s}=this,n=e.charts.attributes;if(e.vertex){if(e.stitch!==n.stitch){const t=new ArrayBuffer(e.state.count*de);ue(t,n,e.surface),s.queue.writeBuffer(e.vertex,0,t)}}else{const t=s.createBuffer({label:e.surface.id+" pigment",size:e.state.count*de,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST,mappedAtCreation:!0});ue(t.getMappedRange(),n,e.surface),t.unmap(),e.vertex=t}e.stitch=n.stitch}prepare(){const{textures:e}=this,s=this.head?.map?.image||null;s!==e.image&&(e.setImage(s),this.pending=!0);let n=this.pending;this.hasHair=!1;for(const t of this.parts)this.pending&&this.upload(t),t.visible!==t.surface.mesh.visible&&(t.visible=t.surface.mesh.visible,n=!0),t.visible&&t.surface.area==="crown"&&(this.hasHair=!0);this.pending=!1,n&&this.record()}record(){const{device:e,programs:s,textures:n}=this,t=e.createRenderBundleEncoder({label:"Casters",colorFormats:[],depthStencilFormat:ie}),r=e.createRenderBundleEncoder({label:"Character",colorFormats:[I],depthStencilFormat:re,sampleCount:$});t.setPipeline(s.shadow),t.setBindGroup(0,n.scene),r.setBindGroup(0,n.character);let o=0;const f=this.parts.filter(a=>a.visible);for(const a of f)a.casts&&(he(t,a.state),t.setIndexBuffer(a.index.gpu,a.index.format),t.drawIndexed(a.index.solid),o++);for(const a of["opaque","lining","fine","sapphire"]){r.setPipeline(s[a]);const c=a==="sapphire";for(const l of f)(c?!l.index.glass:l.mode!==a)||(he(r,l.state),r.setVertexBuffer(1,l.vertex),r.setIndexBuffer(l.index.gpu,l.index.format),r.setBindGroup(1,this.paint,[l.offset]),r.drawIndexed(c?l.index.glass:l.index.solid,1,c?l.index.solid:0),o++)}this.shadow=[t.finish()],this.model=[r.finish()],this.draws=o}dispose(){for(const e of this.parts)e.index.gpu.destroy(),e.vertex?.destroy();this.parts.length=0,this.shadow=this.model=null,this.table.destroy()}}const H=(i,e="store")=>({view:i,loadOp:"clear",clearValue:[0,0,0,0],storeOp:e}),pe=i=>({view:i,depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"store"}),me=()=>GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING;function X(i,e,s,n,t){const r=i.beginRenderPass(e);r.setPipeline(s),r.setBindGroup(0,n),r.setBindGroup(1,t),r.draw(3),r.end()}class Ze{w=0;h=0;allocated=[];constructor(e,s,n,t){this.device=e,this.programs=s,this.textures=n,this.shadowSize=t,this.shadowMap=e.createTexture({label:"Softbox depth",format:ie,size:[t,t],usage:me()}),this.shadow=this.shadowMap.createView(),this.shadowPass={label:"Cast",colorAttachments:[],depthStencilAttachment:pe(this.shadow)}}view(e,s,n,t=I,r=1,o=!1){const f=this.device.createTexture({label:e,format:t,size:[s,n],sampleCount:r,usage:o?GPUTextureUsage.RENDER_ATTACHMENT:me()});return this.allocated.push(f),f.createView()}free(){for(const e of this.allocated)e.destroy();this.allocated.length=0}resize(e,s,n){this.screenW=e,this.screenH=s;const t=Math.max(1,Math.round(e*n)),r=Math.max(1,Math.round(s*n));if(t===this.w&&r===this.h)return;this.free(),this.w=t,this.h=r;const{device:o,programs:f,textures:a}=this;this.lw=Math.ceil(.38*t),this.lh=Math.ceil(.38*r);const c=this.view("Film",t,r),l=this.view("Edge samples",t,r,I,$,!0),g=this.view("Camera depth",t,r,re,$),m=this.view("Illumination",this.lw,this.lh),v=this.view("Diffusion",this.lw,this.lh);this.scenePass={label:"Surface",depthStencilAttachment:pe(g),colorAttachments:[{...H(l,"discard"),resolveTarget:c}]},this.estimate=j(o,f.group.estimate,"Incident light",[a.soft,c,g,this.shadow]),this.resolve=j(o,f.group.resolve,"Composite",{0:a.soft,1:c,2:g,4:m}),this.lightPass={label:"Illumination",colorAttachments:[H(m)]},this.workPass={label:"Diffusion",colorAttachments:[H(v)]},this.along=a.taps(m),this.across=a.taps(v),this.screenPass={label:"Presentation",colorAttachments:[H(null)]}}encode(e,s,n,t){const{programs:r,textures:o}=this;this.shadowPass.timestampWrites=t?.shadow;const f=e.beginRenderPass(this.shadowPass);f.executeBundles(s.shadow),f.end();const a=e.beginRenderPass(this.scenePass);a.executeBundles(s.model),a.end(),X(e,this.lightPass,r.estimate,o.scene,this.estimate),X(e,this.workPass,r.horizontal,o.scene,this.along),X(e,this.lightPass,r.vertical,o.scene,this.across),this.screenPass.colorAttachments[0].view=n,this.screenPass.timestampWrites=t?.present,X(e,this.screenPass,r.present,o.scene,this.resolve),this.screenPass.colorAttachments[0].view=null}dispose(){this.free(),this.shadowMap.destroy()}}const ve=[1,.875,.75,.625,.5],et=i=>i==="detail"?"detail":"auto",ge=230;class tt{band=0;scale=1;lastMotion=-1/0;changed=-1/0;warm=0;cool=0;dirty=!0;constructor(e,s){this.stats=s,this.set(e)}set(e){this.mode=et(e),this.stats.quality=this.mode,this.dirty=!0,this.warm=this.cool=0}needsRender(){return this.dirty||this.scale<1&&performance.now()-this.lastMotion>=ge}choose(e){const s=performance.now();e&&(this.lastMotion=s);const n=s-this.lastMotion>=ge;return this.scale=this.mode==="detail"||n?1:ve[this.band],this.dirty=!1,this.stats.scale=this.scale,this.scale}observe(e,s,n,t,r){if(!(e>.02&&e<500))return;const o=this.stats;if(o.gpuMs=o.gpuMs?.72*o.gpuMs+.28*e:e,!n||this.mode==="detail"||t!==this.band)return;const a=e>(r?13.1:19)&&(r||s>.0185),c=e<(r?8.3:12)&&s<.019;this.warm=a?this.warm+1:Math.max(0,this.warm-1),this.cool=c?this.cool+1:0;const l=performance.now();if(this.warm>=3&&this.band<ve.length-1&&l-this.changed>350)this.band+=1;else if(this.cool>=9&&this.band>0&&l-this.changed>1200)this.band-=1;else return;this.changed=l,this.warm=this.cool=0}}class nt{busy=!1;disposed=!1;next=0;constructor(e,s,n){if(this.device=e,this.quality=s,this.stats=n,n.timer="completion",!e.features.has("timestamp-query"))return;this.queries=e.createQuerySet({type:"timestamp",count:6,label:"Frame cost"});const t=r=>({querySet:this.queries,beginningOfPassWriteIndex:r,endOfPassWriteIndex:r+1});this.stamps={pose:t(0),shadow:t(2),present:t(4)},this.resolve=e.createBuffer({label:"Frame timing",size:48,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}),this.read=e.createBuffer({label:"Frame timing readback",size:48,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),n.timer="timestamp"}begin(e,s){const n=performance.now();return this.busy||n<this.next?null:(this.next=n+(e?62:285),{now:n,delta:s,moving:e,band:this.quality.band,stamps:this.stamps})}finish(e,s,n){s?.stamps&&(s.count=n?6:4,e.resolveQuerySet(this.queries,6-s.count,s.count,this.resolve,0),e.copyBufferToBuffer(this.resolve,0,this.read,0,s.count*8))}async measure(e){if(e){this.busy=!0;try{let s;if(e.stamps){if(await this.read.mapAsync(GPUMapMode.READ),this.disposed)return;try{const n=new BigUint64Array(this.read.getMappedRange());s=Number(n[e.count-1]-n[0])/1e6,this.stats.computeMs=e.count===6?Number(n[1]-n[0])/1e6:0}finally{this.read.unmap()}}else await this.device.queue.onSubmittedWorkDone(),s=performance.now()-e.now;this.disposed||this.quality.observe(s,e.delta,e.moving,e.band,!!e.stamps)}catch{this.stamps=null,this.stats.timer="completion"}finally{this.busy=!1}}}dispose(){this.disposed=!0,this.queries?.destroy(),this.resolve?.destroy(),this.read?.destroy()}}async function st(i,{device:e,deformer:s,quality:n="auto"}){let t,r,o,f,a,c,l=!1,g=1,m=1,v=0,x=0,d=1;const u=window.matchMedia("(pointer: coarse)").matches,p=u?25e5:75e5,b=Math.min(6144,e.limits.maxTextureDimension2D),w=navigator.gpu.getPreferredCanvasFormat(),A={frames:0,draws:0,width:0,height:0,computeMs:0,gpuMs:0},T=new tt(n,A);function F(){l||(l=!0,t?.unconfigure(),c?.dispose(),f?.dispose(),a?.dispose(),o?.dispose(),r?.dispose())}function R(P,B,U=1){if(l||P<1||B<1)return;v=P,x=B,d=U;const O=Math.min(3,Math.max(2,U,window.devicePixelRatio||1)),D=T.mode==="detail"?3:O,q=Math.min(D,Math.sqrt(p/(P*B)),b/Math.max(P,B)),G=Math.max(1,Math.round(P*q)),_=Math.max(1,Math.round(B*q));G===i.width&&_===i.height&&g===G&&m===_||(g=i.width=G,m=i.height=_,T.dirty=!0)}try{e.pushErrorScope("validation");let P;try{const B=await je(e,w);r=new We(e),o=new Qe(e,B,r),f=new Ke(e,B,o,s),a=new Ze(e,B,o,u?1024:1536),c=new nt(e,T,A)}finally{P=await e.popErrorScope()}if(P)throw new Error(P.message);if(t=i.getContext("webgpu"),!t)throw new Error("無法啟用 WebGPU 畫布。");t.configure({device:e,format:w,alphaMode:"premultiplied"}),R(i.clientWidth||i.width,i.clientHeight||i.height)}catch(P){throw F(),P}return{stats:A,resize:R,dispose:F,setQuality(P){T.set(P),R(v,x,d)},needsRender(){return!l&&T.needsRender()},attach(P){l||(f.attach(P),T.dirty=!0)},draw(P,B,U,O=0,D=!1){if(l)return;f.prepare(),a.resize(g,m,T.choose(D)),r.write(e.queue,P,B,U,a,f.hasHair,a.shadowSize,!!o.image);const q=c.begin(D,O),G=e.createCommandEncoder({label:"Teacher Studio"}),_=s.encode(G,q?.stamps?.pose);a.encode(G,f,t.getCurrentTexture().createView(),q?.stamps),c.finish(G,q,_),e.queue.submit([G.finish()]),c.measure(q),A.frames++,A.draws=f.draws+4,A.width=a.w,A.height=a.h}}}const J=128,se=40,V=524288,ye=256,be=256,xe=1<<22,rt=1<<20,it=2<<20;async function at(i,{source:e}={}){const s=e??(await Le(async()=>{const{default:h}=await import("./skin-D6XyxGKy.js");return{default:h}},[],import.meta.url)).default,n=i.createShaderModule({label:"Teacher · rig and fibre kernels",code:s}),t=i.createBindGroupLayout({label:"Teacher · deformation resources",entries:["uniform","read-only-storage","read-only-storage","read-only-storage","read-only-storage","storage"].map((h,z)=>({binding:z,visibility:GPUShaderStage.COMPUTE,buffer:{type:h}}))}),r=i.createPipelineLayout({bindGroupLayouts:[t]}),[o,f]=await Promise.all(["skin","normals"].map(h=>i.createComputePipelineAsync({label:"Teacher · "+h,layout:r,compute:{module:n,entryPoint:h,constants:{lanes:J}}}))),{STORAGE:a,UNIFORM:c,COPY_DST:l,COPY_SRC:g,VERTEX:m}=GPUBufferUsage,v=i.queue,x=[],d=new Map,u=new Float32Array(8+be*12),p={vertices:0,dispatches:0,uploadBytes:0,positionBytes:0,writeCalls:0,allocatedBytes:0,pageCount:0};let b=!1,w=0,A=0,T=0,F=0,R=0;const P=new Float32Array(8);function B(h,z,k){return p.allocatedBytes+=z,i.createBuffer({label:"Teacher · "+h,size:z,usage:k})}const U=B("joints and wind",u.byteLength,c|l);function O(h,z){let k=x.find(L=>L.n+h<=V&&L.corners+z<=6*V&&L.slots<ye);if(k)return k;const M=new Uint32Array(2*(V/J+ye)),y=B("work ranges",M.byteLength,a|l),E=B("vertex topology",V*8,a|l),S=B("cyclic triangle pairs",V*6*4,a|l),C=B("joint space",V*12,a|l),N=B("posed attributes",V*se,a|m|g),W=i.createBindGroup({label:"Teacher · skin batch",layout:t,entries:[U,y,E,S,C,N].map((L,Z)=>({binding:Z,resource:{buffer:L}}))});return k={values:new Float32Array(V*3),n:0,corners:0,slots:0,groups:0,jobs:M,tasks:y,meta:E,pairs:S,working:C,vertex:N,group:W,dirty:[]},x.push(k),p.pageCount=x.length,k}function D(h,z){if(b)throw Error("骨架求解器已釋放。");if(d.has(h))return d.get(h).view;const{geometry:k}=h.mesh,M=k.attributes.position.count,y=O(M,k.index.array.length),{meta:E,pairs:S,fine:C,maxBone:N,repaired:W}=Be(h,z,y.corners),L=y.n,Z=h.area==="ponytail"?rt:h.area==="fringe"?it:0,oe=y.values.subarray(L*3,(L+M)*3);oe.set(k.attributes.position.array);const ce={vertex:y.vertex,offset:L*se,count:M,stride:se,fine:C,working:oe,repaired:W};return v.writeBuffer(y.meta,L*8,E),v.writeBuffer(y.pairs,y.corners*4,S),y.n+=M,y.corners+=S.length,y.slots++,d.set(h,{page:y,view:ce,start:L,maxBone:N,mode:Z,flags:0,initialized:!1,queued:!1,upload:null,last:null,rigVersion:-1,windVersion:-1}),ce}function q(h,z,k,M){if(h.length%12||!h.length||h.length>be*12)throw Error("關節矩陣長度錯誤。");let y=T*12!==h.length;if(!y){for(let S=0;S<h.length;S++)if(u[8+S]!==h[S]){y=!0;break}}y&&(F++,u.set(h,8),T=h.length/12,A=32+h.length*4);const E=z.Heading*Math.PI/180;P[0]=Math.cos(E),P[1]=Math.sin(E),P[2]=z.Wind,P[3]=z.Wind?k*z.Tempo*2.4:0,P[4]=(z.Fan-M)*.66,P[5]=1-z.Drape,P[6]=1-z.LockGuide;for(let S=0;S<7;S++)if(u[S]!==P[S]){u.set(P),R++,A=Math.max(A,32);break}}function G(h,z){if(!h)return!1;for(let k=0;k<h.length;k++)if(h[k]!==z[k])return!1;return!0}function _(h,z,k=!0,M=!1){const y=d.get(h);if(!y||y.maxBone>=T)throw Error("分件尚未綁定至有效骨架。"+h.id);const E=!!(y.flags&xe)!=!!M;if(k||!y.initialized||E){if(!(z instanceof Float32Array)||z.length!==y.view.count*3)throw Error("分件座標長度錯誤。"+h.id);y.upload=G(y.last,z)?null:z}!y.upload&&!E&&!y.queued&&(M||y.rigVersion===F&&(!y.mode||y.windVersion===R))||(y.flags=y.start|y.mode|(M?xe:0),y.queued||(y.page.dirty.push(y),y.queued=!0,w++))}function K(h,z,k,M){v.writeBuffer(h,z,k.buffer,k.byteOffset,M),p.uploadBytes+=M,p.writeCalls++}function ae(h,z,k){const M=(k-z)*12;v.writeBuffer(h.working,z*12,h.values.buffer,z*12,M),p.uploadBytes+=M,p.writeCalls++}function ze(h){let z=0,k=!1;const M=h.jobs;let y=0,E=0;for(const S of h.dirty){const{count:C}=S.view;S.upload&&(S.upload===S.view.working?(E!==S.start&&(E>y&&ae(h,y,E),y=S.start),E=S.start+C):K(h.working,S.start*12,S.upload,C*12),p.positionBytes+=C*12,S.last??=new Float32Array(C*3),S.last.set(S.upload),S.upload=null,S.initialized=!0);const N=C<<16>>>0,W=Math.ceil(C/J);if(M[z]!==S.flags||M[z+1]!==N){k=!0;for(let L=0;L<C;L+=J)M[z++]=S.flags,M[z++]=N|L}else z+=W*2;S.queued=!1,S.rigVersion=F,S.windVersion=R,p.vertices+=C}return E>y&&ae(h,y,E),h.dirty.length=0,(k||h.groups!==z/2)&&K(h.tasks,0,M,z*4),h.groups=z/2,h.groups}function ke(h,z){if(p.vertices=p.dispatches=p.uploadBytes=p.positionBytes=p.writeCalls=0,!w||b)return!1;A&&K(U,0,u,A),A=w=0;const k=h.beginComputePass({label:"Teacher · pose then surface normals",timestampWrites:z});for(const M of x){if(!M.dirty.length)continue;const y=ze(M);k.setBindGroup(0,M.group),k.setPipeline(o),k.dispatchWorkgroups(y),k.setPipeline(f),k.dispatchWorkgroups(y),p.dispatches+=2}return k.end(),!0}function Se(){if(!b){b=!0,U.destroy();for(const h of x)for(const z of[h.tasks,h.meta,h.pairs,h.working,h.vertex])z.destroy();d.clear(),x.length=0,p.allocatedBytes=p.pageCount=0}}return{attach:D,begin:q,move:_,get:h=>d.get(h)?.view,encode:ke,dispose:Se,stats:p}}async function ot(){const i=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(!i||i.info?.isFallbackAdapter||i.isFallbackAdapter)throw Error("沒有可用的硬體介面");const e=i.features.has("timestamp-query")?["timestamp-query"]:[];return i.requestDevice({label:"Teacher Studio",requiredFeatures:e})}async function dt(i,e){const s=new Ue;let n,t,r,o,f=null,a=!1,c=!1,l=0,g=!1;function m(d){a||f||(f=d,c&&e.onLost?.(d))}function v(){a||(a=!0,l++,r?.dispose(),o?.dispose(),t?.dispose(),n?.destroy())}function x(d,u,p=1){a||d<1||u<1||(s.resize(d,u),r.resize(d,u,p))}try{if(n=await ot(),n.lost.then(({reason:d,message:u})=>m(Error(u||"GPU "+d))),n.addEventListener("uncapturederror",d=>{d.preventDefault(),m(d.error)}),t=await at(n),r=await st(i,{device:n,deformer:t,onError:m,quality:e.quality}),o=await Ee({...e,deformer:t},d=>r.attach(d)),e.initialActor&&s.setActor(e.initialActor),x(i.clientWidth||i.width,i.clientHeight||i.height,window.devicePixelRatio),f)throw f;i.dataset.engine="WebGPU",c=!0}catch(d){throw v(),d}return{get controls(){return o?.controls},resize:x,dispose:v,stats:r.stats,geometryStats:t.stats,setCamera(d){s.setCamera(d)},setQuality(d){r.setQuality?.(d),s.dirty=!0},async setActor(d){const u=++l;try{if(await o.setActor(d),a||u!==l)return;s.setActor(d),g=!0}catch(p){if(!a&&u===l)throw p}},blink(d="LR"){a||(o.blink(d),s.dirty=!0)},render(d,u,p){if(!(a||f))try{const b=o.update(d,u,p);if(!b||!b.moved&&!s.dirty&&!r.needsRender())return;const w=g||s.dirty||b.motionChanged;s.fit(o.surfaces,b),r.draw(s,b,o.surfaces,p,w),g=!1}catch(b){m(b)}}}}export{dt as createDirect};
