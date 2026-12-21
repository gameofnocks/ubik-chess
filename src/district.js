import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The map's uncompressed GLB has one indexed primitive with packed XYZ positions.
function loadMap() {
  const b = Uint8Array.from(atob(document.getElementById('pavilions').textContent), (c) =>
    c.charCodeAt(0),
  )
  const view = new DataView(b.buffer),
    n = view.getUint32(12, true)
  const doc = JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + n)))
  const mesh = doc.meshes.find((m) => m.name === 'place_quietPavilions_concrete')
  const p = mesh.primitives[0],
    start = n + 28
  function data(id, Type, size) {
    const a = doc.accessors[id],
      v = doc.bufferViews[a.bufferView]
    return new T.BufferAttribute(
      new Type(b.buffer, start + (v.byteOffset || 0) + (a.byteOffset || 0), a.count * size),
      size,
    )
  }
  const raw = new T.BufferGeometry()
  raw.setAttribute('position', data(p.attributes.POSITION, Float32Array, 3))
  raw.setIndex(data(p.indices, Uint16Array, 1))
  const geometry = raw.toNonIndexed()
  geometry.computeVertexNormals()
  let pos = geometry.attributes.position,
    normal = geometry.attributes.normal,
    uv = []
  for (let i = 0; i < pos.count; i++) {
    uv.push(
      (normal.getX(i) ? pos.getZ(i) : pos.getX(i)) / 8.1,
      (normal.getY(i) ? pos.getZ(i) : pos.getY(i)) / 8.1,
    )
  }
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.name = mesh.name
  return geometry
}
const pi = Math.PI
export function district(texture, refresh) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(48, 1, 0.15, 2100)
  const group = new T.Group()
  scene.add(group)
  group.scale.setScalar(2.5)
  group.position.set(0, -2.25, -15)
  const place = (geo, mat, x = 0, y = 0, z = 0, parent = group) => {
    let o = new T.Mesh(geo, mat)
    o.position.set(x, y, z)
    parent.add(o)
    return o
  }
  let seed = 942
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const basic = (color, props) => new T.MeshBasicMaterial({ color, ...props })
  const standard = (color, props) => new T.MeshStandardMaterial({ color, ...props })
  const skyMap = new T.TextureLoader().load(
    getComputedStyle(document.getElementById('bg')).backgroundImage.slice(5, -2),
    refresh,
  )
  skyMap.colorSpace = T.SRGBColorSpace
  const sky = place(
    new T.SphereGeometry(1600, 48, 32),
    new T.ShaderMaterial({
      uniforms: { art: { value: skyMap }, climb: { value: 0 } },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir;
  void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D art;uniform float climb;varying vec3 dir;
  void main(){
   vec3 d=normalize(dir);float yaw=atan(d.x,-d.z);float alt=asin(d.y);
   vec2 uv=vec2(.5+yaw*(.56+climb*.305),.55+alt*(.96+climb*.58)+climb*.067);
   vec3 a=texture2D(art,clamp(uv,.001,.999)).rgb;
   a=mix(a,vec3(.014,.029,.065),smoothstep(.88,1.21,uv.y));
   a=mix(a,vec3(.75,.33,.23),1.-smoothstep(-.05,.05,alt));
   gl_FragColor=vec4(a,1.);
   #include <colorspace_fragment>
  }`,
    }),
    0,
    0,
    0,
    scene,
  )
  scene.fog = new T.FogExp2(0xa88992, 0.00158)
  const concrete = texture(512, 512, (c, w, h) => {
    const img = c.createImageData(w, h)
    for (let i = 0; i < w * h; i++) {
      const x = i % w,
        y = i >> 9
      let f = 185 + (rand() - 0.5) * 43 + Math.sin(0.067 * x + 0.2 * Math.cos(0.03 * y)) * 3
      if (x % 128 < 1 || y % 170 === 0) f -= 30
      if (((x % 64) - 32) ** 2 + ((y % 85) - 24) ** 2 < 3.2) f -= 75
      img.data.set([f, f - 2, f - 5, 255], i * 4)
    }
    c.putImageData(img, 0, 0)
  })
  concrete.wrapS = concrete.wrapT = T.RepeatWrapping
  concrete.anisotropy = 4
  const buildings = place(
    loadMap(),
    standard(0xe9e8e4, { map: concrete, side: T.DoubleSide, roughness: 0.92 }),
  )
  buildings.name = buildings.geometry.name
  const sun = new T.DirectionalLight(0xffc7a6, 2.1)
  sun.position.set(-5, 5, -11)
  scene.add(sun)
  const moon = new T.DirectionalLight(0xffcca2, 0.47)
  moon.position.set(-4, 2, 6)
  scene.add(moon)
  scene.add(new T.HemisphereLight(0xb2c9ff, 0x523e4a, 1.18))

  // A distant, layered volcanic skyline behind the site.
  for (let j = 0; j < 3; j++) {
    const g = new T.PlaneGeometry(1040, 120, 680, 38).rotateX(-pi / 2),
      p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i),
        v = Math.sin(0.051 * x + j * 3) + 0.48 * Math.sin(0.14 * x) + 0.27 * Math.cos(0.49 * x + j)
      let z = p.getZ(i),
        height = Math.max(0, 1 - Math.abs(z + Math.sin(0.067 * x) * 7) / 58)
      let h = (23 - j * 7 + v * 5 + rand() * 2.2 + Math.cos(x * 0.23 + z * 0.15) * 1.6) * height
      p.setY(i, Math.max(-2, h - 1.6))
      p.setZ(i, z + rand() * 1.7)
    }
    g.computeVertexNormals()
    place(g, standard([0x4c516e, 0x393e58, 0x202336][j]), 0, 0, -260 + j * 60)
  }
  const floor = texture(1024, 1024, (c, w, h) => {
    const img = c.createImageData(w, h)
    for (let i = 0; i < w * h; i++) {
      const x = i % w,
        y = i >> 10
      let f =
        56 +
        (rand() - 0.5) * 13 +
        4 * Math.sin(x * 0.17) * Math.sin(y * 0.08) +
        3 * Math.sin(x * 0.09) * Math.cos(y * 0.11)
      if (x % 256 < 3 || y % 256 < 3) f -= 21
      if (x % 256 == 4 || y % 256 == 4) f += 15
      img.data.set([f - 6, f, f + 12, 255], i * 4)
    }
    c.putImageData(img, 0, 0)
  })
  floor.wrapS = floor.wrapT = T.RepeatWrapping
  floor.repeat.set(32, 32)
  floor.anisotropy = 8
  place(
    new T.PlaneGeometry(460.8, 460.8).rotateX(-pi / 2),
    standard(0xa6b1c2, { map: floor, roughness: 0.89 }),
    0,
    -0.018,
    0,
  )
  // Small perimeter lamps and a foundation for the board.
  const batches = new Map()
  const add = (m, geo, x, y, z) => {
    if (!batches.has(m)) batches.set(m, [])
    batches.get(m).push(geo.translate(x, y, z))
  }
  function box(m, x, y, z, w, h, d) {
    add(m, new T.BoxGeometry(w, h, d), x, y, z)
  }
  const roof = standard(0x424957),
    door = standard(0x22323e),
    steel = standard(0x666677)
  const line = basic(0xff713b),
    lamp = basic(0xffdfa8),
    red = basic(0xff3816)
  const halo = texture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [x, a] of [
      [0, 1],
      [0.14, 0.65],
      [0.44, 0.2],
      [1, 0],
    ])
      g.addColorStop(x, 'rgba(255,255,255,' + a + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const glow = (color, opacity) =>
    basic(color, {
      map: halo,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
  const amber = glow(0xff7822, 0.91),
    pool = glow(0xff5811, 0.64),
    ao = basic(0x000008, { map: halo, transparent: true, opacity: 0.91, depthWrite: false })
  function patch(m, x, y, z, w, d) {
    add(m, new T.PlaneGeometry(w, d).rotateX(-pi / 2), x, y, z)
  }
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 5; j++) {
      const x = (i - 2.5) * 14.4,
        z = (j - 2) * 14.4,
        s = Math.sign(x)
      patch(ao, x, 0.005, z, 23, 23)
      box(roof, x, 8.118, z, 7.46, 0.045, 7.46)
      box(steel, x, 8.149, z, 6.99, 0.045, 6.99)
      box(roof, x, 7.62, z, 8.12, 0.071, 8.12)
      box(door, x, 0.12, z, 8.15, 0.24, 8.15)
      for (let k = -2; k < 3; k++) box(roof, x + 1.3 * k, 8.2, z, 1.22, 0.08, 6.6)
      const dx = x - s * 2.35
      box(door, dx, 1.54, z + 4.08, 1.6, 3.08, 0.12)
      box(roof, dx, 3.16, z + 4.29, 1.83, 0.14, 0.53)
      box(lamp, dx, 3.06, z + 4.28, 1.34, 0.075, 0.19)
      box(line, dx - s * 0.75, 1.46, z + 4.15, 0.038, 2.9, 0.05)
      add(amber, new T.PlaneGeometry(4, 3.5), dx, 3.055, z + 4.41)
      patch(pool, dx, 0.027, z + 4.21, 3.05, 7)
      patch(amber, dx, 0.032, z + 5.25, 0.78, 3.6)
      for (let k of [-1, 1]) {
        box(lamp, x + k * 3.48, 0.23, z + 4.095, 0.39, 0.066, 0.055)
        patch(pool, x + k * 3.48, 0.024, z + 4.3, 1.2, 2)
      }
      if (j == 1 && i == 2) {
        const u = x + 1.43
        add(red, new T.TorusGeometry(1.04, 0.086, 10, 88), u, 5.06, z + 4.12)
        add(lamp, new T.TorusGeometry(1.04, 0.029, 8, 88), u, 5.06, z + 4.205)
        const flare = texture(256, 256, (c) => {
          let g = c.createRadialGradient(128, 128, 0, 128, 128, 128)
          ;[
            [0, 0.18],
            [0.25, 0.48],
            [0.35, 0.95],
            [0.41, 1],
            [0.5, 0.57],
            [0.77, 0.12],
            [1, 0],
          ].forEach(([f, a]) => g.addColorStop(f, 'rgba(255,83,12,' + a + ')'))
          c.fillStyle = g
          c.fillRect(0, 0, 256, 256)
        })
        add(
          basic(0xffffff, {
            map: flare,
            blending: T.AdditiveBlending,
            transparent: true,
            depthWrite: false,
          }),
          new T.PlaneGeometry(5.24, 5.24),
          u,
          5.06,
          z + 4.23,
        )
        patch(pool, u, 0.03, z + 5.1, 5, 8)
      }
      if (((i + j * 3) % 5 == 0 && j != 1) || (i == 3 && (j == 1 || j == 2))) {
        const h = j == 1 ? 2.45 : 3 + rand() * 4
        box(door, x, 8.2 + h / 2, z, 0.06, h, 0.06)
        box(red, x, 8.22 + h, z, 0.105, 0.15, 0.105)
        add(amber, new T.PlaneGeometry(1.35, 1.35), x, 8.2 + h, z + 0.1)
      }
    }
  // Inset light rails lead down the central aisle to the board.
  for (let s of [-1, 1]) {
    box(door, s * 2.85, 0.012, 0, 0.24, 0.055, 72)
    for (let z = -34; z <= 34; z += 2) {
      box(line, s * 2.85, 0.052, z, 0.064, 0.03, 1.84)
      patch(pool, s * 2.85, 0.08, z, 1.45, 3)
    }
  }
  for (let i = -21; i <= 21; i++) {
    for (let z of [-38, 38]) {
      box(door, i * 2, 0.07, z, 0.55, 0.15, 0.25)
      box(lamp, i * 2, 0.156, z, 0.38, 0.04, 0.16)
      patch(amber, i * 2, 0.04, z, 1.3, 1.2)
    }
  }
  for (const s of [-1, 1]) {
    box(roof, 0, 0.023, s * 39, 86, 0.049, 0.12)
    box(roof, s * 43, 0.023, 0, 0.12, 0.049, 78)
  }
  patch(ao, 0, 0.035, 6, 6, 6)
  for (const [mat, parts] of batches) place(mergeGeometries(parts), mat)
  // The flight uses the same world coordinates as the board until the final tilt.
  function render(renderer, eye, target, fov, offset) {
    sky.position.copy(eye)
    sky.material.uniforms.climb.value = T.MathUtils.smoothstep(eye.y, 19, 77)
    camera.position.copy(eye)
    camera.lookAt(target)
    camera.fov = fov
    camera.aspect = innerWidth / innerHeight
    camera.setViewOffset(innerWidth, innerHeight, 0, offset, innerWidth, innerHeight)
    renderer.render(scene, camera)
  }
  return { render }
}
