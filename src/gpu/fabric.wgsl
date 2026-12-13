// Integrate the triangular raglan seam profile across the raster footprint.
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
