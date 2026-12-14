/**
 * Small, self-contained vector illustrations for the selectors. The central
 * performance uses the live 3D renderer.
 */
function svg(body, box = '0 0 100 100') {
  return (
    '<svg viewBox="' +
    box +
    '" aria-hidden="true" class="art" xmlns="http://www.w3.org/2000/svg">' +
    body +
    '</svg>'
  )
}
function path(d, stroke, width = 1.6, fill = 'none') {
  return (
    '<path d="' +
    d +
    '" stroke="' +
    stroke +
    '" stroke-width="' +
    width +
    '" fill="' +
    fill +
    '" stroke-linecap="round" stroke-linejoin="round"/>'
  )
}
function circle(x, y, r, c) {
  return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>'
}
const skin = '#da8964',
  lightSkin = '#f3b68d',
  hair = '#423330',
  navy = '#283b58',
  blue = '#395679',
  shade = '#20344f',
  ink = '#433735',
  cream = '#f9f5ed',
  teal = '#276c73'
function head(x, y, look = 0, tilt = 0) {
  const mirror = look > 0 ? -1 : 1
  return (
    '<g transform="translate(' +
    x +
    ' ' +
    y +
    ') rotate(' +
    tilt +
    ') scale(' +
    mirror +
    ' 1)">' +
    path('M4 3q7 3 4 10t.2 5Q2 16.6 3 9T1 4', hair, 1, hair) +
    circle(0, 0, 5.4, hair) +
    path('M-4.4-1q-.6 5.8 4 7.1Q4 5 4 0 1-.5-.2-3q-1.4 1.8-4.2 2', lightSkin, 0.6, lightSkin) +
    (look
      ? circle(-3.5, 1.5, 0.58, ink) + path('M-3.5 4l1.6-.15', skin, 0.6)
      : circle(-2, 1.6, 0.56, ink) + circle(1.6, 1.5, 0.56, ink) + path('M-1 4q1.1.7 2.2-.2', skin, 0.6)) +
    '</g>'
  )
}
// shoulder centre, pelvis, head, elbow and hand pairs, knee and ankle pairs.
const teachingPaths = {
  Walk: [[50, 27], [48, 55], [51, 16, 1, 3],
    [33, 41, 26, 55, 68, 42, 79, 34], [35, 71, 18, 84, 64, 71, 72, 91]],
  Jump: [[50, 24], [50, 49], [50, 13, 0],
    [28, 31, 18, 19, 72, 31, 82, 19], [39, 64, 45, 77, 61, 64, 55, 77]],
  Explain: [[50, 27], [50, 55], [49, 15, -1, -4],
    [34, 44, 22, 35, 66, 44, 55, 46], [44, 74, 44, 92, 57, 74, 60, 92]],
  Point: [[52, 30], [54, 57], [50, 18, -1, -10],
    [29, 23, 14, 12, 67, 47, 61, 59], [46, 75, 41, 93, 60, 75, 60, 93]],
  Wave: [[51, 28], [51, 55], [50, 16, 0, -6],
    [28, 35, 22, 17, 64, 44, 64, 61], [44, 73, 41, 92, 57, 73, 57, 92]],
  Encourage: [[50, 28], [51, 56], [49, 16, 0, -7],
    [30, 42, 33, 26, 66, 44, 65, 60], [45, 74, 42, 92, 57, 74, 60, 92]],
}
function teachingDetail(id) {
  switch (id) {
    case 'Walk':
      return path('M8 70h14M14 76h5', teal, 2.3)
    case 'Jump':
      return path('M36 94h28M22 67V49m-5 5 5-5 5 5M78 67V49m-5 5 5-5 5 5', teal, 2.3)
    case 'Explain':
      return path('M22 35q-6 0-9-4M55 46q-6 1-9-2', lightSkin, 3.3) +
        path('M20 34l-2-4M53 45l-2-3', lightSkin, 2.1)
    case 'Point':
      return circle(13, 11, 2.8, lightSkin) + path('M13 11 7 6', lightSkin, 2.5)
    case 'Wave':
      return circle(21, 15, 3.6, lightSkin) +
        path('M19 14l-2-5m4 5-1-6m3 6 1-5', lightSkin, 2.25) +
        path('M10 10q-4 6 0 12M30 6q5 4 5 9', teal, 2.1)
    case 'Encourage':
      return circle(33.5, 23, 4.4, lightSkin) +
        path('M30 20l1-1 2 1 2-1 2 2', skin, 1.5) +
        path('M33 13V8M26 16l-4-4M23 23h-5', teal, 2.15)
  }
  return ''
}
const posePaths = {
  Rest: [
    [50, 26],
    [50, 55],
    [50, 16, 0],
    [34, 67, 34, 50, 65, 67, 66, 49],
    [44, 72, 43, 92, 56, 72, 57, 92],
  ],
  Mountain: [
    [50, 26],
    [50, 55],
    [50, 15, 0],
    [36, 42, 49, 38, 64, 42, 51, 38],
    [45, 72, 45, 92, 55, 72, 55, 92],
  ],
  Star: [
    [50, 26],
    [50, 55],
    [50, 15, 0],
    [25, 16, 9, 7, 75, 16, 91, 7],
    [38, 73, 31, 92, 62, 73, 69, 92],
  ],
  Tree: [
    [51, 34],
    [51, 59],
    [51, 23, 0],
    [37, 18, 50, 5, 65, 18, 52, 5],
    [29, 71, 45, 78, 55, 76, 54, 92],
  ],
  Warrior: [
    [51, 36],
    [51, 63],
    [51, 24.5, 1],
    [25, 36, 6, 36, 77, 36, 96, 36],
    [30, 77, 12, 92, 80, 65, 79, 92],
  ],
  Triangle: [
    [70, 38],
    [50, 59],
    [79, 32, -1, 42],
    [68, 67, 68, 85, 73, 11, 74, 1],
    [34, 75, 18, 93, 67, 76, 83, 92],
  ],
  SideBend: [
    [64, 32],
    [49, 57],
    [69, 21, 1, 27],
    [51, 10, 68, 4, 83, 27, 72, 3],
    [40, 74, 33, 92, 55, 74, 57, 92],
  ],
  Chair: [
    [59, 40],
    [40, 61],
    [65, 30, 1, 28],
    [64, 23, 74, 9, 81, 23, 88, 10],
    [53, 72, 46, 92, 67, 73, 58, 92],
  ],
  Goddess: [
    [50, 37],
    [50, 63],
    [50, 25, 0],
    [20, 41, 20, 23, 80, 41, 80, 23],
    [18, 66, 21, 92, 82, 66, 79, 92],
  ],
  Warrior3: [
    [62, 47],
    [37, 47],
    [72, 46, 1, 76],
    [81, 42, 96, 42, 81, 52, 96, 51],
    [22, 47, 5, 45, 39, 70, 40, 92],
  ],
}
const pt = ([x, y]) => x + ' ' + y
function inset([ax, ay], [bx, by], u) {
  return [ax + (bx - ax) * u, ay + (by - ay) * u]
}
function limb(a, b, c, arm, s, second, pose) {
  const active = arm ? blue : navy
  const fabric = second ? active : shade
  const w = arm ? 5.9 : 8.1
  const foreWidth = arm ? 4.75 : 6.05
  const foot =
    pose === 'Tree' && s < 0
      ? [c[0] + 0.5, c[1] + 6]
      : pose === 'Warrior3' && s < 0
        ? [c[0] - 3, c[1] - 2]
        : [c[0] + s * 5, c[1] + 1]
  return (
    path('M' + pt(a) + 'L' + pt(b), fabric, w) +
    path('M' + pt(b) + 'L' + pt(inset(b, c, 0.89)), fabric, foreWidth) +
    (arm
      ? path('M' + pt(inset(b, c, 0.98)) + 'L' + pt(inset(b, c, 1.18)), lightSkin, 3.1)
      : path('M' + pt(inset(b, c, 0.98)) + 'L' + pt(c), skin, 3.5) +
        path('M' + pt(c) + 'L' + pt(foot), shade, 3.2))
  )
}
export function poseIcon(id) {
  const teaching = teachingPaths[id]
  const params = teaching || posePaths[id]
  if (!params) return speechIcon()
  const [a, z, h, arms, legs] = params
  const v = Math.atan2(a[1] - z[1], a[0] - z[0]) + Math.PI / 2
  const off = (s, point, w) => [point[0] + s * w * Math.cos(v), point[1] + s * w * Math.sin(v)]
  const segments = (p, i) => [
    [p[4 * i], p[4 * i + 1]],
    [p[4 * i + 2], p[4 * i + 3]],
  ]
  const leg = [-1, 1].map((s, i) => limb(off(s, z, 4), ...segments(legs, i), false, s, i, id))
  const arm = [-1, 1].map((s, i) => {
    const wrist = segments(arms, i),
      shoulder = off(s, a, 8.6)
    return limb(shoulder, ...wrist, true, s, i, id)
  })
  const waist = inset(a, z, 0.48),
    elbow = off(1, waist, 6.4)
  const lhs = 'M' + pt(off(-1, a, 9)) + ' Q' + pt(off(-1, waist, 5)) + ' ' + pt(off(-1, z, 8.1))
  const rhs = 'Q' + pt(off(1, waist, 5)) + ' ' + pt(off(1, a, 9))
  let torso = lhs + ' L' + pt(off(1, z, 8.1)) + ' ' + rhs + ' Z'
  let body =
    leg[0] +
    leg[1] +
    path('M' + pt(off(-1, z, 4)) + 'L' + pt(off(1, z, 4)), navy, 8.4) +
    arm[0] +
    path('M' + pt(inset(a, h, 0.8)) + 'L' + pt(a), skin, 4.2) +
    path(torso, blue, 1.5, blue) +
    path('M' + pt(off(-1, a, 7)) + 'L' + pt(off(1, a, 7)), blue, 5.4) +
    path('M' + pt(inset(off(1, z, 6), elbow, 0.07)) + 'L' + pt(off(-1, z, 6)), shade, 0.86) +
    head(...h) +
    arm[1]
  if (teaching) {
    body += path('M' + pt(off(-1, a, 4)) + ' L' + pt(inset(a, z, 0.55)) + ' L' + pt(off(1, a, 4)) + 'Z', cream, 0.6, cream)
    body += teachingDetail(id)
  }
  return svg(body, '0 -1 100 100')
}
function speechIcon() {
  return svg(
    path('M52 21Q67 16 70 42L74 78L39 80Z', hair, 0, hair) +
      path('M16 98L20 78Q21 68 36 64L44 60H55L65 65Q79 69 80 79L85 98Z', navy, 0.4, navy) +
      path('M37 64Q49 73 64 64L58 97H45Z', cream, 0.35, cream) +
      path('M42 52H56L57 64Q50 71 41 64Z', skin, 0.2, skin) +
      path(
        'M42 59l-9 7-6 11 6 1-3 4 13 15h4zM57 59l10 7 5 11-6 1 3 4-14 15h-4z',
        '#347183',
        0.1,
        '#347183',
      ) +
      path('M24 31Q25 6 48 6Q72 3 73 31Q73 45 64 50L29 51Q21 42 24 31', hair, 1, hair) +
      circle(29, 40, 4.5, skin) +
      circle(67, 40, 4.5, skin) +
      path('M29 34Q29 55 47 60Q63 58 68 38Q60 29 51 17Q40 20 29 34', lightSkin, 0, lightSkin) +
      path('M51 15C34 18 26 37 32 58Q28 52 27 41M51 14Q64 25 67 43Q71 50 64 55', hair, 2.3) +
      path('M34 33q3-2 8-.5M51 32q4-2 8-.4', ink, 1.7) +
      path('M34 39q4-5 9 0-4 4-9 0m17 0q4-5 9 0-4 4-9 0', cream, 1, cream) +
      circle(39, 38.4, 2.6, ink) +
      circle(56, 38.4, 2.6, ink) +
      circle(39.8, 37.4, 0.75, cream) +
      circle(56.8, 37.4, 0.75, cream) +
      path('M45 44q2 1 4 0', skin, 1.3) +
      path('M41 49Q48 51 54 49Q48 57 41 49', '#a84f46', 0.9, '#cf6759') +
      path('M78 33v9m5-14v19m5-13v7', teal, 2.7),
    '0 0 100 96',
  )
}
export function garmentIcon(type) {
  let d = ''
  const upper = (color, cuff, edge) =>
    path(
      'M38 19L24 23Q18 26 16 39L10 77L21 80L30 43L29 83Q50 89 71 83L70 43L79 80L90 77L84 39Q82 26 76 23L62 19Q50 35 38 19Z',
      edge,
      1.3,
      color,
    ) +
    path('M37 20Q50 40 63 20M11 72L22 75M78 75L89 72M30 78Q50 84 70 78', cuff, 1.3) +
    path('M30 44L25 32M70 44L75 32M30 61l9 4M70 57l-11 5', edge, 0.85)
  if (type === 'ivory') d = upper('#fffdf5', '#bcb5a6', '#cec6b7')
  if (type === 'knit') d = upper('#29415d', '#566582', '#20334b')
  if (type === 'coat') {
    d =
      path('M37 17H63L61 81H39Z', '#bcb4a1', 1, cream) +
      upper('#245875', '#163e5c', '#173f59') +
      path('M40 18L50 66L60 18Q50 28 40 18Z', cream, 0, cream) +
      path('M40 15L31 29L36 29L32 33L49 64ZM60 15L69 29L64 29L68 33L51 64Z', '#183e55', 1, '#3a748f') +
      path('M31 66L42 65M58 65L69 66M50 65v19', '#193f53', 1.5) +
      circle(51, 64, 1.7, '#efcd88') +
      circle(63, 39, 2.4, '#8bd5c6')
  }
  if (['grey', 'navy', 'leggings'].includes(type)) {
    const [fill, crease] =
      type === 'grey'
        ? ['#74737b', '#525461']
        : type === 'navy'
          ? ['#223451', '#405373']
          : ['#33485f', '#263950']
    d =
      path('M33 10H67L70 32L68 90H55L51 40H49L45 90H32L30 32Z', crease, 1, fill) +
      path('M33 17H67M50 17v12M31 31l8-10M69 31l-8-10M32 85h12M56 85h12', crease, 1.25) +
      path('M40 37l-2 44M60 37l2 44', crease, 0.7)
  }
  if (type === 'yoga' || type === 'form') {
    const color = type === 'yoga' ? '#2a405e' : '#819fb2'
    d =
      path(
        'M43 9L34 13Q28 14 27 23L23 51L30 52L35 24L36 45H64L65 24L70 52L77 51L73 23Q72 14 66 13L57 9Q50 16 43 9Z',
        color,
        1.1,
        color,
      ) +
      path('M36 47H64L61 91H54L50 59L46 91H39Z', color, 1.1, color) +
      path('M43 11Q50 19 57 11M36 19l6-7M64 19l-6-7', '#9eaec1', 0.9)
  }
  return svg(d)
}
export function gestureIcon(pose) {
  // A shared palm and four articulated finger paths. Thumb originates lower.
  const fingers = {
    rest: [
      [26, 38],
      [37, 30],
      [48, 27],
      [59, 32],
    ],
    relax: [
      [23, 38],
      [35, 26],
      [49, 24],
      [62, 27],
    ],
    wave: [
      [16, 35],
      [28, 17],
      [47, 12],
      [66, 20],
    ],
    point: [
      [30, 53],
      [40, 49],
      [49, 47],
      [65, 12],
    ],
    overlap: [
      [34, 34],
      [44, 23],
      [54, 19],
      [64, 22],
    ],
    present: [
      [20, 43],
      [26, 34],
      [34, 27],
      [43, 24],
    ],
    fist: [
      [30, 48],
      [40, 45],
      [51, 45],
      [62, 49],
    ],
    halt: [
      [29, 34],
      [39, 22],
      [49, 18],
      [60, 23],
    ],
  }
  const thumb = {
    rest: 'M60 67Q65 55 72 50',
    relax: 'M61 69Q66 55 74 52',
    wave: 'M61 68Q71 51 84 50',
    point: 'M62 69 70 55 55 53',
    overlap: 'M62 69Q66 55 75 51',
    present: 'M61 67Q73 53 80 54',
    fist: 'M60 66Q72 55 65 53L43 56',
    halt: 'M63 69Q68 52 79 50',
  }
  const hand = path('M36 87V79Q25 73 24 53L26 47Q43 42 64 46L68 50Q70 67 56 80L57 87', skin, 1.4, lightSkin)
  const d = fingers[pose].map(([x, y], i) => {
    const x0 = 29.6 + i * 11
    const y0 = 55
    return (
      'M' + x0 + ' ' + y0 + 'Q' + (x * 0.35 + x0 * 0.65) + ' ' + (y * 0.6 + y0 * 0.4) + ' ' + x + ' ' + y
    )
  })
  let shape =
    hand + d.map((u) => path(u, skin, 10.9)).join('') + d.map((u) => path(u, lightSkin, 8.4)).join('')
  shape += path('M32 61Q42 57 55 60M44 77q-1-10 11-14', skin, 1.7)
  shape += path(thumb[pose], skin, 12) + path(thumb[pose], lightSkin, 9.5)
  if (pose === 'wave') shape += path('M12 18q-5 7-5 15M72 12q8 5 10 18', teal, 1.9)
  if (pose === 'present') shape = '<g transform="rotate(-39 48 54)">' + shape + '</g>'
  if (pose === 'overlap')
    shape =
      '<g transform="translate(12 4) rotate(11 52 54)">' +
      shape +
      '</g><g transform="translate(-12 -5) rotate(-10 50 50)">' +
      shape +
      '</g>'
  return svg(shape)
}
