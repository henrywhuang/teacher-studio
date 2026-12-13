@group(1) @binding(0) var smoothFilter: sampler;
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
