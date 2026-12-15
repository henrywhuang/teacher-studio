import{B as _,D as E,W as D,a as L,V as z,S as A,N as j,C as H,b as G,c as q,d as N,M as K,O,e as $,f as W,g as Y,h as Q,F as J,i as X,j as Z}from"./three-Dm9MErgW.js";import{t as ee,n as te,f as ae,e as oe,y as re,b as ie,k as I,g as se,c as ne,s as le,F as ue,d as ce,p as fe}from"./actor-Dkfuafi5.js";import"./index-DpIp99ql.js";function he({area:s,mesh:i}){if(!["fringe","crown","ponytail","lash","brow"].includes(s))return null;const{geometry:e}=i,t=e.attributes.position,a=e.index.array,o=[];for(let l=0;l<a.length;){const n=a[l],u=a[l+2]-n-1;if(u<3||u>64||a[l+1]!==n+1||a[l+3]!==n||a[l+5]!==n+u||a[l+6*u-5]!==n)return null;u===3&&(o[o.length-1]!==n&&o.push(n),o.push(n+3)),l+=6*u}if(!o.length)return null;const r=new _(new Float32Array(t.count*4),4);for(let l=3;l<r.array.length;l+=4)r.array[l]=1;e.setAttribute("radial",r.setUsage(E));let c=-1;return function(){if(c===t.version)return;c=t.version;const n=t.array,u=r.array;for(let v=0;v<o.length;v++){const h=o[v]*3;let d=o[v]*4;const m=(n[h]+n[h+3]+n[h+6])/3,p=(n[h+1]+n[h+4]+n[h+7])/3,y=(n[h+2]+n[h+5]+n[h+8])/3;for(let S=h;S<h+9;S+=3){const T=n[S]-m,x=n[S+1]-p,k=n[S+2]-y;u[d++]=T,u[d++]=x,u[d++]=k,u[d++]=Math.sqrt(T*T+x*x+k*k)}}r.needsUpdate=!0}}const de=`
varying vec2 vUv;
uniform highp sampler2D uDepth;
uniform sampler2D uFilm;
uniform highp sampler2D uShadow;
uniform mat4 uLightMatrix;
uniform vec3 uRight, uUp, uView, uTarget;
uniform vec2 uSpan, uPixel;
uniform vec2 uShadowScale;

float occlusion(vec2 uv, float z) {
  float valley = 0.;
  vec2 axis = vec2(.86803, .49652);
  mat2 turn = mat2(-.737369, .67549, -.67549, -.737369);
  for (int i = 0; i < 9; ++i) {
    float f = (float(i) + .45) / 9.;
    float radius = .0012 + .022*f*f;
    // Opposing integer taps remove the slope of a planar surface.
    vec2 off = floor(.5 + axis * radius / uSpan / uPixel) * uPixel;
    vec2 dz = 8. * (z - vec2(texture2D(uDepth, uv+off).r,texture2D(uDepth, uv-off).r));
    float confidence = 1. - smoothstep(.019, .053, max(abs(dz.x),abs(dz.y)));
    valley += confidence * smoothstep(.00023 + radius*.074,.0016 + radius*.88, dz.x+dz.y);
    axis = turn * axis;
  }
  return min(1., valley*.165);
}

float shadow(vec3 p) {
  float edge = max(abs(p.x-.5),abs(p.y-.5));
  if (edge >= .5) return 0.;
  float blocker = 0.;
  vec2 d = vec2(.315, .949);
  mat2 turn = mat2(-.737369, .67549, -.67549, -.737369);
  float stepSize = uShadowScale.x;
  float metres = uShadowScale.y;
  float width = max(1.5*stepSize,.0023/metres);
  for (int j = 0; j < 9; ++j) {
    vec2 offset = d * sqrt((.4+float(j))/9.) * width;
    float gap = (p.z-texture2D(uShadow,p.xy+offset).r)*8.;
    float bias = .00068 + metres * stepSize;
    blocker += smoothstep(bias, bias+.004, gap);
    d = turn*d;
  }
  return (1. - smoothstep(.39, .50, edge)) * (blocker / 9.);
}
void main() {
  float depth = texture2D(uDepth,vUv).r;
  if (depth >= .999995) { gl_FragColor = vec4(0.); return; }
  vec2 plane = uSpan * (vUv-.5);
  vec3 point = uTarget + uRight*plane.x + uUp*plane.y + uView*(.5-depth)*8.;
  vec3 light = (uLightMatrix*vec4(point,1.)).xyz*.5 + .5;
  // One remaining channel carries diffuse energy for the short-range
  // red/green scatter on skin. The final pass rejects strong edges.
  vec4 paint = texture2D(uFilm, vUv);
  float energy = dot(paint.rgb,vec3(.34,.53,.13))/max(.2,paint.a);
  gl_FragColor = vec4(shadow(light),occlusion(vUv, depth),energy,1.);
}`,ve=`
varying vec2 vUv;
uniform sampler2D uImage;
uniform vec2 uAxis;
void main() {
  vec4 v = .22702703 * texture2D(uImage,vUv);
  vec2 offset = 1.38461538*uAxis;
  v += .31621622*(texture2D(uImage,vUv-offset)+texture2D(uImage,vUv+offset));
  offset = 3.23076923*uAxis;
  v += .07027027*(texture2D(uImage,vUv-offset)+texture2D(uImage,vUv+offset));
  gl_FragColor = v;
}`;function U(s,i,e){return new A({name:"Diffusion",vertexShader:s,fragmentShader:i,uniforms:e,depthWrite:!1,depthTest:!1,blending:j,toneMapped:!1})}class me{result=new D(1,1,{depthBuffer:!1});buffer=new D(1,1,{depthBuffer:!1});axis=new L;pixel=new L;target=new z;constructor(i,e,t,a){this.estimate=U(i,de,{...e,uDepth:{value:a.depthTexture},uFilm:{value:a.texture},uTarget:{value:this.target},uSpan:{value:t},uPixel:{value:this.pixel}}),this.blur=U(i,ve,{uImage:{value:null},uAxis:{value:this.axis}})}resize(i,e){this.pixel.set(1/i,1/e);const t=Math.ceil(i*.38),a=Math.ceil(e*.38);this.result.setSize(t,a),this.buffer.setSize(t,a)}draw(i,e,t,a,o){this.target.copy(o.target);const r=a.material;try{a.material=this.estimate,i.setRenderTarget(this.result),i.render(e,t),a.material=this.blur;const c=Math.min(2.7,Math.max(.96,.00245*this.result.height/o.height));for(const l of[!0,!1])this.axis.set(l?c/this.result.width:0,l?0:c/this.result.height),this.blur.uniforms.uImage.value=(l?this.result:this.buffer).texture,this.blur.uniformsNeedUpdate=!0,i.setRenderTarget(l?this.buffer:this.result),i.render(e,t)}finally{a.material=r}}dispose(){this.result.dispose(),this.buffer.dispose(),this.estimate.dispose(),this.blur.dispose()}}const V=`
varying vec2 vUv;
void main() {
  vUv = position.xy * .5 + .5;
  gl_Position = vec4(position.xy, 0., 1.);
}`,pe=`
varying vec2 vUv;
uniform sampler2D uFilm;
uniform sampler2D uLight;
uniform highp sampler2D uDepth;
uniform vec2 uSpan;
uniform float uPitch;
uniform vec3 uCentre[7];
uniform vec3 uConic[7];

// The soft light is filtered in a reduced buffer. Recover only the short
// contact under a rolled edge from full-resolution, opposing depth samples.
// A linear slope cancels, so a smooth sleeve cannot acquire a false seam.
float ridge(vec2 off,float depth) {
  vec2 gap = 8.*(depth - vec2(texture2D(uDepth,vUv+off).r,texture2D(uDepth,vUv-off).r));
  float confidence = 1. - smoothstep(.021,.046,max(abs(gap.x),abs(gap.y)));
  return confidence * smoothstep(.0011,.0041,gap.x+gap.y);
}
float underfold() {
  vec2 resolution = vec2(textureSize(uDepth,0));
  vec2 s = max(vec2(1.),floor(.5 + .0022*resolution/uSpan))/resolution;
  float depth = texture2D(uDepth,vUv).r;
  float vertical = ridge(vec2(0.,s.y),depth);
  float horizontal = ridge(vec2(s.x,0.),depth);
  float across = max(ridge(s,depth),ridge(vec2(s.x,-s.y),depth));
  return max(max(vertical,horizontal),across);
}

float contact(vec2 uv) {
  if (uPitch < -.12) return 0.;
  float weight = 0.;
  for (int j = 0; j < 7; ++j) {
    vec2 d = uv-uCentre[j].xy;
    vec3 metric = uConic[j];
    float dist = metric.x * d.x*d.x + metric.y * d.x*d.y + metric.z * d.y*d.y;
    if (dist < 8.) weight += uCentre[j].z * exp(-max(0.,dist));
  }
  return min(.71,weight) * smoothstep(-.12, .006, uPitch);
}

void main() {
  vec4 sampleColor = texture2D(uFilm, vUv);
  vec3 actor = sampleColor.rgb;
  if (sampleColor.a > .1) {
    vec4 shade = texture2D(uLight,vUv);
    vec2 factors = shade.rg/max(.13,shade.a);
    float skin = smoothstep(.46,.78,actor.r) * smoothstep(.035,.17,actor.r-actor.b);
    float local = dot(actor,vec3(.34,.53,.13));
    float change = shade.b/max(.1,shade.a) - local;
    float safe = skin * (1. - smoothstep(.075,.23,abs(change))) * smoothstep(.65,.98,sampleColor.a);
    actor += vec3(.24,.136,.071)*safe*change;
    vec3 castShadow = mix(vec3(.207),vec3(.06,.113,.142),skin);
    vec3 ao = mix(vec3(.253),vec3(.126,.17,.194),skin);
    float enamel = smoothstep(.88,.985,actor.r)*(1.-smoothstep(.11,.19,actor.r-actor.b));
    // A tailored fold shadows the underlying worsted more strongly than
    // it shadows wool that faces the open room. Both factors come from
    // the current light and camera depths, including during a costume edit.
    float darkTwill = smoothstep(.119,.206,actor.b-actor.r)*(1.-smoothstep(.57,.75,actor.b));
    float fold = 0.;
    if (darkTwill > .01 && factors.y > .021) {
      float broad = smoothstep(.092,.63,factors.y);
      float crisp = underfold() * smoothstep(.021,.157,factors.y);
      float suit = smoothstep(.154,.235,actor.b-actor.r);
      fold = darkTwill * (.284*broad + .274*crisp)*(1.-.54*suit);
    }
    vec3 loss = (factors.x*castShadow + factors.y*ao)*(1.-.56*enamel);
    actor *= 1. - min(vec3(.89),loss + fold);
  }
  float floorAlpha = (1. - sampleColor.a) * contact(vUv);
  gl_FragColor = vec4(actor + vec3(.144,.109,.093)*floorAlpha,sampleColor.a+floorAlpha);
}`,B=()=>Array.from({length:7},()=>new z);function ge(s,i,e){let t=1/0;for(const{area:a,side:o,mesh:r}of s){if(o!==i||!r.visible||a!=="sole"&&a!=="shoe")continue;const c=r.geometry.boundingBox;c&&(t=Math.min(t,c.min.z))}return Number.isFinite(t)?t:e.z-.1}class be{camera=new H;scene=new G;quad=new q;centres=B();conics=B();span=new L;constructor(i,e){this.frame=new D(1,1,{samples:i,depthTexture:new N(1,1),generateMipmaps:!1}),this.frame.texture.name="Film",this.frame.depthTexture.name="Camera depth",this.illumination=new me(V,e,this.span,this.frame),this.material=new A({name:"Contact",vertexShader:V,fragmentShader:pe,uniforms:{uFilm:{value:this.frame.texture},uLight:{value:this.illumination.result.texture},uDepth:{value:this.frame.depthTexture},uSpan:{value:this.span},uPitch:{value:0},uCentre:{value:this.centres},uConic:{value:this.conics}},blending:j,depthTest:!1,depthWrite:!1,toneMapped:!1}),this.quad.setAttribute("position",new _(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));const t=new K(this.quad,this.material);t.frustumCulled=!1,this.final=t,this.scene.add(t)}resize(i,e){this.frame.setSize(i,e),this.illumination.resize(i,e)}project(i,e,t,a,o,r,c,l,n,u){const{right:v,up:h,target:d,width:m,height:p}=e,y=.5+((t-d.x)*v.x+(a-d.y)*v.y)/m,S=.5+((t-d.x)*h.x+(a-d.y)*h.y-d.z*h.z)/p;this.centres[i].set(y,S,u);const T=(o*v.x+r*v.y)*c,x=(o*h.x+r*h.y)*c,k=(o*v.y-r*v.x)*l,M=(o*h.y-r*h.x)*l,f=n*n+.57*(p/this.frame.height)**2,b=(T*T+k*k+f)/(m*m),P=(x*x+M*M+f)/(p*p),F=(T*x+k*M)/(m*p),C=Math.max(1e-16,b*P-F*F);this.conics[i].set(.5*P/C,-F/C,.5*b/C)}projectFeet(i,{points:e},t){let a=0,o=0,r=0,c=0;for(const h of["L","R"]){const d=e["foot."+h],m=e["toe."+h];let p=m.x-d.x,y=m.y-d.y;const S=Math.max(.001,Math.hypot(p,y));p/=S,y/=S;const T=Math.max(0,ge(t,h,d)),x=Math.exp(-Math.min(T,.8)*65),k=(M,f,b,P,F)=>{this.project(c++,i,d.x+p*M,d.y+y*M,p,y,f,b,P,F*x)};k(-.018,.035,.025,.0035,.54),k(.121,.051,.035,.0033,.56),k(.064,.122,.066,.015,.192),o+=x*(d.x+.058*p),r+=x*(d.y+.058*y),a+=x}const l=1/Math.max(1e-4,a),n=e["foot.L"],u=e["foot.R"],v=Math.min(.58,.29+Math.hypot(n.x-u.x,n.y-u.y)*.16);this.project(6,i,o*l,r*l,1,0,v,.195,.044,Math.min(.142,a*.141))}resolve(i,e,t,a){this.span.set(e.width,e.height),this.material.uniforms.uPitch.value=e.towards.z,t.track?ee(t.points,a,(o,...r)=>this.project(o,e,...r)):this.projectFeet(e,t,a),this.illumination.draw(i,this.scene,this.camera,this.final,e),i.setRenderTarget(null),i.render(this.scene,this.camera)}dispose(){this.frame.dispose(),this.illumination.dispose(),this.quad.dispose(),this.material.dispose()}}class xe{camera=new O(-1,1,1,-1,te,ae);blocker=new $({colorWrite:!1,side:W});target=new z;right=new z;up=new z;constructor(i,e){this.camera.layers.set(1),this.light=i,this.buffer=new D(e,e,{depthTexture:new N(e,e),generateMipmaps:!1}),this.buffer.depthTexture.name="Northlight",i.uShadow.value=this.buffer.depthTexture,i.uShadowScale.value.x=1/e}draw(i,e,t,a){const o=this.light,{points:r}=a,{right:c,up:l,towards:n,view:u}=t;o.uView.value.copy(n),o.uRight.value.copy(c),o.uUp.value.copy(l),o.uHead.value.copy(r.head),o.uCrown.value.copy(r.up),o.uFunnel.value=a.funnel??0,o.uMouth.value.set(a.lipDepth??.097,a.lipLevel??-.073,a.aperture??0),o.uLeft.value.crossVectors(r.up,r.forward).normalize(),o.uClosed.value.set(a.blinkL,a.blinkR);const v=(p,y,S,T,x)=>p.set(0,0,x).addScaledVector(c,y).addScaledVector(l,S).addScaledVector(n,T).normalize(),h=v(o.uKey.value,.49,.48,1.03,.15);v(o.uFill.value,-.68,.24,.58,.07),v(o.uRim.value,.67,.49,-.37,.12);const{target:d}=this;let m;switch(u.focus){case"head":d.copy(r.head),m=.85;break;case"bust":d.copy(r.head).addScaledVector(l,-.28),m=1.49;break;case"hand.L":case"hand.R":d.copy(r[u.focus]),m=.72;break;default:d.copy(r.head).lerp(r["foot.L"],.25).lerp(r["foot.R"],.25),m=2.76}this.right.crossVectors(l,h).normalize(),this.up.crossVectors(h,this.right),oe(this.camera,d,this.right,this.up,h,m,m),o.uShadowScale.value.y=m,o.uLightMatrix.value.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse),i.setRenderTarget(this.buffer),e.overrideMaterial=this.blocker;try{i.render(e,this.camera)}finally{e.overrideMaterial=null}}dispose(){this.blocker.dispose(),this.buffer.dispose()}}const ye=`
attribute vec3 lidColor;
attribute vec3 cloth;
attribute vec3 cut;
attribute vec3 stitch;
attribute float mask;
#ifdef PALM_LIGHT
uniform vec4 uPalm[40];
float palmShade(vec3 p,vec3 n) {
  float sum = 0.;
  for (int j=0;j<40;j+=2) {
    vec4 a = uPalm[j], b = uPalm[j+1];
    vec3 axis = b.xyz-a.xyz;
    vec3 d = a.xyz-p+axis*clamp(dot(p-a.xyz,axis)*b.w,0.,1.);
    float q = 1./max(dot(d,d),1.e-10);
    float fraction = clamp(a.w*q,0.,1.);
    sum += max(0.,dot(n,d))*sqrt(q*fraction)*fraction;
  }
  return sum/(.66+sum);
}
#endif
#ifdef FINE_FIBRE
attribute vec4 radial;
uniform float uFootprint;
uniform vec3 uView;
varying float vCoverage;
#endif

varying vec3 vPos, vNormal;
varying vec3 vPaint, vClosure;
varying vec3 vThread, vCut, vStitch;
varying vec3 vTexture;

void main() {
  vPos = position;
  vNormal = normal;
  vPaint = color.rgb;
  vClosure = lidColor - color.rgb;
  vThread = cloth;
  vCut = cut;
  #ifdef PALM_LIGHT
    vCut.x = palmShade(position,normal);
  #endif
  vStitch = stitch;
  vTexture = vec3(uv, mask);

  vec3 surface = position;
  #ifdef FINE_FIBRE
    // Conserve projected coverage while widening the integration kernel.
    // Never change depth, so the skin and hair still occlude each other.
    float width = max(1.e-9, radial.w);
    float kernel = max(width, uFootprint);
    vCoverage = radial.w / kernel;
    vec3 offset = radial.xyz * (kernel/width - 1.);
    surface += offset - uView * dot(uView,offset);
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * vec4(surface, 1.0);
}`,we=`
uniform int uSurface;
#ifdef FINE_FIBRE
varying float vCoverage;
#endif
uniform vec3 uRight, uUp, uView;
uniform vec3 uKey, uFill, uRim;
uniform vec3 uHead, uLeft, uCrown;
uniform float uFunnel;
uniform vec3 uMouth;
uniform vec2 uClosed;

uniform sampler2D uAtlas;
uniform float uPaint, uLid, uWeave, uGroom;
varying vec3 vPos, vNormal;
varying vec3 vPaint, vClosure;
varying vec3 vThread, vCut, vStitch;
varying vec3 vTexture;

vec3 unit(vec3 v) {
  return v * inversesqrt(max(dot(v, v), 1e-24));
}
float pos(float x) { return max(0., x); }
float sat(float x) { return clamp(x, 0., 1.); }
float pin(float t, float centre, float width) {
  float u = (t - centre) / width;
  return exp(-u * u);
}

// The iris stores coordinates in the corneal tangent plane. Build the
// tangent from moving surface derivatives, then reflect the window in it.
vec3 cornealGleam(vec3 dye, vec3 normal, float ndv) {
  vec2 tx = dFdx(vThread.xy), ty = dFdy(vThread.xy);
  float det = tx.x * ty.y - tx.y * ty.x;
  vec3 tangent = dFdx(vPos) * ty.y - dFdy(vPos) * tx.y;
  tangent -= normal * dot(normal, tangent);
  tangent = unit(tangent) * sign(det);
  vec3 bitangent = cross(normal, tangent);
  vec3 window = unit(uView + vec3(.1333, -.9538, .2693));
  vec2 centre = 28. * vec2(dot(window, tangent), dot(window, bitangent));
  vec2 xy = vThread.xy - centre;
  float radius = length(xy);
  float px = min(4., .35 * length(fwidth(vThread.xy)));
  float edge = smoothstep(.05, .4, ndv);
  float halo = .135 * (1. - smoothstep(4., 12.75 + px, radius));
  float core = 1. - smoothstep(max(.35, 3.9 - px), 8.8 + px, radius);
  vec2 bounce = xy - vec2(-9.5, -8.);
  float soft = 1. - smoothstep(.6,3.6 + .5*px,length(bounce));
  dye = mix(dye, vec3(.84, .86, .95), (halo + .26*soft) * edge);
  return mix(dye, vec3(.985, .98, 1.), core * edge * step(1e-9, abs(det)));
}

// Band-limit the grain in the strand's own coordinates. Its phase stays
// attached to the same fibres as they curve in the breeze or turn in light.
float wave(float phase) {
  return sin(phase) * (1. - smoothstep(.77, 3.6, fwidth(phase)));
}

${se}

vec3 hairLight(vec3 pigment, vec3 normal, vec3 halfDir, float gloss) {
  #ifdef FINE_FIBRE
    return pigment + vec3(.025,.021,.019) * gloss;
  #else
    vec2 dx = dFdx(vTexture.xy), dy = dFdy(vTexture.xy);
    float det = dx.x*dy.y - dx.y*dy.x;
    vec3 dP = dFdx(vPos)*dy.y - dFdy(vPos)*dx.y;
    if (abs(det) < 1.e-12) {
      dP = dFdx(vPos)*dFdx(vThread.z) + dFdy(vPos)*dFdy(vThread.z);
    } else {
      dP *= sign(det);
    }
    vec3 flow = unit(dP - normal * dot(normal, dP));
    float fibre = vThread.x + .54*vThread.y;
    float streak = wave(1.29*fibre + .58*sin(vThread.z*1.41 + .08*fibre));
    float satin = wave(3.93*fibre + .5*sin(.86*fibre + vThread.z));
    float hair = wave(8.63*fibre + .35*sin(1.16*vThread.z + 1.24*fibre));
    float fine = threadNoise(1.27*vThread) + .44*threadNoise(2.54*vThread);
    float grain = .33*streak + .32*satin + .17*hair + .72*fine;
    // Keep the broad reflection on the brushed direction while the
    // smaller secondary lobe follows the moving fill.
    vec3 room = unit(uView + unit(vec3(.42,-1.,.66)));
    float roomAngle = dot(flow,room) + .095*grain;
    float c = dot(flow,halfDir) + .095*grain;
    float lobe = .54*pin(roomAngle,-.095,.157) + .43*pin(c,-.095,.136) + .30*pin(c,.19,.235);
    float spec = mix(gloss, lobe, smoothstep(.25, .9, length(flow)));
    float facing = smoothstep(-.2, .84, dot(uKey, normal));
    float scatter = .81 + .19 * wave(.39*vThread.x - .31*vThread.y);
    vec3 base = pigment * (.956 + grain*.31);
    return base + vec3(.088,.074,.068) * (.97 + .31*grain) * scatter * facing * spec;
  #endif
}

vec3 fabric(vec3 pigment, bool yoga) {
  vec2 thread = vTexture.xy * uWeave;
  vec3 p = yoga ? vThread : vec3(thread, dot(thread, vec2(-.26,1.05)));
  float warp = 1.28 * (p.x + .79 * p.y);
  float weft = 1.61 * p.z;
  float rate = max(fwidth(warp), fwidth(weft));
  float weavable = 1. - smoothstep(.53, 3.2, rate);
  float grain = sin(warp) * sin(weft + .71 * sin(warp));
  float coarse = wave(.297*p.x + 1.32*sin(.175*p.y)) * wave(.284*p.z);
  float modulation = .096 * grain * weavable + .029 * coarse;
  if (!yoga) {
    float twill = wave(.66*p.x - .32*p.z + .65*sin(.12*p.x));
    modulation += .019*twill;
  }
  if (yoga) {
    vec3 w = vec3(2.9,3.2,2.6);
    vec3 valley = (1. - smoothstep(vec3(0.),w,abs(vCut))) * vStitch;
    vec3 ridge = (1. - smoothstep(vec3(.3),vec3(2.3),abs(abs(vCut)-w-1.45))) * vStitch;
    float edge = max(max(ridge.x,ridge.y),ridge.z);
    float seam = max(max(valley.x,valley.y),valley.z);
    modulation += (.11 + .04 * sin(p.z + .26 * p.x)) * edge - .32 * seam;
  }
  if (!yoga && pigment.r > .75)
    return pigment * vec3(1.009,1.014,1.027) * (1. + .22*modulation);
  return pigment * (1. + modulation);
}

vec3 brushedMetal(vec3 n, vec3 tint, float ndv) {
  vec3 refl = reflect(-uView, n);
  float x = dot(refl,uRight), y = dot(refl,uUp);
  float room = .23 + .26 * smoothstep(-.27, .38, y);
  room += .37 * pin(x + y * .33, .37, .16) + .36 * pin(y, -.23, .12);
  room += .52 * pin(y - x * .08, .81, .08);
  return mix(tint, room * vec3(.95,.98,1.04), .67) + .2 * pow(1. - ndv, 3.);
}

// Inputs are authored as display-referred sRGB. Preserve painted colour
// relationships while adding soft geometric modulation and broad highlights.
// Keep this material response in step with gpu/surface.wgsl.
// Bound ear normals share the head frame and carry the amount of
// temporal skin in their length. Other surfaces retain their charts.
float faceWeight() {
  if (uSurface == 2) return sat(length(vThread));
  return uSurface == 1 ? 1. : 0.;
}

vec3 studioFill(vec3 colour, vec3 n, float ambient, float facing,
                vec3 forward, float backlight) {
  vec3 rgb = colour;
  // Use the studio's fixed fill on diffuse material. The softbox
  // travelling with the camera still supplies glints and casts shadows.
  float tissue = faceWeight();
  float deficit = 1.-ambient;
  float slope = n.x*n.x;
  float diagonal = n.x*n.y;
  float edge = 1.-facing;
  float bank = 0.;
  if (uSurface == 14) {
    switch (uPattern) {
      case 0: {
        if (vPaint.r > .75) {
          bank = 1.36*deficit + .188*n.z - .47*slope - .11*n.z*n.z - .042
               + .12*smoothstep(.075,.245,deficit);
        }
        break;
      }
      case 1:
      case 3: {
        bank = 1.55*deficit + .12*n.z - .13*slope + .037*n.x - .022*n.y - .019;
        break;
      }
      case 2: {
        bank = 1.51*deficit + .36*n.z - .19*diagonal - .19*n.z*n.z - .08;
        break;
      }
      case 6: {
        if (vPaint.r > .32) {
          bank = 1.83*deficit + .179*n.z - .192*diagonal - .084*edge - .041;
        }
        break;
      }
      default: break;
    }
  }
  if (uSurface == 13) {
    bank = 1.62*deficit + .22*n.z - .1*slope - .129*edge - .047;
  }
  if (uSurface == 1 || uSurface == 2) {
    float faceLight = 1.-smoothstep(.21,.62,-n.z)*backlight;
    float falloff = faceLight*(1.-smoothstep(.09,.51,vCut.z));
    float cool = .48*deficit + .094*n.z - .087*n.z*n.z - .032*slope;
    bank = tissue*falloff*(cool + .036*n.x + .052*diagonal - .017*edge - .008);
    float collar = smoothstep(.25,.71,vCut.z);
    rgb += vec3(.010,.004,.001)*collar;
  }
  if (uSurface == 11 || uSurface == 12) {
    // The part is sheltered by the two raised banks. The lighter
    // highlights of the scalp bake should not get a second full key.
    vec3 rel = vPos-uHead;
    float part = pin(dot(rel,uLeft),.006,.011);
    float level = dot(rel,uCrown);
    float roots = smoothstep(.021,.058,dot(rel,forward)) * pin(level,.113,.018);
    float shade = .286*part*roots*smoothstep(.145,.225,vPaint.r);
    float umber = smoothstep(.142,.273,vPaint.r);
    bank = .046*n.x + .064*diagonal + .067*edge + .021*n.z - .023;
    rgb *= (1.-shade)*mix(vec3(.955,.94,.91),vec3(1.066,1.075,1.065),umber);
  }
  if (uSurface == 22) {
    // The ankle loses the reflected floor light as it rises.
    float high = smoothstep(.19,1.23,vPos.z);
    float fill = .95*deficit + .056*n.y + .11*n.z - .117*slope - .085*edge;
    bank = fill - .026 - .042*diagonal - .065*n.z*n.z;
    rgb *= mix(vec3(1.022,1.012,1.026),vec3(.936,.962,.991),high);
  }
  return rgb * (1.+clamp(bank,-.18,.44));
}

vec3 verticalFill(vec3 colour, vec3 n, float facing, vec3 forward) {
  if (abs(uView.z) <= .18) return colour;
  vec3 answer = colour;
  float edge = 1.-facing;
  // The added ceiling fill fades as the character looks upward.
  // The key light already illuminates the upturned face.
  float rise = sat((uView.z-.18)/.82);
  float low = sat((-uView.z-.18)/.82);
  float sky = rise*rise;
  float floorBounce = low*low;
  if (uSurface == 1 || uSurface == 2) {
    float flux = (1. - smoothstep(.04,.48,forward.z))*sky*(.084+.024*n.z-.012*edge);
    answer += flux*vec3(.83,1.,1.067);
  }
  if (uSurface == 3) {
    // Counter the travelling softbox above the upper plane of the hand.
    answer *= 1. + .106*floorBounce - .143*smoothstep(.18,.91,uView.z);
  }
  if (uSurface == 22) {
    float reach = smoothstep(.25,1.35,vPos.z);
    answer *= 1. + .035*low*(1.-reach) + sky*(.036*(1.-reach)-.112*reach*max(0.,n.z));
  }
  if (uSurface == 11 || uSurface == 12) {
    answer += (.026-.016*n.z)*sky*vec3(1.,.81,.85);
  }
  if (uSurface == 13) {
    float heightWeight = smoothstep(.92,1.78,vPos.z);
    float ceiling = sky*(.05*heightWeight + .016*edge + .001);
    float ground = floorBounce*max(.0,.004+.041*edge+.021*n.z);
    answer += vec3(.82,.958,1.245)*(ceiling+ground);
  }
  return answer;
}

void main() {
  vec3 n = unit(vNormal);
  if (dot(n,n) < .1) n = unit(cross(dFdx(vPos), dFdy(vPos)));
  // A very narrow skinned triangle may locally change winding during a
  // grasp. Face the interpolated normal, not the triangle, towards the eye.
  if (uSurface == 2) {
    vec3 support = uLeft*vThread.x - cross(uLeft,uCrown)*vThread.y + uCrown*vThread.z;
    n = unit((1.-faceWeight())*n + support);
  }
  if (dot(n,uView) < 0.) n = -n;
  float ndv = sat(dot(n,uView));
  float nl = dot(n, uKey);
  float key = sat(.33 + .67 * nl);
  float fill = sat(.55 + .45 * dot(n, uFill));
  float rim = pow(pos(dot(n, uRim)), 2.);
  float grazing = pow(1. - ndv, 3.);
  vec3 halfDir = unit(uKey + uView);
  float sheen = pow(sat(dot(n, halfDir)), 28.);

  float ambient = .60 + .335 * key + .125 * fill + .042 * n.z;
  vec3 forward = cross(uLeft,uCrown);
  float backlight = smoothstep(.08,.86,-dot(forward,uView));
  float roundLip = smoothstep(.1,.81,uFunnel);
  vec3 pigment = vPaint;
  if (uSurface == 3) {
    float d=abs(fract(vThread.x+.5)-.5), gate=sat(vThread.y+.43*vThread.z);
    float soft=1.-smoothstep(.024,.104,abs(fwidth(vThread.x)));
    float folds=1.-smoothstep(0.,.031,d)+.4*(1.-smoothstep(0.,.019,abs(d-.064)));
    pigment*=1.-gate*(1.-smoothstep(0.,.232,d))*vec3(.01,.055,.075);
    pigment*=1.-gate*soft*folds*vec3(.065,.102,.12);
  }
  vec3 rgb;
  if (uSurface <= 4 || uSurface == 22) {
    if (uSurface == 1) {
      float left = smoothstep(-.008,.008,dot(vPos-uHead, uLeft));
      float blink = mix(uClosed.y, uClosed.x, left);
      float closeAmount = sat(2.14*blink);
      if (uPaint > .5) {
        // The open-eye bake has eyeliner. Retract its contribution inside
        // each lid's moving coverage before blending the real closed lid.
        vec2 lids = smoothstep(vec2(.006),vec2(.24),vCut.xy);
        float covered = max(lids.x*sat(2.4*uClosed.x),lids.y*sat(2.4*uClosed.y));
        covered = max(covered, closeAmount * smoothstep(.01,.09,length(vClosure)));
        vec3 bake = texture2D(uAtlas,vTexture.xy).rgb;
        pigment = mix(pigment,bake,sat(vTexture.z)*(1. - covered));
      }
      pigment += vClosure * uLid * closeAmount;
      // The smile crease relaxes as the orbicularis closes in. Blend
      // the rig's second LabialTone in approximate linear light.
      pigment = sqrt(mix(pigment*pigment,vThread*vThread,sat(vStitch.y*roundLip)));
    }
    // Restore room for mobile lighting where the clavicles already
    // carry a broad baked highlight. Preserve the underlying folds.
    float stem = uSurface == 1 ? sat(vCut.z) : 0.;
    float neck = smoothstep(.29,.8,stem);
    float baked = smoothstep(.652,.824,pigment.g);
    float throatTone = smoothstep(.012,.28,stem) * (1.-.34*smoothstep(.54,.94,stem));
    pigment = mix(pigment,vec3(.933,.697,.554),throatTone*(.02+.90*baked));
    float tissue = faceWeight();
    float scatter = uSurface == 2 ? mix(.145,.088,tissue) : .088;
    vec3 glow = vec3(.80,.48,.31) * (scatter * rim + .033 * grazing);
    float bright = mix(.64,.46,tissue);
    rgb = pigment * mix(1.029 - .015*neck, ambient, bright) + glow*(1. - .55*neck);
    float highlight = uSurface == 4 ? .167 : .027 - .018*neck;
    rgb += vec3(1.,.90,.81) * highlight * sheen;
    if (uSurface == 1) {
      // A narrower reflection on vermilion than on the neighbouring skin.
      // Evaluate in the moving skin chart so the lobe follows speech.
      float rose = smoothstep(.3,.39,1. - pigment.g/max(.1,pigment.r));
      float lip = max(.49*vStitch.z,rose * pin(vTexture.x,.54,.134) * pin(vTexture.y,.244,.049));
      float wet = pow(sat(dot(n,halfDir)),69.);
      rgb += vec3(1.,.92,.91) * lip * (.124*wet + .026*sheen);
      rgb += vec3(.04,.021,.016) * lip;
    }
    if (uSurface == 1 || uSurface == 2) {
      vec3 original = rgb;
      rgb += vec3(.0,.008,.016) * (1. - neck);
      rgb += vec3(.026,.039,.044) * sat(-n.z) * (1. - neck);
      // Broad falloff under the cheekbone, attached to the side plane
      // of the jaw so the shading follows a nod and a full head turn.
      float level = dot(vPos-uHead,uCrown);
      float lateral = smoothstep(.025,.059,abs(dot(vPos-uHead,uLeft)));
      float front = dot(vPos-uHead,forward);
      float plane = smoothstep(.035,.078,front)*smoothstep(-.081,-.009,level);
      rgb += pigment*vec3(.026,.021,.012)*plane;
      float hollow = 1. - .84*smoothstep(.017,.058,front);
      hollow += .44*(1.-smoothstep(-.035,-.002,front));
      float jaw = lateral*hollow*(1.-smoothstep(-.047,.006,level))*smoothstep(-.13,-.105,level);
      rgb *= 1. - jaw*smoothstep(.12,.91,abs(dot(n,uLeft))) * vec3(.145,.132,.117);
      rgb = mix(original,rgb,tissue);
    }
    if (uSurface == 1 || uSurface == 2) {
      float earLight = sign(dot(vPos-uHead,uLeft))*dot(uKey,uLeft);
      float shade = .287 - .222*smoothstep(.43,.82,earLight);
      float canopy = uGroom*vStitch.x*mix(shade,.092,tissue);
      rgb *= 1. - vec3(1.,.868,.717)*canopy;
      // As the head turns away, the frontal bank becomes a soft bounce
      // on the jawline. The nape stays sheltered beneath the tied hair.
      float depth = dot(vPos-uHead,forward);
      float side = abs(dot(vPos-uHead,uLeft));
      float cheek = max(smoothstep(.021,.058,side),smoothstep(-.005,.049,depth));
      float opening = smoothstep(-.071,-.011,depth) * cheek;
      float edge = smoothstep(.16,.85,abs(dot(n,uRight)));
      float rimLight = mix(.066,opening*(.072+.101*edge),tissue);
      float shelter = (1.-opening) * (1.-smoothstep(-.064,-.019,depth));
      rgb *= 1. - uGroom*backlight*shelter*vec3(.157,.146,.124);
      // Match the head-relative lighting used by the WebGPU renderer.
      float nape = (1.-smoothstep(-.035,.046,depth))*uGroom;
      float lateralNeck = smoothstep(.012,.042,side)*(1.-smoothstep(.03,.077,depth));
      float jawShade = uGroom*neck*lateralNeck;
      rgb *= 1. - vec3(.045,.036,.029)*jawShade;
      float falloff = neck*(.06+.68*nape)*(.43+.57*backlight);
      rgb *= 1. - vec3(.107,.103,.080)*falloff;
      float level = dot(vPos-uHead,uCrown);
      float occipital = 1.-smoothstep(-.021,.084,depth);
      float drape = smoothstep(-.086,-.018,level);
      float cover = mix(.009,.036,occipital)*(1.-.37*drape);
      rgb *= 1. - vec3(.82,.46,.14)*neck*cover;
      if (uSurface == 2) rgb *= mix(vec3(.985,.983,.985),vec3(1.),tissue);
      float throat = max(neck,1.-smoothstep(-.114,-.064,level));
      rgb += vec3(.97,1.,1.04)*rimLight*backlight*(.57-.65*throat+.18*throat*throat);
      float softbox = smoothstep(.01,.86,-dot(forward,uKey));
      rgb *= 1. - vec3(.078,.082,.081)*softbox*uGroom;
      rgb *= 1. - vec3(.036,.034,.036)*throat*backlight*uGroom;
    }
    if (uSurface == 3) {
      // Second-order diffuse irradiance from the studio lights. Coefficients
      // are fixed in scene space for every posture. The soft shadow field
      // follows the actual knuckles, palm and pads, even between gestures.
      float linear = dot(n,vec3(-.055,.060,.189));
      float mixed = dot(n*n.yzx,vec3(-.090,-.060,.046));
      float axial = dot(n.xy*n.xy,vec2(-.050,.044));
      float light = 0.985 + 1.02*(linear+mixed+axial);
      vec3 relief = vec3(1.) - vCut.x*vec3(.71,.83,.91)*0.86;
      rgb = (pigment*vec3(.986,1.,1.017)*light + vec3(1.,.90,.82)*(.014*sheen+.012*grazing+.011*rim))*relief;
    }
  } else if (uSurface == 5) {
    rgb = pigment * (.898 + .102 * ambient);
    rgb += vec3(.02) * grazing;
  } else if (uSurface == 6) {
    rgb = cornealGleam(pigment, n, ndv);
  } else if (uSurface == 7 || uSurface == 8) {
    rgb = pigment * (.83 + .17 * ambient);
  } else if (uSurface == 9) {
    float number=abs(vThread.x);
    float ahead=sat(dot(n,forward));
    float incisal=smoothstep(.48,.90,vThread.y);
    float occlusion=1.-.174*pow(sat(vThread.z),7.)-.081*(1.-incisal);
    float depth=1.-.297*smoothstep(2.74,4.34,number)-.023*smoothstep(5.,7.,number);
    float light=.738+.319*ahead+.039*max(0.,-dot(n,uCrown))-.014*smoothstep(1.,2.9,number)+.074*smoothstep(3.,4.,number);
    vec3 warm=mix(vec3(1.038,1.075,1.108),vec3(1.075,.984,.965),smoothstep(2.48,4.2,number));
    rgb=pigment*warm*occlusion*depth*light*(vThread.x<0.?.966:1.);
    rgb+=vec3(.037,.035,.034)*sheen*incisal*depth;
    if(number<.5)rgb=pigment*(.58+.60*ahead)*(vThread.y>0.?1.:.83);
    float slit = smoothstep(.062,.23,uFunnel)*(1.-smoothstep(.00018,.0026,uMouth.z));
    rgb *= 1.-.70*slit;
  } else if (uSurface == 10) {
    vec3 tone = mix(vec3(.56,.231,.33),vec3(1.08,1.045,1.11),roundLip);
    rgb = pigment * tone * (.65 + .35*ambient);
    if(vThread.x>.5)rgb=mix(vec3(.469,.194,.197),pigment*vec3(.93,.99,1.),roundLip)*(.72+.28*ambient);
  } else if (uSurface == 21) {
    // Same head-local lip aperture as the WebGPU renderer.
    vec3 rel = vPos-uHead;
    float distanceIn = max(.004,uMouth.x-dot(rel,forward));
    float offAxis = dot(rel,uCrown)-uMouth.y;
    float radius = max(0.,uMouth.z);
    float sky = radius*inversesqrt(radius*radius+distanceIn*distanceIn+offAxis*offAxis);
    float opening = sat(.285 + 1.28*sky);
    vec3 tissue = mix(pigment,vThread*vec3(1.07,1.035,1.08),.53*roundLip);
    rgb = mix(vec3(.095,.026,.026),tissue,opening)*(.8+.2*ambient)
      + vec3(.031,.022,.019)*sheen*sky;
  } else if (uSurface == 11 || uSurface == 12) {
    vec3 lit = hairLight(pigment * (.47 + ambient*.54), n, halfDir, sheen);
    rgb = lit + vec3(.098,.089,.087) * rim;
    rgb += vec3(.041,.039,.04) * grazing + vec3(.005,.008,.011);
    float side = 1.-abs(dot(forward,uView));
    rgb *= 1. - vec3(.12,.117,.101)*backlight - vec3(.094,.088,.071)*side;
    rgb += vec3(.004,.005,.007)*(1.-side)*(1.-backlight);
  } else if (uSurface == 13 || uSurface == 14) {
    vec3 dye;
    if (uPattern == 6) dye = suiting(pigment);
    else if (uPattern == 5) dye = knit(pigment,n);
    else if (uPattern > 0) dye = jacket(pigment,n);
    else dye = fabric(pigment,uSurface == 13);
    float nap = uSurface == 13 ? sqrt(clamp(1. + .39 * n.z, .62, 1.42)) : 1.;
    rgb = dye * nap * ambient;
    vec3 edge = vec3(.056,.060,.064) * rim + vec3(.025,.027,.031) * grazing;
    float lining = uPattern == 1 || uPattern == 2 || uPattern == 4 ? vCut.y : 0.;
    rgb += (edge + .021*sheen) * (1. - .75*lining);
    if (uSurface == 14 && (uPattern == 1 || uPattern == 3)) {
      vec3 radial = vThread - vec3(113.55,1601.39,-127.9);
      float light = 1. / (1.+dot(radial,radial)/182.);
      rgb += vec3(.08,.52,.33)*light*light;
      rgb *= vec3(.955,1.01,1.015);
    }
    if (uSurface == 13 || (uPattern >= 5 && pigment.r < .32)) {
      vec3 absorption = vec3(4.2,7.6,11.);
      if (uPattern == 5) absorption += vec3(1.4,.9,0.);
      if (uPattern == 6) absorption += vec3(5.9,4.5,4.);
      vec3 yarn = -n.y*vec3(5.3,5.9,7.2) + (1.-ndv)*vec3(15.6,16.2,18.3) - absorption;
      rgb = max(.62*rgb, rgb + yarn/255.);
      if (uSurface == 13) rgb += vec3(.021,.022,.028)*key*smoothstep(-.35,.73,-n.y);
    }
  } else if (uSurface == 15 || uSurface == 16) {
    rgb = pigment * ambient;
    rgb += .035 * rim + (uSurface==15 ? .058 : .016) * sheen;
  } else if (uSurface == 17) {
    rgb = brushedMetal(n,pigment,ndv);
    // Ivory dial and graphite indices retain their material underneath
    // the much more reflective rim and bracelet.
    if (pigment.g > .95 && pigment.r-pigment.b > .046) rgb = pigment * (.84 + .16*ambient);
    if (pigment.g < .53) rgb = mix(pigment*(.51 + .29*ambient),rgb,.19);
  } else if (uSurface == 19) {
    if (pigment.g < .92) {
      rgb = mix(brushedMetal(n,pigment,ndv),pigment,.53)+vec3(.001,.068,.062);
    } else {
      float radius = length(vThread.xy);
      float edge = smoothstep(.10,1.21,radius);
      vec3 opal = mix(vec3(.919,1.036,1.043),vec3(.334,.793,.803),edge);
      rgb = opal * (.984+.016*ambient) + .16*sheen + .086*grazing;
    }
  } else {
    rgb = pigment * ambient + .025 * grazing + .065 * sheen;
  }
  rgb *= .79 + .21 * smoothstep(.0005,.034,vPos.z);
  float rear = smoothstep(-.48,.91,n.y);
  if (uSurface == 22)
    rgb *= vec3(.945,.965,.976)-vec3(.156,.146,.14)*rear;
  if (uSurface == 14 && uPattern == 6)
    rgb *= vec3(.882,.909,.906)-vec3(.041,.039,.039)*rear;
  if (uSurface == 14 && uPattern >= 1 && uPattern <= 4)
    rgb *= vec3(.972,.997,.985)-vec3(.178,.126,.133)*rear;
  rgb = studioFill(rgb,n,ambient,ndv,forward,backlight);
  rgb = verticalFill(rgb,n,ndv,forward);
  float alpha = 1.;
  #ifdef FINE_FIBRE
    alpha = clamp(vCoverage,0.,1.);
  #endif
  gl_FragColor = vec4(clamp(rgb,0.,1.),alpha);
}`;function Se(){return{uGroom:{value:0},uCrown:{value:new z},uFunnel:{value:0},uMouth:{value:new z(.097,-.073,0)},uYarn:{value:re()},uFootprint:{value:0},uRight:{value:new z},uUp:{value:new z},uView:{value:new z},uHead:{value:new z},uLeft:{value:new z},uClosed:{value:new L},uKey:{value:new z},uFill:{value:new z},uRim:{value:new z},uShadow:{value:null},uShadowScale:{value:new L},uLightMatrix:{value:new Y}}}function ke(s){const i=s.attributes.uv.array,e=s.attributes.position.array,t=s.index.array,a=[],o=3*Math.max(1,Math.floor(t.length/480));for(let r=0;r<t.length;r+=o){const c=t[r],l=t[r+1],n=Math.hypot(e[c*3]-e[l*3],e[c*3+1]-e[l*3+1],e[c*3+2]-e[l*3+2]),u=Math.hypot(i[c*2]-i[l*2],i[c*2+1]-i[l*2+1]);n>1e-6&&u>1e-7&&a.push(u/n)}return a.sort((r,c)=>r-c),a.length?3950/a[Math.floor(a.length*.64)]:0}function ze(s){const i=s.attributes.cut.clone(),e=s.attributes.mask.clone(),t=s.attributes.position.array;for(let a=0,o=0;a<e.count;++a,o+=3){const r=Math.min(1,Math.max(0,(1.463-t[o+2])/.1));if(i.array[o+2]=r*r*(3-2*r),!e.array[a])continue;const c=Math.min(1,Math.max(0,(Math.abs(t[o])-.016)/.03)),l=1.436+.018*c*c*(3-2*c),n=Math.min(1,Math.max(0,(t[o+2]-l)/.015));e.array[a]*=n*n*(3-2*n)}s.setAttribute("cut",i),s.setAttribute("mask",e)}function Te(s,i){const{mesh:e,area:t,map:a}=s;t==="head"&&ze(e.geometry),s.id==="p64"&&ie(e.geometry);const o=!!e.geometry.attributes.radial,r=new A({defines:o?{FINE_FIBRE:1}:s.occluders?{PALM_LIGHT:1}:{},name:"Satin · "+t,vertexShader:ye,fragmentShader:we,uniforms:{...i,uAtlas:{value:a},uPalm:{value:s.occluders?.field},uPaint:{value:a&&e.geometry.attributes.mask?1:0},uPattern:{value:ne(s)},uWeave:{value:I[t]===14?ke(e.geometry):0},uLid:{value:e.geometry.attributes.lidColor?1:0},uSurface:{value:I[t]??20}},vertexColors:!0,side:o||s.id==="p26"?J:W,transparent:o,depthWrite:!o,blending:o?Q:j,toneMapped:!1});return Object.assign(r.defaultAttributeValues,{mask:[0],lidColor:[0,0,0],cloth:[0,0,0],cut:[0,0,0],stitch:[0,0,0]}),!o&&!["lash","brow","lid","mouth","tongue","teeth","iris","sclera"].includes(t)&&!["p40","p41","p42","p44","p46"].includes(s.id)&&e.layers.enable(1),e.material=r,s.id==="p91"&&le(e,i),e.frustumCulled=!0,r}function Pe(s){const i=s.getContext("webgl2",{alpha:!0,antialias:!1,depth:!1,stencil:!1,powerPreference:"high-performance",premultipliedAlpha:!0,preserveDrawingBuffer:!0});if(!i)throw new Error("無法啟動 3D 舞台，請使用支援 WebGL 2 的瀏覽器並開啟硬體加速。");const e=new Z({canvas:s,context:i,alpha:!0});return e.setClearColor(0,0),e.debug.onShaderError=(t,a,o,r)=>{const c=[t.getProgramInfoLog(a),t.getShaderInfoLog(o),t.getShaderInfoLog(r)];throw new Error("3D 材質載入失敗。"+c.filter(Boolean).join(`
`))},e}async function Le(s,i){let e,t,a,o,r=!1,c=!1,l=0;const n=new G,u=new ue,v=Se(),h=new Set,d=new Map,m=fe(),p=[],y=window.matchMedia("(pointer: coarse)").matches,S=()=>{c=!0},T=()=>{c=!1,u.dirty=!0};function x(){if(!r){r=!0,s.removeEventListener("webglcontextlost",S),s.removeEventListener("webglcontextrestored",T),t?.dispose();for(const f of h)f.dispose();h.clear(),v.uYarn.value.dispose(),d.clear(),p.length=0,n.clear(),a?.dispose(),o?.dispose(),e?.dispose()}}let k=i.quality||"auto";function M(f,b,P=1){if(r||f<1||b<1)return;const F=k==="detail"?y?28e5:55e5:y?17e5:315e4,C=Math.min(Math.max(P,k==="detail"?2.65:2),Math.sqrt(F/(f*b)),4096/Math.max(f,b)),w=Math.max(1,Math.round(f*C)),g=Math.max(1,Math.round(b*C));(w!==s.width||g!==s.height||a.frame.width!==w||a.frame.height!==g)&&(e.setSize(w,g,!1),a.resize(w,g)),u.resize(f,b)}try{e=Pe(s),s.addEventListener("webglcontextlost",S),s.addEventListener("webglcontextrestored",T),o=new xe(v,y?1024:1536),a=new be(Math.min(e.capabilities.maxSamples,y?2:4),v),t=await ce(i,f=>{if(r)return;m(f);const b=he(f);b&&d.set(f.mesh,b);const P=Te(f,v);f.area==="head"&&p.push({surface:f,material:P,texture:null}),h.add(P)}),n.add(t.group),M(s.clientWidth||s.width,s.clientHeight||s.height,window.devicePixelRatio)}catch(f){throw x(),f}return{get controls(){return t?.controls},setQuality(f){k=f,u.dirty=!0},setCamera(f){u.setCamera(f)},async setActor(f){if(r)return;const b=++l;try{if(await t.setActor(f),r||b!==l)return;u.setActor(f)}catch(P){if(!r&&b===l)throw P}},resize:M,blink(f="LR"){r||(t.blink(f),u.dirty=!0)},get tongueSection(){return t.tongueSection},get lipSection(){return t.lipSection},render(f,b,P,F){if(r||c)return;const C=t.update(f,b,P,F);for(const w of p){const{surface:g,material:R}=w;g.map!==w.texture&&(w.texture=g.map,g.map&&(g.map.anisotropy=Math.min(8,e.capabilities.getMaxAnisotropy()),g.map.needsUpdate=!0),R.uniforms.uAtlas.value=g.map,R.uniforms.uPaint.value=g.map?1:0,u.dirty=!0)}if(!(!C||!C.moved&&!u.dirty)){for(const{mesh:w}of t.surfaces){const g=w.geometry;w.visible&&g.boundingBox&&(C.moved||!g.boundingSphere)&&g.boundingBox.getBoundingSphere(g.boundingSphere||=new X)}u.fit(t.surfaces,C),v.uGroom.value=t.surfaces.some(w=>w.area==="crown"&&w.mesh.visible)?1:0,v.uFootprint.value=.88*u.height/a.frame.height;for(const[w,g]of d)w.visible&&g();o.draw(e,n,u,C),e.setRenderTarget(a.frame),e.render(n,u.camera),a.resolve(e,u,C,t.surfaces)}},dispose:x}}export{Le as createStage};
