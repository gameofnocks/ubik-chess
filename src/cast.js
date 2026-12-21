import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const pi = Math.PI
const enamel = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.26, roughness: 0.31 })
const sizes = { p: 0.794, n: 0.958, r: 0.93, b: 0.95, k: 0.986, q: 0.97 }
const cache = {}
function sculpt(role, side) {
  const white = side == 'w',
    pawn = role == 'p',
    royal = 'qk'.includes(role),
    rook = role == 'r',
    horse = role == 'n'
  const shell = white ? 0xfff4e3 : 0x8e5ce4,
    light = white ? 0xfffff8 : 0xc593ff,
    trim = white ? 0x165864 : 0x372066
  const leather = white ? 0x323441 : 0x231839,
    eye = white ? 0xff5922 : 0x42ffff,
    gold = 0xffbb4b,
    glass = 0x10142b
  const parts = {}
  let part
  function start(id, x = 0, y = 0, z = 0) {
    part = parts[id] = { p: [x, y, z], g: [] }
  }
  function make(g, color, x, y, z, rz = 0, rx = 0, ry = 0) {
    if (g.index) g = g.toNonIndexed()
    g.rotateZ(rz).rotateX(rx).rotateY(ry).translate(x, y, z)
    const c = new T.Color(color)
    const a = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < a.length; i += 3) c.toArray(a, i)
    g.setAttribute('color', new T.BufferAttribute(a, 3))
    part.g.push(g)
  }
  const ball = (c, x, y, z, w, h = w, d = w, r = 0) =>
    make(new T.SphereGeometry(1, 12, 8).scale(w, h, d), c, x, y, z, r)
  const box = (c, x, y, z, w, h, d, r = 0, rx = 0, ry = 0) =>
    make(new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * 0.22), c, x, y, z, r, rx, ry)
  const cyl = (c, x, y, z, r1, r2, h, n = 24, r = 0, rx = 0) =>
    make(new T.CylinderGeometry(r1, r2, h, n), c, x, y, z, r, rx)
  const hoop = (c, x, y, z, rad, width, ang = pi / 2) =>
    make(new T.TorusGeometry(rad, width, 6, 24), c, x, y, z, 0, ang)
  // The pedestal, cuirass and sleeves share a single turned profile at rest.
  function turn(color, profile, count = 36, fluting = 0) {
    const g = new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      count,
    )
    const p = g.attributes.position
    if (fluting)
      for (let i = 0; i < p.count; i++) {
        const a = Math.atan2(p.getX(i), p.getZ(i)),
          f = 1 + fluting * Math.cos(a * 12)
        p.setXYZ(i, p.getX(i) * f, p.getY(i), p.getZ(i) * f)
      }
    g.computeVertexNormals()
    make(g, color, 0, 0, 0)
  }
  const metal = white ? 0xd39b4a : 0xbca3f9
  const w = rook ? 0.373 : royal ? 0.352 : 0.337
  start('base')
  turn(leather, [
    [0, 0],
    [w - 0.018, 0],
    [w, 0.018],
    [w, 0.049],
    [0, 0.049],
  ])
  turn(metal, [
    [w, 0.042],
    [w + 0.003, 0.053],
    [w - 0.012, 0.066],
    [0, 0.066],
  ])
  turn(shell, [
    [w - 0.016, 0.061],
    [w - 0.005, 0.078],
    [w - 0.024, 0.105],
    [w - 0.067, 0.123],
    [0.22, 0.13],
    [0, 0.13],
  ])
  hoop(trim, 0, 0.126, 0, w - 0.082, 0.014)
  turn(
    shell,
    [
      [w - 0.082, 0.124],
      [w - 0.104, 0.165],
      [rook ? 0.211 : 0.17, 0.202],
      [0.15, 0.269],
      [0.139, 0.39],
      [0, 0.39],
    ],
    48,
    0.044,
  )
  hoop(metal, 0, 0.164, 0, w - 0.11, 0.009)
  start('core')
  cyl(trim, 0, 0.36, 0, 0.135, 0.135, 0.296)
  for (const h of [0.265, 0.295, 0.33, 0.365]) hoop(eye, 0, h, 0, 0.135, 0.007)
  start('armor')
  turn(
    shell,
    [
      [0.139, 0.248],
      [0.169, 0.279],
      [0.208, 0.37],
      [0.216, 0.415],
      [0.185, 0.444],
      [0.124, 0.467],
      [0.107, 0.546],
      [0, 0.546],
    ],
    36,
  )
  hoop(trim, 0, 0.278, 0, 0.165, 0.016)
  hoop(metal, 0, 0.302, 0, 0.18, 0.009)
  cyl(trim, 0, 0.453, 0, 0.196, 0.222, 0.056)
  hoop(metal, 0, 0.479, 0, 0.194, 0.013)
  // The chest jewel repeats each army's ring motif.
  const gem = royal ? 0.068 : 0.052
  cyl(metal, 0, 0.383, 0.207, gem + 0.009, gem + 0.009, 0.037, 12, 0, pi / 2)
  cyl(trim, 0, 0.383, 0.228, gem, gem, 0.013, 16, 0, pi / 2)
  ball(eye, 0, 0.383, 0.24, gem * 0.59, gem * 0.59, 0.02)
  for (const s of [-1, 1]) {
    start(s < 0 ? 'left' : 'right')
    ball(trim, 0, 0, 0, 0.083, 0.086, 0.091)
    cyl(shell, 0, -0.076, 0, 0.076, 0.084, 0.144, 16)
    cyl(metal, 0, -0.117, 0, 0.087, 0.09, 0.024, 16)
    if (rook) box(shell, 0, -0.01, 0, 0.209, 0.16, 0.226)
    else ball(shell, 0, 0.006, 0, 0.096, 0.082, 0.107)
    hoop(metal, 0, -0.024, 0, 0.091, 0.012)
    ball(trim, 0, -0.179, 0.035, 0.075, 0.075, 0.076)
    box(shell, 0, -0.184, 0.069, 0.132, 0.109, 0.095)
    box(metal, 0, -0.19, 0.114, 0.088, 0.021, 0.015)
  }
  start('shield')
  if (!pawn && !'bq'.includes(role)) {
    cyl(metal, 0, 0, 0.019, 0.14, 0.14, 0.036, 8, 0, pi / 2)
    cyl(trim, 0, 0, 0.044, 0.124, 0.124, 0.029, 8, 0, pi / 2)
    hoop(shell, 0, 0, 0.065, 0.081, 0.013, 0)
    ball(eye, 0, 0, 0.064, 0.041, 0.041, 0.02)
  } else {
    hoop(metal, 0, 0, 0.014, 0.077, 0.014, 0)
    ball(eye, 0, 0, 0.023, 0.052)
  }
  start('weapon')
  cyl(metal, 0, 0.043, 0, 0.021, 0.021, 0.329)
  if ((royal && role == 'k') || horse) {
    box(metal, 0, 0.115, 0, 0.206, 0.042, 0.063)
    const blade = new T.OctahedronGeometry(1).scale(0.062, 0.289, 0.033)
    make(blade, light, 0, 0.305, 0)
    box(eye, 0, 0.253, 0.03, 0.015, 0.27, 0.01)
    ball(eye, 0, 0.116, 0.039, 0.028)
  } else if (rook) {
    box(trim, 0, 0.226, 0, 0.214, 0.178, 0.211)
    box(shell, 0, 0.236, 0, 0.221, 0.104, 0.218)
    box(eye, 0, 0.243, 0.113, 0.151, 0.021, 0.013)
  } else if (pawn) {
    cyl(trim, 0, 0.115, 0, 0.038, 0.043, 0.19)
    make(new T.OctahedronGeometry(0.053).scale(1, 1.8, 1), eye, 0, 0.26, 0)
  } else {
    cyl(metal, 0, 0.12, 0, 0.017, 0.021, 0.69)
    hoop(metal, 0, 0.493, 0, 0.1, 0.016, 0)
    make(new T.OctahedronGeometry(0.067).scale(0.78, 1.42, 0.78), eye, 0, 0.493, 0)
  }
  start('head')
  cyl(trim, 0, -0.206, 0, 0.113, 0.128, 0.09)
  if (horse) {
    hoop(trim, 0, 0.153, 0, white ? 0.185 : 0.231, 0.026)
    for (let s of [-1, 1]) {
      cyl(shell, s * 0.131, 0.211, -0.066, 0.008, 0.072, 0.209, 6, -s * 0.21)
    }
    for (let i = 0; i < 7; i++)
      ball(trim, 0, 0.346 - i * 0.036, -0.007 - i * 0.041, 0.071, 0.089, 0.078)
    for (let i = 0; i < 6; i++)
      ball(eye, 0, 0.384 - i * 0.036, -0.007 - i * 0.041, 0.026, 0.067, 0.041)
    box(gold, 0, 0.204, 0.132, 0.044, 0.107, 0.04, 0, -0.4)
  }
  if (rook) {
    cyl(shell, 0, 0.217, 0, 0.253, 0.227, 0.097, 12)
    cyl(trim, 0, 0.268, 0, 0.202, 0.202, 0.018, 12)
    for (let i = 0; i < 6; i++) {
      let t = (i * pi) / 3
      box(shell, 0.199 * Math.sin(t), 0.31, 0.199 * Math.cos(t), 0.135, 0.121, 0.11, 0, 0, t)
    }
  } else if (role == 'b') {
    cyl(trim, 0, 0.188, 0, 0.218, 0.233, 0.061)
    cyl(shell, 0, 0.3, 0, 0.037, 0.23, 0.213)
    box(trim, 0, 0.313, 0.135, 0.039, 0.2, 0.04, -0.48, -0.69)
    ball(gold, 0, 0.423, 0, 0.036)
  } else if (royal) {
    start('crown')
    cyl(gold, 0, 0.205, 0, 0.242, 0.216, 0.083)
    hoop(gold, 0, 0.17, 0, 0.224, 0.015)
    for (let i = 0; i < 8; i++) {
      let t = (i * pi) / 4,
        x = 0.211 * Math.sin(t),
        z = 0.211 * Math.cos(t)
      if (role == 'q') {
        cyl(gold, x, 0.285, z, 0.01, 0.063, 0.178, 6)
        ball(i % 2 ? gold : eye, x, 0.377, z, 0.031)
      } else box(gold, x, 0.283, z, 0.09, 0.092, 0.072, 0, 0, t)
    }
    ball(eye, 0, 0.211, 0.228, 0.033)
    if (role == 'k') {
      ball(trim, 0, 0.25, 0, 0.19, 0.09, 0.19)
      box(gold, 0, 0.413, 0, 0.059, 0.203, 0.057)
      box(gold, 0, 0.429, 0, 0.161, 0.05, 0.058)
    }
  }
  for (const [id, v] of Object.entries(parts)) {
    v.geometry = mergeGeometries(v.g)
  }
  return Object.fromEntries(
    Object.entries(parts).map(([k, v]) => [k, { p: v.p, geometry: v.geometry }]),
  )
}
const models = {}
export async function loadActors() {
  const loader = new GLTFLoader()
  await Promise.all(
    ['w', 'b'].map(async (side) => {
      const id = side == 'w' ? 'ubik' : 'aixbt'
      const bytes = Uint8Array.from(atob(document.getElementById(id + 'Actor').textContent), (c) =>
        c.charCodeAt(0),
      )
      const model = await loader.parseAsync(bytes.buffer, '')
      const tuned = new Set()
      model.scene.traverse((n) => {
        if (n.isMesh) {
          n.material.roughness = 0.69
          n.material.metalness = 0.025
          n.material.envMapIntensity = 0.65
          n.frustumCulled = false
          n.castShadow = false
          n.receiveShadow = false
          const m = n.material
          if (!tuned.has(m)) {
            tuned.add(m)
            const eye = /dome paint|iris/.test(m.name)
            const gain = eye ? 1.37 : side == 'w' ? 0.82 : 0.78
            if (side == 'b') m.color.multiply(new T.Color(1.05, 0.935, 1.3))
            m.roughness = eye ? 0.22 : 0.43
            if (/woven robe/.test(m.name)) m.color.multiply(new T.Color(1.45, 1.06, 1.78))
            m.onBeforeCompile = (shader) => {
              shader.fragmentShader = shader.fragmentShader.replace(
                '#include <opaque_fragment>',
                'outgoingLight = outgoingLight * 0.79 + diffuseColor.rgb * ' +
                  gain.toFixed(2) +
                  ';\n#include <opaque_fragment>',
              )
            }
            m.customProgramCacheKey = () => String(gain)
          }
        }
      })
      models[side] = model
    }),
  )
}
const pool = new Map()
export function retire(actor) {
  actor = actor.actor ?? actor
  if (!pool.has(actor.key)) pool.set(actor.key, [])
  pool.get(actor.key).push(actor)
}
export function soldier(type, side, refresh, viewer = false) {
  const key = type + side
  if (!viewer && pool.get(key)?.length) {
    const actor = pool.get(key).pop()
    actor.energy = 0
    actor.mesh.rotation.set(0, 0, 0)
    if (actor.bones.crown) {
      actor.bones.crown.position.set(0, 0, 0)
      actor.bones.crown.rotation.set(0, 0, 0)
      actor.bones.crown.scale.setScalar(1)
    }
    actor.mesh.visible = true
    actor.mesh.scale.setScalar(sizes[type])
    return actor
  }
  const parts = (cache[key] ??= sculpt(type, side)),
    mesh = new T.Group(),
    body = new T.Group(),
    bones = {}
  const white = side === 'w'
  mesh.add(body)
  mesh.scale.setScalar(sizes[type])
  for (const [name, v] of Object.entries(parts)) {
    const obj = new T.Mesh(v.geometry, enamel)
    bones[name] = obj
    obj.castShadow = true
    obj.receiveShadow = true
    ;(name === 'base' || name === 'core' ? mesh : body).add(obj)
  }
  const face = models[side].scene.clone()
  const skull = bones.head
  skull.add(face)
  if (bones.crown) skull.add(bones.crown)
  // Source heads in their bind pose. No limb or nonuniform rig scaling.
  const size = white ? 1.69 : 1.55
  face.scale.setScalar(size)
  face.position.set(0, -size * (white ? 1.668 : 1.677), white ? -0.012 : -0.046)
  const angle = type === 'n' ? 0.51 : 0.17
  const w = type === 'r' ? 0.222 : 0.19
  bones.right.add(bones.weapon)
  bones.left.add(bones.shield)
  const actor = { mesh, pose, angle, bones, skull, key, energy: 0 }
  function pose(
    yaw,
    step = 0,
    walk = 0,
    wind = 0,
    hit = 0,
    recoil = 0,
    fall = 0,
    phase = 0,
    travel = 0,
    look = 0,
    idle = 0,
  ) {
    const f = actor.energy
    const breathing = Math.sin(idle * 2.35) * (0.56 + 0.44 * f)
    mesh.rotation.y = yaw
    body.position.y = 0.127 * f + 0.009 * breathing + 0.022 * walk
    body.rotation.x = 0.06 * walk - 0.16 * wind + 0.2 * hit - 0.26 * recoil - 0.59 * fall
    body.rotation.y = wind * 0.33 - hit * 0.36
    skull.position.set(0, 0.68 + 0.037 * f + 0.006 * breathing, 0)
    skull.rotation.x =
      (viewer ? -0.05 : white ? -0.56 : -0.47) +
      0.44 * (viewer ? 0 : look) +
      0.14 * wind +
      0.1 * hit
    skull.rotation.y = -body.rotation.y * 0.7 + 0.069 * Math.sin(idle * 1.14)
    skull.rotation.x += breathing * 0.045
    skull.rotation.z = 0
    bones.left.position.set(-w - f * 0.065, 0.405 + 0.04 * f, 0)
    bones.right.position.set(w + f * 0.065, 0.405 + 0.04 * f, 0)
    const swing = phase * Math.sin(travel * 2 * pi) * 0.31
    bones.left.rotation.set(-0.86 * f - 0.51 * recoil + swing, 0, -0.22 * f)
    bones.right.rotation.set(
      -0.68 * f - 1.42 * wind - 0.74 * hit - 0.77 * recoil - swing,
      0,
      0.24 * f,
    )
    bones.shield.position.set(0, -0.173, 0.124)
    bones.shield.rotation.x = -bones.left.rotation.x
    bones.weapon.position.set(0, -0.171, 0.088)
    bones.weapon.rotation.set(-bones.right.rotation.x - 0.73 * wind + hit * 1.35, 0, -0.4 * f)
    for (const item of [bones.weapon, bones.shield]) {
      item.visible = f > 0.04
      item.scale.setScalar(Math.max(0.001, f))
    }
  }
  return actor
}
