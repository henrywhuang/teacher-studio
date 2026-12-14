// Pigments in the exported buffers and skin bake are display-referred sRGB.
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
