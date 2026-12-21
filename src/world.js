import * as T from 'three'
import { rivals } from './opponents.js'
const V = T.Vector3,
  mix = T.MathUtils.lerp,
  ease = T.MathUtils.smoothstep
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
export async function decodeWorld(base64) {
  const bytes = atob(base64),
    data = new Uint8Array(bytes.length)
  for (let i = 0; i < bytes.length; i++) data[i] = bytes.charCodeAt(i)
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  // Keep the published GLB intact, but skip the rooms underneath the map.
  loader.register((parser) => ({
    name: 'Atlas',
    beforeRoot() {
      const nodes = parser.json.nodes
      for (const n of nodes)
        if (n.children) n.children = n.children.filter((i) => !nodes[i].name?.startsWith('room_'))
    },
  }))
  const { scene } = await loader.parseAsync(data.buffer, '')
  const seen = new Set()
  scene.traverse((o) => {
    if (o.isLine) {
      const path = o.name.startsWith('paths')
      o.material = new T.LineBasicMaterial({
        color: path ? 0xffbe7d : 0x151b26,
        transparent: true,
        opacity: path ? 0.58 : 0.27,
      })
    } else if (o.isMesh) {
      o.castShadow = !/^(ground|water|roads|tracks|Hinterland)/.test(o.name)
      o.receiveShadow = true
      const m = o.material
      if (seen.has(m)) return
      seen.add(m)
      if (m.name === 'cinder') m.color.set(0x83aacc)
      if (m.name === 'red ring') m.emissive.set(0xff2912)
      if (m.name === 'water') m.emissive.set(0x02385e)
      if (m.name === 'hot spring') m.emissive.set(0x053f3a)
    }
  })
  return scene
}
export function shotFor(place, [distance, height, look, x, z]) {
  const focus = place.localToWorld(new V(x, look, z))
  const eye = place.localToWorld(new V(x, height, z + distance))
  return { focus, eye }
}
export function flightPose({ focus, eye }, dist, t) {
  const destination = eye.clone().sub(focus)
  const azimuth = Math.atan2(destination.x, destination.z) * ease(t, 0.04, 0.68)
  const d = Math.exp(mix(Math.log(dist), Math.log(destination.length()), ease(t, 0, 0.9)))
  const pitch = mix(1.03, Math.asin(destination.y / destination.length()), ease(t, 0.26, 0.92))
  const center = focus.clone().multiplyScalar(ease(t, 0, 0.68))
  const position = new V().setFromSphericalCoords(d, Math.PI / 2 - pitch, azimuth).add(center)
  return { position, center }
}
export function atlas(root, refresh) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(30, 1, 1, 4500)
  scene.add(root)
  const places = rivals.map((r) => root.getObjectByName('place_' + r.id))
  const shots = places.map((place, i) => shotFor(place, rivals[i].shot))
  const sun = new T.DirectionalLight(0xffcc98, 4.2)
  sun.position.set(-650, 360, -580)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, {
    left: -620,
    right: 620,
    top: 620,
    bottom: -620,
    near: 1,
    far: 1700,
  })
  sun.shadow.bias = -0.00038
  sun.shadow.normalBias = 0.09
  sun.shadow.autoUpdate = false
  sun.shadow.needsUpdate = true
  const fill = new T.HemisphereLight(0xb6d5ff, 0x966483, 1.28)
  scene.add(sun, fill)
  const skies = [false, true].map((cool) => {
    document.body.classList.toggle('lake', cool)
    const sky = new T.TextureLoader().load(
      getComputedStyle(document.getElementById('bg')).backgroundImage.slice(5, -2),
      () => {
        cacheKey = ''
        refresh()
      },
    )
    sky.colorSpace = T.SRGBColorSpace
    sky.matrixAutoUpdate = false
    return sky
  })
  document.body.classList.remove('lake')
  scene.fog = new T.FogExp2(0x536982, 0.00024)
  // Small lamps at the actual place entrances and along the main road spokes.
  const amber = new T.MeshBasicMaterial({ color: 0xff6936 })
  const lights = []
  for (const place of places) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) lights.push(place.localToWorld(new V(side * 5, 0.66, i * 7 + 12)))
    }
  }
  const lamps = new T.InstancedMesh(new T.SphereGeometry(0.48, 8, 6), amber, lights.length)
  lights.forEach((v, i) => lamps.setMatrixAt(i, new T.Matrix4().makeTranslation(v.x, v.y, v.z)))
  scene.add(lamps)
  // Ground beacons make the selected destination visible as the camera turns.
  const halo = document.createElement('canvas')
  halo.width = halo.height = 128
  const ctx = halo.getContext('2d')
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, '#ffefe3')
  g.addColorStop(0.09, '#ff5b27')
  g.addColorStop(0.3, '#ff350c67')
  g.addColorStop(1, '#ff3b0c00')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const glow = new T.SpriteMaterial({
    map: new T.CanvasTexture(halo),
    blending: T.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  })
  const beacon = new T.Group()
  for (let n = 0; n < 6; n++) {
    const point = new T.Sprite(glow)
    point.position.set((n % 2 ? 1 : -1) * 10, 1.65, 7 + Math.floor(n / 2) * 10)
    point.scale.setScalar(7)
    beacon.add(point)
  }
  scene.add(beacon)
  const ring = new T.Mesh(new T.RingGeometry(45, 47, 96).rotateX(-Math.PI / 2), amber)
  scene.add(ring)
  const sunset = new T.Color(0xffcf9c),
    fog = new T.Color(0x305080)
  const pins = document.getElementById('pins')
  const target = new T.WebGLRenderTarget(1, 1)
  const copy = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  copy.add(
    new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.MeshBasicMaterial({ map: target.texture, depthTest: false, depthWrite: false }),
    ),
  )
  let cacheKey = '',
    zoom = 1,
    panX = 0,
    panY = 0,
    drag = null
  function limit() {
    const dx = innerWidth * 0.46 * (zoom - 1),
      dy = innerHeight * 0.44 * (zoom - 1)
    panX = T.MathUtils.clamp(panX, -dx, dx)
    panY = T.MathUtils.clamp(panY, -dy, dy)
    refresh()
  }
  function magnify(step) {
    zoom = step ? T.MathUtils.clamp(zoom * step, 1, 3) : 1
    limit()
  }
  const area = document.getElementById('chart')
  area.onwheel = (e) => {
    e.preventDefault()
    magnify(Math.exp(-e.deltaY * 0.0015))
  }
  area.onpointerdown = (e) => {
    if (!e.isPrimary || e.target !== area || zoom === 1) return
    area.setPointerCapture(e.pointerId)
    drag = [panX - e.clientX, panY - e.clientY]
  }
  area.onpointermove = (e) => {
    if (drag && e.isPrimary) {
      panX = e.clientX + drag[0]
      panY = e.clientY + drag[1]
      limit()
    }
  }
  area.onlostpointercapture = () => (drag = null)
  document.getElementById('zoomIn').onclick = () => magnify(1.3)
  document.getElementById('zoomOut').onclick = () => magnify(1 / 1.3)
  document.getElementById('home').onclick = () => magnify(0)
  function render(renderer, index, t) {
    const w = innerWidth,
      h = innerHeight
    const key = [w, h, index, renderer.getPixelRatio()].join()
    if (t === 1 && key === cacheKey) {
      renderer.render(copy, ortho)
      return
    }
    const portrait = w / h <= 1.04 || (w <= 680 && h > 520)
    const scale =
      Math.min((w * (portrait ? 0.465 : 0.323)) / 450, (h * (portrait ? 0.273 : 0.406)) / 410) *
      zoom
    const dist = h / (2 * Math.tan(Math.PI / 12) * scale)
    const { position, center } = flightPose(shots[index], dist, t)
    camera.position.copy(position)
    camera.lookAt(center)
    const offset = 1 - ease(t, 0, 0.45)
    camera.fov = mix(30, portrait ? 74 : 49, ease(t, 0.05, 0.79))
    camera.near = mix(Math.max(1, dist * 0.37), 0.29, ease(t, 0, 0.39))
    camera.far = Math.max(4500, position.distanceTo(center) + 2000)
    const lift = ease(t, 0.59, 0.9)
    camera.setViewOffset(
      w,
      h,
      ((portrait ? 0 : -0.135) * w - panX) * offset,
      ((portrait ? 0.14 : 0.035) * h - panY) * offset + (portrait ? 0.305 : 0.29) * h * lift,
      w,
      h,
    )
    camera.updateMatrixWorld()
    if (!t) {
      const locate = (el, v) => {
        const p = v.clone().project(camera)
        el.style.left = ((p.x + 1) * w) / 2 + 'px'
        el.style.top = ((1 - p.y) * h) / 2 + 'px'
      }
      places.forEach((p, i) => locate(pins.children[i], p.position))
      locate(document.getElementById('mapName'), new V())
    }
    const arrival = ease(t, 0.39, 0.87)
    const tone = new T.Color(rivals[index].sky)
    beacon.position.copy(places[index].position)
    beacon.quaternion.copy(places[index].quaternion)
    glow.opacity = ease(t, 0.42, 0.8)
    ring.visible = t < 0.55
    ring.position.copy(places[index].position)
    ring.position.y = 1.2
    sun.color.copy(sunset).lerp(tone, arrival * 0.8)
    const sky = skies[Number(tone.b > tone.r)]
    scene.background = sky
    sky.matrix.set(1, 0, 0, 0, 0.64, portrait ? 0.134 : 0.16, 0, 0, 1)
    scene.backgroundIntensity = 1
    scene.fog.color.copy(fog).lerp(tone, arrival * 0.39)
    scene.fog.density = mix(0.000215, 0.00225, arrival)
    lamps.visible = t < 0.57

    if (t === 1) {
      const size = renderer.getDrawingBufferSize(new T.Vector2())
      target.samples = size.x * size.y <= 2500000 ? 4 : 0
      target.setSize(size.x, size.y)
      renderer.setRenderTarget(target)
    }
    renderer.render(scene, camera)
    if (t === 1) {
      renderer.setRenderTarget(null)
      cacheKey = key
      renderer.render(copy, ortho)
    }
  }
  return { render, reset: () => magnify(0) }
}
