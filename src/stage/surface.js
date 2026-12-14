import { kinds } from '../surfaces.js'
import {
  DoubleSide,
  FrontSide,
  Matrix4,
  NoBlending,
  NormalBlending,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three'
import { pattern, textiles, yarn } from './textiles.js'
import { lensCoordinates, separateCrystal } from './accessories.js'

const vertexShader = /* glsl */ `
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
}`

const fragmentShader = /* glsl */ `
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

${textiles}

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
}`

export function makeUniforms() {
  return {
    uGroom: { value: 0 },
    uCrown: { value: new Vector3() },
    uFunnel: { value: 0 },
    uMouth: { value: new Vector3(.097, -.073, 0) },
    uYarn: { value: yarn() },
    uFootprint: { value: 0 },
    uRight: { value: new Vector3() },
    uUp: { value: new Vector3() },
    uView: { value: new Vector3() },
    uHead: { value: new Vector3() },
    uLeft: { value: new Vector3() },
    uClosed: { value: new Vector2() },
    uKey: { value: new Vector3() },
    uFill: { value: new Vector3() },
    uRim: { value: new Vector3() },
    uShadow: { value: null },
    uShadowScale: { value: new Vector2() },
    uLightMatrix: { value: new Matrix4() },
  }
}

// Some pattern pieces were cut in metres, others use a unit UV chart.
// Measure the chart density once to keep one yarn size across the lapels,
// sleeves and separate wardrobe items, even when the posed cloth stretches.
function yarnScale(geometry) {
  const uv = geometry.attributes.uv.array,
    p = geometry.attributes.position.array
  const faces = geometry.index.array,
    rates = []
  const stride = 3 * Math.max(1, Math.floor(faces.length / 480))
  for (let i = 0; i < faces.length; i += stride) {
    const a = faces[i],
      b = faces[i + 1]
    const distance = Math.hypot(
      p[a * 3] - p[b * 3],
      p[a * 3 + 1] - p[b * 3 + 1],
      p[a * 3 + 2] - p[b * 3 + 2],
    )
    const delta = Math.hypot(uv[a * 2] - uv[b * 2], uv[a * 2 + 1] - uv[b * 2 + 1])
    if (distance > 1e-6 && delta > 1e-7) rates.push(delta / distance)
  }
  rates.sort((a, b) => a - b)
  return rates.length ? 3950 / rates[Math.floor(rates.length * 0.64)] : 0
}

// The neutral skin chart folds the neck back under the jaw. Its lowermost
// texels would otherwise be shared by the lit chin and shadowed throat.
// Feather into the sculpt's own pigment in bind space. Never derive this
// boundary from the view or from a moving jaw.
function configureSkin(geometry) {
  const masks = geometry.attributes.cut.clone()
  const map = geometry.attributes.mask.clone()
  const p = geometry.attributes.position.array
  for (let i = 0, j = 0; i < map.count; ++i, j += 3) {
    // The first two components are the original moving eyelid masks.
    const dz = Math.min(1, Math.max(0, (1.463 - p[j + 2]) / 0.1))
    masks.array[j + 2] = dz * dz * (3 - 2 * dz)
    if (!map.array[i]) continue
    const a = Math.min(1, Math.max(0, (Math.abs(p[j]) - 0.016) / 0.03))
    const lower = 1.436 + 0.018 * a * a * (3 - 2 * a)
    const t = Math.min(1, Math.max(0, (p[j + 2] - lower) / 0.015))
    map.array[i] *= t * t * (3 - 2 * t)
  }
  geometry.setAttribute('cut', masks)
  geometry.setAttribute('mask', map)
}

export function dressSurface(surface, lights) {
  const { mesh, area, map } = surface
  if (area === 'head') configureSkin(mesh.geometry)
  if (surface.id === 'p64') lensCoordinates(mesh.geometry)
  const fine = !!mesh.geometry.attributes.radial
  const material = new ShaderMaterial({
    defines: fine ? { FINE_FIBRE: 1 } : surface.occluders ? { PALM_LIGHT: 1 } : {},
    name: 'Satin · ' + area,
    vertexShader,
    fragmentShader,
    uniforms: {
      ...lights,
      uAtlas: { value: map },
      uPalm: { value: surface.occluders?.field },
      uPaint: { value: map && mesh.geometry.attributes.mask ? 1 : 0 },
      uPattern: { value: pattern(surface) },
      uWeave: { value: kinds[area] === 14 ? yarnScale(mesh.geometry) : 0 },
      uLid: { value: mesh.geometry.attributes.lidColor ? 1 : 0 },
      uSurface: { value: kinds[area] ?? 20 },
    },
    vertexColors: true,
    // The lining is an inward-facing surface, visible through the lips.
    side: fine || surface.id === 'p26' ? FrontSide : DoubleSide,
    transparent: fine,
    depthWrite: !fine,
    blending: fine ? NormalBlending : NoBlending,
    toneMapped: false,
  })
  Object.assign(material.defaultAttributeValues, {
    mask: [0],
    lidColor: [0, 0, 0],
    cloth: [0, 0, 0],
    cut: [0, 0, 0],
    stitch: [0, 0, 0],
  })
  // Fine lashes and flyaways transmit light. Let the underlying
  // eyelid and primary locks cast the broad contact shadows.
  if (
    !fine &&
    !['lash', 'brow', 'lid', 'mouth', 'tongue', 'teeth', 'iris', 'sclera'].includes(area) &&
    !['p40', 'p41', 'p42', 'p44', 'p46'].includes(surface.id)
  )
    mesh.layers.enable(1)
  mesh.material = material
  if (surface.id === 'p91') separateCrystal(mesh, lights)
  mesh.frustumCulled = true
  return material
}
