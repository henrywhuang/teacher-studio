import { BufferAttribute, BufferGeometry, FrontSide, Mesh, NormalBlending, ShaderMaterial } from 'three'

// The pin's opaline lens darkens towards its rounded rim. Derive coordinates
// from the cut of the jewel, keeping them attached to the lapel as it flexes.
export function lensCoordinates(geometry) {
  const { min, max } = geometry.boundingBox
  const p = geometry.attributes.position.array
  const coord = new Float32Array(p.length)
  for (let j = 0; j < p.length; j += 3) {
    coord[j] = (2 * p[j] - min.x - max.x) / (max.x - min.x)
    coord[j + 1] = (2 * p[j + 2] - min.z - max.z) / (max.z - min.z)
  }
  geometry.setAttribute('cloth', new BufferAttribute(coord, 3))
}

// The articulated dial contains the indices, hands and sapphire as separate
// islands. A solid pass for all of them would turn the watch into a blank disc.
// Keep the full triangle set for normal reconstruction and draw just the
// crystal again in a transparent pass, sharing the live skinned attributes.
export function separateCrystal(mesh, lights) {
  const shell = mesh.geometry
  const p = shell.attributes.color.array,
    index = shell.index.array
  const dial = [],
    glass = []
  const clear = (k) => p[3 * k] === 251 && p[3 * k + 1] === 253 && p[3 * k + 2] === 255
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i],
      b = index[i + 1],
      c = index[i + 2]
    const group = clear(a) && clear(b) && clear(c) ? glass : dial
    group.push(a, b, c)
  }
  if (!glass.length || !dial.length) return
  shell.setIndex(dial.concat(glass))
  shell.setDrawRange(0, dial.length)
  const pane = new BufferGeometry()
  pane.setIndex(glass)
  pane.setAttribute('position', shell.attributes.position)
  pane.setAttribute('normal', shell.attributes.normal)
  const material = new ShaderMaterial({
    name: 'Sapphire',
    uniforms: lights,
    side: FrontSide,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: NormalBlending,
    vertexShader: /* glsl */ `
      varying vec3 n;
      void main() {
        n = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 n;
      uniform vec3 uKey, uView;
      void main() {
        vec3 normal = normalize(n);
        float grazing = 1. - clamp(dot(normal,uView),0.,1.);
        float glint = pow(max(0.,dot(reflect(-uView,normal),uKey)),18.);
        gl_FragColor = vec4(.91,.966,1.,.044 + .073*glint + .105*pow(grazing,4.));
      }`,
  })
  const sapphire = new Mesh(pane, material)
  sapphire.name = 'Sapphire'
  sapphire.frustumCulled = false
  mesh.add(sapphire)
  mesh.material.addEventListener('dispose', () => {
    mesh.remove(sapphire)
    pane.dispose()
    material.dispose()
  })
}
