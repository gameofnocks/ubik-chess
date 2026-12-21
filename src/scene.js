import { makeGate } from './gate.js'
import { district } from './district.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { soldier, retire } from './cast.js'
const V = T.Vector3,
  PI = Math.PI
const toWorld = (s, flip) =>
  new V((s.charCodeAt(0) - 100.5) * (flip ? -1 : 1), 0, (4.5 - Number(s[1])) * (flip ? -1 : 1))
const mat = (color, roughness = 0.32, metalness = 0.1) =>
  new T.MeshStandardMaterial({ color, roughness, metalness })
function canvasMap(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  let map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  return map
}
export function createScene(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(42, 1, 0.1, 500)
  const mesh = (geo, m, parent = scene) => {
    const a = new T.Mesh(geo, m)
    parent.add(a)
    return a
  }
  const env = canvasMap(1024, 512, (c, w, h) => {
    let g = c.createLinearGradient(0, 0, 0, h)
    ;['#415570', '#8096bf', '#fff2dd', '#292f41', '#343648', '#13151b'].forEach((col, i) =>
      g.addColorStop([0, 0.31, 0.48, 0.51, 0.66, 1][i], col),
    )
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    for (let x of [104, 270, 480, 810, 915]) {
      c.fillStyle = '#192330'
      c.fillRect(x - 25, 110, 110, 216)
      c.fillStyle = x == 104 || x == 810 ? '#ffd3ab' : '#ffffff'
      c.fillRect(x, 140, 23, 160)
    }
  })
  env.mapping = T.EquirectangularReflectionMapping
  scene.environment = env
  scene.environmentIntensity = 0.83
  const key = new T.DirectionalLight(0xffe6ca, 2.1)
  key.position.set(-5, 9, -4)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.1, far: 28 })
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.bias = -0.0002
  key.shadow.normalBias = 0.012
  key.shadow.radius = 4
  scene.add(key)
  const rim = new T.DirectionalLight(0xffc19b, 2.5)
  rim.position.set(1, 2, -6)
  scene.add(rim)
  const fill = new T.DirectionalLight(0xc0dcff, 1.42)
  fill.position.set(4, 4, 6)
  scene.add(fill)
  const board = new T.Group()
  scene.add(board)
  const plate = (size, h, y, m, r) => {
    const a = mesh(new RoundedBoxGeometry(size, h, size, 3, r), m, board)
    a.position.y = y
    a.receiveShadow = true
  }
  plate(8.47, 0.19, -0.204, mat(0x151b26, 0.31, 0.44), 0.052)
  plate(8.487, 0.043, -0.123, new T.MeshBasicMaterial({ color: 0xff542b }), 0.01)
  plate(8.51, 0.124, -0.054, mat(0x2a3039, 0.26, 0.52), 0.029)
  plate(8.044, 0.022, 0.009, mat(0x978573, 0.3, 0.55), 0.008)
  const tiles = []
  const gate = makeGate(board, tiles)
  const tile = new RoundedBoxGeometry(0.998, 0.032, 0.998, 1, 0.007)
  const tileM = [mat(0xc0b8a9, 0.41, 0.13), mat(0x424e60, 0.34, 0.22)]
  for (let i = 0; i < 64; i++) {
    const x = i % 8,
      z = i >> 3
    const square = mesh(tile, tileM[(x + z) % 2], board)
    square.position.set(x - 3.5, 0.031, z - 3.5)
    square.receiveShadow = true
    tiles.push(square)
  }
  let labelMap = canvasMap(2048, 256, (c) => {
    c.fillStyle = '#ebdfcf'
    c.font = '500 156px Arial'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    ;[...'abcdefgh12345678'].forEach((v, i) => c.fillText(v, 64 + i * 128, 110))
  })
  const labelMat = new T.MeshBasicMaterial({ map: labelMap, transparent: true, opacity: 0.9 })
  let labels = []
  for (let i = 0; i < 16; i++) {
    let geo = new T.PlaneGeometry(0.155, 0.265).rotateX(-PI / 2)
    let uv = geo.attributes.uv
    for (let j = 0; j < 4; j++) uv.setX(j, (uv.getX(j) + i) / 16)
    labels.push(mesh(geo, labelMat))
  }
  const ao = canvasMap(128, 128, (c) => {
    let g = c.createRadialGradient(64, 64, 15, 64, 64, 64)
    g.addColorStop(0, '#000e')
    g.addColorStop(0.4, '#0005')
    g.addColorStop(1, '#0000')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const shadowM = new T.MeshBasicMaterial({ map: ao, transparent: true, depthWrite: false })
  const shadowG = new T.PlaneGeometry(1.13, 1.13).rotateX(-PI / 2)
  const marker = new T.Group()
  scene.add(marker)
  const ringG = new T.RingGeometry(0.391, 0.44, 64).rotateX(-PI / 2)
  const dotG = new T.CircleGeometry(0.114, 40).rotateX(-PI / 2)
  const tintG = new T.PlaneGeometry(0.994, 0.994).rotateX(-PI / 2)
  let markerM = {}
  let flip = false,
    objects = [],
    animation = null,
    raf = 0,
    particles = []
  const render = () => {
    if (!raf) raf = requestAnimationFrame(frame)
  }
  const world = district(canvasMap, render)
  const take = new T.PerspectiveCamera(49, 1, 0.15, 2100)
  let venue = 0,
    progress = 1,
    flight = null
  const smooth = (t) => ((t = Math.min(1, Math.max(0, t))), t * t * (3 - 2 * t))
  const path = new T.CatmullRomCurve3([
    new V(20, 77, 163),
    new V(13, 61, 132),
    new V(5, 41, 101),
    new V(0, 20, 76),
    new V(0, 10, 49),
    new V(0, 7, 30),
    new V(0, 8, 21),
    new V(0, 12.5, 15.5),
  ])
  const aim = new T.CatmullRomCurve3([
    new V(0, 44, -12),
    new V(0, 29, -12),
    new V(0, 20, -8),
    new V(0, 12, -5),
    new V(0, 6, 0),
    new V(0, 3, 0),
    new V(0, 4.4, 0),
    new V(0, 12.72, 0),
  ])
  function paint(time) {
    if (flight) {
      if (flight.start === null) flight.start = time
      progress = Math.min(1, (time - flight.start) / flight.duration)
      if (progress >= 1) {
        const done = flight.done
        flight = null
        done()
      } else render()
    }
    if (venue === 1) {
      renderer.render(scene, film ? duelCam : camera)
      return
    }
    let t = smooth(progress),
      end = smooth((t - 0.73) / 0.27)
    const eye = path.getPoint(t),
      look = aim.getPoint(t)
    const ratio = innerWidth / innerHeight
    const fov = 49 + Math.max(0, 1.44 - ratio) * (24 - end * 14) + Math.sin(t * PI) * 5
    const back = eye.clone(),
      focus = look.clone()
    const u = smooth((t - 0.615) / 0.385)
    back.z -= 32.7 * u
    back.y += 0.25 * u
    focus.z -= 32.7 * u
    focus.y += 0.25 * u
    world.render(renderer, back, focus, fov, 0)
    renderer.autoClear = false
    if (t > 0.61) renderer.clearDepth()
    if (t < 1) {
      take.position.copy(eye)
      take.lookAt(look)
      take.position.lerp(camera.position, end)
      take.quaternion.slerp(camera.quaternion, end)
      const finish = (2 * Math.atan(Math.tan((21 * PI) / 180) / camera.zoom) * 180) / PI
      take.fov = T.MathUtils.lerp(fov, finish, end)
      take.setViewOffset(
        innerWidth,
        innerHeight,
        0,
        camera.view.offsetY * end,
        innerWidth,
        innerHeight,
      )
      renderer.render(scene, take)
    } else renderer.render(scene, film ? duelCam : camera)
    renderer.autoClear = true
  }
  function fly(duration, done) {
    progress = duration ? 0 : 1
    flight = duration ? { start: null, duration, done } : null
    render()
    if (!duration) done()
  }
  function skip() {
    if (flight) fly(0, flight.done)
  }
  function preview() {
    progress = 0
    render()
  }
  function location(id) {
    venue = id
    render()
  }
  const duelCam = new T.PerspectiveCamera()
  const effects = new T.Group()
  scene.add(effects)
  const sparks = new T.InstancedMesh(
    new T.OctahedronGeometry(0.035),
    new T.MeshBasicMaterial({ color: 0xffffff }),
    38,
  )
  sparks.frustumCulled = false
  effects.add(sparks)
  const flame = new T.PointLight(0xff9a32, 0, 2.1)
  effects.add(flame)
  const bolt = new T.Mesh(new T.SphereGeometry(0.11, 12, 10), new T.MeshBasicMaterial())
  effects.add(bolt)
  const shock = new T.Mesh(
    new T.TorusGeometry(0.36, 0.021, 8, 56),
    new T.MeshBasicMaterial({ transparent: true }),
  )
  effects.add(shock)
  effects.visible = false
  const clamp = (t) => Math.max(0, Math.min(1, t))
  const dummy = new T.Object3D()
  let defender = null,
    film = false
  function burst(o, t, impact, vector) {
    const color = o.color == 'w' ? 0xff6721 : 0x58ecff
    effects.visible = true
    let f = clamp((t - 0.531) / 0.32)
    flame.color.setHex(color)
    flame.position.copy(impact)
    flame.position.y += 0.67
    flame.intensity = 2.7 * Math.sin(PI * clamp((t - 0.476) / 0.15))
    bolt.visible = t > 0.425 && t < 0.55 && 'bqp'.includes(o.type)
    bolt.material.color.setHex(color)
    bolt.position
      .copy(impact)
      .addScaledVector(
        vector,
        -(1 - clamp((t - 0.425) / 0.11)) * ('bq'.includes(o.type) ? 1.17 : 0.66),
      )
    bolt.position.y +=
      0.59 +
      Math.sin(clamp((t - 0.425) / 0.11) * PI) * 0.2 +
      (o.type == 'q' ? 0.49 : 0) * (1 - clamp((t - 0.425) / 0.11))
    bolt.scale.setScalar('bq'.includes(o.type) ? 1.05 : 0.56)
    shock.visible = f > 0 && f < 1
    shock.position.copy(impact)
    shock.position.y += 0.47
    shock.material.color.setHex(color)
    shock.material.opacity = 1 - f
    shock.rotation.set(PI / 2, -0.26, 0.15)
    shock.scale.setScalar(0.36 + 2.41 * f)
    sparks.visible = f > 0 && f < 1
    sparks.material.color.setHex(color)
    for (let i = 0; i < 38; i++) {
      let a = i * 2.4,
        r = f * (0.34 + 0.85 * Math.abs(Math.sin(i)))
      dummy.position.copy(impact)
      dummy.position.x += Math.cos(a) * r
      dummy.position.z += Math.sin(a) * r
      dummy.position.y += 0.52 + f * (0.8 + 1.6 * Math.cos(23 * i)) - 1.6 * f * f
      dummy.scale.setScalar((1 - f) * 1.48)
      dummy.scale.y *= 1.8
      dummy.rotation.set(i, f * 4, a)
      dummy.updateMatrix()
      sparks.setMatrixAt(i, dummy.matrix)
    }
    sparks.instanceMatrix.needsUpdate = true
  }
  function track(o, t) {
    const f = smooth((t - 0.035) / 0.312) * (1 - smooth((t - 0.724) / 0.276))
    film = f > 0
    if (!film) return
    const p = defender.end.clone().lerp(o.mesh.position, 0.41)
    p.y = 0.47
    duelCam.copy(camera)
    duelCam.clearViewOffset()
    const yaw = Math.atan2(o.from.x - defender.end.x, o.from.z - defender.end.z)
    const pivot =
      Math.atan2(-Math.cos(yaw) * Math.sign(Math.sin(yaw) || 1), Math.abs(Math.sin(yaw))) * 0.88
    const offset = new V(Math.sin(pivot) * 4.8, 3.46, Math.cos(pivot) * 4.8)
    duelCam.position.lerp(p.clone().add(offset), f)
    duelCam.lookAt(p.clone().multiplyScalar(f))
    duelCam.zoom =
      camera.zoom + (Math.min(1.37, (innerWidth / innerHeight) * 1.41) - camera.zoom) * f
    duelCam.setViewOffset(
      innerWidth,
      innerHeight,
      0,
      camera.view.offsetY * (1 - f),
      innerWidth,
      innerHeight,
    )
  }
  function moveActor(o, t) {
    const duel = defender && o.s == animation.move.to
    const dir = (duel ? defender.end : o.end).clone().sub(o.from).normalize()
    const yaw = Math.atan2(dir.x, dir.z)
    const walk = duel ? smooth(t / 0.345) : smooth(t)
    const trap = duel && animation.move.trap
    const advance = duel ? (trap ? smooth((t - 0.815) / 0.175) : smooth((t - 0.685) / 0.28)) : 0
    const orientation = smooth(t / 0.22) * (1 - smooth((t - 0.75) / 0.25))
    const wind = duel ? smooth((t - 0.249) / 0.159) * (1 - smooth((t - 0.41) / 0.115)) : 0
    const hit = duel ? smooth((t - 0.411) / 0.113) * (1 - smooth((t - 0.545) / 0.201)) : 0
    const leap = o.type == 'n' ? 0.86 : o.type == 'b' || o.type == 'q' ? 0.22 : 0
    const rot = o.yaw + Math.atan2(Math.sin(yaw - o.yaw), Math.cos(yaw - o.yaw)) * orientation
    const steps = Math.max(2, Math.round(o.from.distanceTo(o.end) * 1.34))
    const stride = Math.sin(walk * PI * steps)
    o.mesh.position.lerpVectors(o.from, o.end, walk)
    if (duel) {
      const reach = 'bq'.includes(o.type)
        ? 1.52
        : o.type == 'r'
          ? 0.88
          : 'kn'.includes(o.type)
            ? 1.19
            : 0.98
      o.mesh.position.lerpVectors(o.from, defender.end, walk)
      o.mesh.position.addScaledVector(
        dir,
        -Math.min(o.from.distanceTo(defender.end) * 0.86, reach) * walk -
          0.11 * wind +
          hit * (reach > 1 ? 0.1 : 0.26),
      )
      o.mesh.position.lerp(o.end, advance)
      let recoil = smooth((t - 0.514) / 0.073),
        fall = smooth((t - 0.574) / 0.175)
      const d = defender
      d.actor.energy = smooth(t / 0.3)
      if (trap) {
        gate.play(d.end, o.color, (t - 0.413) / 0.409)
        fall = 0
        recoil *= 0.56
      }
      const otherYaw = Math.atan2(-dir.x, -dir.z)
      d.pose(
        d.yaw + (otherYaw - d.yaw) * smooth(t / 0.3),
        0,
        0,
        0,
        0,
        recoil,
        fall,
        0,
        0,
        0.53 * smooth(t / 0.25),
      )
      d.mesh.position.copy(d.end).addScaledVector(dir, 0.27 * recoil)
      d.mesh.position.y += 0.134 * Math.sin(fall * PI)
      d.mesh.scale.copy(d.size).multiplyScalar(Math.max(0.001, 1 - fall))
      d.shadow.scale.setScalar(1 - fall)
      d.mesh.visible = t < 0.75
      if (trap) {
        const drop = clamp((t - 0.547) / 0.181)
        d.mesh.position.copy(d.end)
        d.mesh.position.y -= 1.85 * drop * drop
        d.mesh.rotation.y += drop * 1.95
        d.mesh.visible = drop < 1
        d.shadow.visible = t < 0.44
      }
      burst(o, t, d.end, dir)
      track(o, t)
    }
    o.mesh.position.y += Math.sin(walk * PI) * leap
    if (duel) {
      if (o.type == 'n') o.mesh.position.y += 0.46 * Math.sin(PI * clamp((t - 0.302) / 0.238))
      if (o.type == 'q') o.mesh.position.y += 0.38 * Math.sin(PI * clamp((t - 0.258) / 0.459))
      if (o.type == 'r') o.mesh.position.addScaledVector(dir, hit * 0.088)
    }
    const blend = smooth(walk / 0.14) * (1 - smooth((walk - 0.86) / 0.14))
    o.actor.energy =
      Math.max(animation.awake ? 1 : smooth(t / 0.2), 0) * (1 - smooth((t - 0.812) / 0.188))
    o.pose(
      rot,
      o.from.distanceTo(o.end),
      Math.abs(stride),
      wind,
      hit,
      0,
      0,
      blend,
      o.type == 'n' ? walk * 0.999 : walk * Math.ceil(steps / 2),
      duel ? orientation * 0.44 : orientation * 0.32,
    )
    o.shadow.position.set(o.mesh.position.x, 0.05, o.mesh.position.z)
  }
  function clearBattle() {
    gate.stop()
    marker.visible = true
    animation = null
    film = false
    effects.visible = false
    if (defender) {
      scene.remove(defender.mesh, defender.shadow)
      retire(defender)
      defender = null
    }
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let raised = null
  function frame(time) {
    raf = 0
    for (const o of objects) {
      if (animation && o.from) continue
      const goal = raised === o.s ? 1 : 0
      if (o.actor.energy === goal) continue
      const frac = reduce.matches ? 1 : clamp((time - o.transitionAt) / 365)
      o.actor.energy = T.MathUtils.lerp(o.initial, goal, smooth(frac))
      o.pose(o.yaw)
      if (frac < 1) render()
    }
    if (animation) {
      if (animation.start == null) animation.start = time
      const t = clamp((time - animation.start) / animation.duration)
      for (let o of objects) if (o.from) moveActor(o, t)
      if (t < 1) render()
      else {
        const done = animation.move.done
        clearBattle()
        done?.()
      }
    }
    for (const p of [...particles]) {
      let t = (time - p.start) / 710
      if (t < 0) {
        render()
        continue
      }
      if (t >= 1) {
        scene.remove(p)
        p.material.dispose()
        particles.splice(particles.indexOf(p), 1)
        continue
      }
      p.scale.setScalar(0.6 + t * 2.7)
      p.material.opacity = 0.86 * (1 - t) ** 2
      p.visible = true
      render()
    }
    paint(time)
  }
  function update(position, reverse, move) {
    flip = reverse
    point(null)
    clearBattle()
    labels.forEach((v, i) => {
      const c = ((i % 8) - 3.5) * (flip ? -1 : 1)
      v.position.set(i < 8 ? c : -4.13, 0.016, i < 8 ? 4.13 : -c)
    })
    if (move?.captured) {
      const target = move.flags.includes('e') ? move.to[0] + move.from[1] : move.to
      defender = objects.find((o) => o.s == target)
      if (defender) defender.size = defender.mesh.scale.clone()
    }
    objects.forEach((o) => {
      if (o !== defender) {
        scene.remove(o.mesh, o.shadow)
        retire(o)
      }
    })
    objects = []
    for (const { square: s, type, color } of position) {
      const end = toWorld(s, flip)
      end.y = 0.05
      let actor = soldier(type, color, render),
        piece = actor.mesh
      scene.add(piece)
      piece.position.copy(end)
      const yaw = (end.x < 0 ? 1 : -1) * actor.angle
      actor.pose(yaw)
      piece.traverse((obj) => {
        if (obj.isMesh) obj.userData.square = s
      })
      const shadow = mesh(shadowG, shadowM)
      shadow.position.set(end.x, 0.05, end.z)
      let from
      if (
        move &&
        (s == move.to ||
          ('kq'.includes(move.flags) &&
            type == 'r' &&
            s == (move.flags == 'k' ? 'f' : 'd') + move.to[1]))
      ) {
        from = toWorld(s == move.to ? move.from : (move.flags == 'k' ? 'h' : 'a') + s[1], flip)
        from.y = 0.05
        animation = {
          start: null,
          awake: raised === move.from,
          duration: move.trap ? 2440 : defender ? 1750 : 663,
          move,
        }
        if (move.trap) marker.visible = false
        const pulse = mesh(
          ringG,
          new T.MeshBasicMaterial({
            color: color == 'w' ? 0xff8247 : 0xb284ff,
            transparent: true,
            depthWrite: false,
          }),
        )
        pulse.visible = false
        pulse.start = performance.now() + (move.trap ? 1935 : defender ? 947 : 535)
        pulse.position.copy(end)
        pulse.position.y = 0.065
        particles.push(pulse)
      }
      const hitBox = new T.Mesh(hitShape, invisible)
      hitBox.position.copy(end)
      hitBox.position.y += 0.53 * piece.scale.y
      hitBox.scale.y = piece.scale.y
      hitBox.updateMatrixWorld()
      hitBox.userData.square = s
      objects.push({
        actor,
        initial: 0,
        transitionAt: performance.now(),
        ...actor,
        s,
        end,
        shadow,
        type,
        from,
        color,
        yaw,
        hitBox,
      })
    }
    render()
  }
  function marks(list) {
    const selected = list.find((m) => m[1] === 'selected')?.[0] ?? null
    if (raised !== selected) {
      raised = selected
      for (const o of objects) {
        o.transitionAt = performance.now()
        o.initial = o.actor.energy
      }
    }
    marker.clear()
    for (let [s, kind] of list) {
      let tint = ['last', 'selected', 'check'].includes(kind),
        color = kind == 'check' ? 0xff1a00 : kind == 'last' ? 0xffb755 : 0xff552c
      let material = (markerM[kind] ??= new T.MeshBasicMaterial({
        color,
        transparent: true,
        depthWrite: false,
        opacity: tint ? (kind == 'last' ? 0.35 : 0.68) : 1,
      }))
      let m = mesh(tint ? tintG : kind == 'dot' ? dotG : ringG, material, marker)
      m.position.copy(toWorld(s, flip))
      m.position.y = tint ? 0.052 : 0.059
      if (kind == 'dot') m.position.z -= 0.105
    }
    render()
  }
  const hitShape = new T.CylinderGeometry(0.273, 0.282, 1.08, 10),
    invisible = new T.MeshBasicMaterial()
  const ray = new T.Raycaster(),
    ground = new T.Plane(new V(0, 1, 0), -0.05)
  const hover = mesh(
    tintG,
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.18,
      color: 0xffe7cf,
      depthWrite: false,
    }),
  )
  hover.visible = false
  function point(s) {
    if (hover.square === s) return
    hover.square = s
    hover.visible = !!s
    if (s) {
      hover.position.copy(toWorld(s, flip))
      hover.position.y = 0.054
    }
    render()
  }
  function pick(x, y, baseOnly = false) {
    ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
    if (!baseOnly) {
      const hit = ray.intersectObjects(
        objects.map((o) => o.hitBox),
        false,
      )[0]
      if (hit) return hit.object.userData.square
    }
    const p = ray.ray.intersectPlane(ground, new V())
    if (!p || Math.abs(p.x) >= 4 || Math.abs(p.z) >= 4) return null
    return (
      'abcdefgh'[Math.floor(4 + p.x * (flip ? -1 : 1))] +
      (8 - Math.floor(4 + p.z * (flip ? -1 : 1)))
    )
  }
  function resize() {
    let w = innerWidth,
      h = innerHeight,
      ratio = w / h
    renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    renderer.setSize(w, h)
    const angle = ((ratio < 0.87 ? 61 : ratio < 1.28 ? 51 : 44) * PI) / 180
    const D = ratio < 0.87 ? 23 : 15.5
    camera.position.set(0, D * Math.sin(angle), D * Math.cos(angle))
    camera.lookAt(0, 0, 0)
    camera.aspect = ratio
    camera.zoom = 1
    camera.clearViewOffset()
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const near = new V(4.26, -0.29, 4.26).project(camera),
      far = new V(0, 0.05, -4.26).project(camera)
    let bottom = h - Math.max(85, h * 0.123),
      top = h * 0.326
    if (ratio < 1.28) top = h * 0.27
    if (h < 520) {
      top = 90
      bottom = h - 53
    }
    let zoom = Math.min(
      (ratio < 1.28 ? 0.97 : 0.82) / near.x,
      (2 * (bottom - top)) / h / (far.y - near.y),
    )
    if (ratio < 0.87) bottom = Math.min(bottom, h * 0.585 + ((far.y - near.y) * zoom * h) / 4)
    if (w <= 680 && h > 520) bottom = Math.min(bottom, h - 146)
    camera.zoom = zoom
    camera.setViewOffset(w, h, 0, Math.round(h * 0.5 * (1 - near.y * zoom) - bottom), w, h)
    render()
  }
  resize()
  function drag(s, x, y) {
    clearBattle()
    ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
    let p = ray.ray.intersectPlane(ground, new V()),
      o = objects.find((o) => o.s == s)
    if (!o || !p) return
    o.mesh.position.copy(p)
    o.mesh.position.y = 0.23
    o.shadow.position.copy(p)
    render()
  }
  return {
    update,
    marks,
    pick,
    resize,
    drag,
    point,
    preview,
    fly,
    skip,
    location,
    busy: () => !!animation,
  }
}
