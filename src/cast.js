import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const pi = Math.PI
const enamel = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.087, roughness: 0.52 })
const sizes = { p: 0.794, n: 0.958, r: 0.93, b: 0.95, k: 0.986, q: 0.97 }
const cache = {}
function sculpt(role, side) {
  const white = side == 'w',
    pawn = role == 'p',
    royal = 'qk'.includes(role),
    rook = role == 'r',
    horse = role == 'n'
  const shell = white ? 0xfff4e3 : 0x8853df,
    light = white ? 0xfffff8 : 0xc593ff,
    trim = white ? 0x16737a : 0x3d147e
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
  start('base')
  cyl(leather, 0, 0.026, 0, 0.325, 0.335, 0.052)
  cyl(shell, 0, 0.067, 0, 0.302, 0.325, 0.039)
  hoop(white ? 0xf68238 : 0xb169ff, 0, 0.042, 0, 0.326, 0.012)
  for (let s of [-1, 1]) {
    if (s < 0 && role != 'q' && role != 'b' && !pawn) {
      start('shield')
      if (rook) {
        box(trim, 0, -0.217, 0.07, 0.217, 0.18, 0.22)
        box(eye, 0, -0.212, 0.189, 0.135, 0.046, 0.017)
      } else {
        cyl(gold, 0, -0.171, 0.115, 0.143, 0.143, 0.04, 8, 0, pi / 2)
        cyl(trim, 0, -0.171, 0.147, 0.122, 0.122, 0.028, 8, 0, pi / 2)
        hoop(eye, 0, -0.171, 0.17, 0.068, 0.015, 0)
      }
    }
    if (s > 0) {
      start('weapon', 0, -0.224, 0.043)
      ball(white ? 0xeed4b9 : 0x8770ca, 0.075, -0.228, 0.081, 0.037, 0.035, 0.038)
      if (role == 'k' || horse) {
        box(gold, 0.079, -0.226, 0.07, 0.053, 0.29, 0.066, -0.075)
        box(gold, 0.079, -0.123, 0.07, 0.183, 0.039, 0.09)
        box(light, 0.079, 0.077, 0.07, 0.083, 0.36, 0.044)
        box(eye, 0.079, 0.075, 0.096, 0.018, 0.33, 0.016)
        cyl(light, 0.079, 0.29, 0.07, 0.002, 0.048, 0.095, 5)
      } else if (role == 'q' || role == 'b') {
        cyl(gold, 0.076, -0.106, 0.061, 0.018, 0.021, 0.665)
        hoop(gold, 0.076, 0.289, 0.061, 0.069, 0.015, 0)
        ball(eye, 0.076, 0.289, 0.061, 0.047)
      } else if (rook) {
        box(shell, 0.055, -0.203, 0.05, 0.229, 0.204, 0.259)
        cyl(eye, 0.055, -0.203, 0.196, 0.075, 0.075, 0.039, 8, 0, pi / 2)
      } else {
        box(trim, 0.083, -0.165, 0.032, 0.055, 0.247, 0.055)
        box(eye, 0.083, 0.008, 0.032, 0.046, 0.135, 0.045)
      }
    }
  }
  start('head', 0, 0.854, 0)
  // The neck joint carries the face mesh as well as each role's headpiece.
  cyl(white ? 0x31535a : 0x71579e, 0, 0.03, 0, 0.005, 0.005, 0.006)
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
    if (id == 'weapon') v.geometry.translate(-0.077, 0.229, -0.045)
    if (id == 'shield') v.geometry.translate(0, 0.177, -0.038)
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
            const gain = eye ? 1.37 : side == 'w' ? 1.04 : 0.922
            if (side == 'b') m.color.multiply(new T.Color(1.05, 0.935, 1.3))
            m.roughness = eye ? 0.22 : 0.72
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
  if (!pool.has(actor.key)) pool.set(actor.key, [])
  pool.get(actor.key).push(actor)
}
export function soldier(type, side, refresh, viewer = false) {
  const key = type + side
  if (!viewer && pool.get(key)?.length) {
    const actor = pool.get(key).pop()
    actor.mesh.visible = true
    actor.mesh.scale.setScalar(sizes[type])
    return actor
  }
  const parts = (cache[key] ??= sculpt(type, side)),
    mesh = new T.Group(),
    body = new T.Group(),
    bones = {}
  mesh.add(body)
  mesh.scale.setScalar(sizes[type])
  const asset = models[side],
    figure = clone(asset.scene),
    white = side == 'w'
  body.add(figure)
  figure.scale.set(0.785, 0.428, 0.645)
  figure.position.y = 0.086
  const mixer = new T.AnimationMixer(figure)
  const actions = {}
  for (const clip of asset.animations) {
    const action = mixer.clipAction(clip)
    action.play()
    action.weight = 0
    actions[clip.name] = action
  }
  const joint = (name) => figure.getObjectByName(name)
  const eyeL = joint('eye_l'),
    eyeR = joint('eye_r')
  const skull = joint('Head'),
    upperL = joint('upperarm_l'),
    upperR = joint('upperarm_r')
  const lowerL = joint('lowerarm_l'),
    lowerR = joint('lowerarm_r')
  const swordHand = joint('hand_l'),
    shieldHand = joint('hand_r')
  const scale = new T.Vector3(white ? 2.41 : 2.23, white ? 3.62 : 3.27, white ? 2.21 : 2.25)
  // Attach the role-specific regalia to the skull, retaining each mesh's own rig.
  const kit = new T.Group()
  skull.add(kit)
  kit.scale.set(
    1 / (scale.x * figure.scale.x),
    1 / (scale.y * figure.scale.y),
    1 / (scale.z * figure.scale.z),
  )
  kit.position.set(0, white ? 0.102 : 0.09, white ? -0.054 : 0.026)
  for (const [name, v] of Object.entries(parts)) {
    const bone = new T.Mesh(v.geometry, enamel)
    bone.castShadow = true
    bone.receiveShadow = true
    bones[name] = bone
    if (name == 'head') kit.add(bone)
    else if (name == 'base') mesh.add(bone)
    else body.add(bone)
  }
  const angle = type == 'n' ? 0.52 : 0.22
  // Convert the model-space motion to each joint's local frame.
  const parentRotation = new T.Quaternion(),
    direction = new T.Vector3(),
    invFigure = new T.Matrix4(),
    relative = new T.Matrix4()
  function rotate(bone, axis, angle) {
    bone.parent.updateWorldMatrix(true, false)
    relative.multiplyMatrices(invFigure, bone.parent.matrixWorld)
    parentRotation.setFromRotationMatrix(relative).invert()
    direction.copy(axis).applyQuaternion(parentRotation)
    bone.rotateOnWorldAxis(direction, angle)
  }
  const anchor = new T.Vector3(),
    local = new T.Matrix4(),
    axis = new T.Vector3(1, 0, 0),
    twist = new T.Vector3(0, 0, 1)
  function grip(item, hand, x, y, z, rx, rz) {
    if (!item) return
    hand.updateWorldMatrix(true, false)
    local.copy(body.matrixWorld).invert().multiply(hand.matrixWorld)
    anchor.setFromMatrixPosition(local)
    item.position.copy(anchor)
    item.position.x += x
    item.position.y += y
    item.position.z += z
    item.rotation.set(rx, 0, rz)
  }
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
    mesh.rotation.y = yaw
    body.rotation.x = 0.055 * walk - 0.24 * wind + 0.34 * hit - 0.56 * recoil - fall * 1.35
    body.rotation.y = wind * 0.43 - hit * 0.5
    const motion = type == 'n' ? 'Jump' : step > 3 ? 'Run' : 'Walk'
    for (const [n, a] of Object.entries(actions)) {
      a.weight = n == 'Idle' ? 1 - phase : n == motion ? phase : 0
      a.time =
        n == 'Idle'
          ? idle % a.getClip().duration
          : n == 'Jump'
            ? (travel % 1) * a.getClip().duration
            : (travel % 1) * a.getClip().duration
    }
    // Apply the original pose first, then layer the attack on its shoulder joints.
    if (skull.rest)
      for (const b of [skull, upperL, upperR, lowerL, lowerR]) b.quaternion.copy(b.rest)
    mixer.update(0)
    for (const b of [skull, upperL, upperR, lowerL, lowerR]) {
      b.rest ??= new T.Quaternion()
      b.rest.copy(b.quaternion)
    }
    skull.scale.copy(scale)
    if (white) {
      eyeL.scale.setScalar(1.13)
      eyeR.scale.setScalar(1.13)
    }
    skull.rotateX((white ? -0.722 : -0.63) + look + wind * 0.19 + hit * 0.09 + recoil * 0.35)
    const blade = 'kn'.includes(type),
      cast = 'bq'.includes(type)
    const lift = blade
      ? wind * 2.15 + hit * 1.15
      : cast
        ? wind * 1.82 + hit * 1.17
        : wind * 0.42 + hit * 1.55
    figure.updateWorldMatrix(true, false)
    invFigure.copy(figure.matrixWorld).invert()
    rotate(upperL, axis, -lift - recoil * 0.95)
    rotate(upperL, twist, (white ? 0.083 : 0.036) + wind * 0.38)
    rotate(upperR, axis, -0.095 - 0.53 * wind - 1.11 * recoil)
    rotate(upperR, twist, white ? -0.088 : -0.044)
    rotate(lowerL, axis, -0.176 - 0.37 * wind)
    rotate(lowerR, axis, -0.17)
    grip(
      bones.weapon,
      swordHand,
      0.001,
      -0.043,
      0.01,
      wind * -0.94 + hit * (blade ? 1.26 : cast ? 0.78 : 0.12),
      -0.26 * (1 - hit),
    )
    grip(bones.shield, shieldHand, -0.018, -0.015, 0.064, -0.09 - recoil * 0.52, 0)
  }
  return { mesh, pose, angle, bones, skull, key }
}
