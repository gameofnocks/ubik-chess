import * as T from 'three'
const { sin, cos, PI } = Math,
  V = T.Vector3,
  up = new V(0, 1, 0)
const clamp = (x) => Math.min(1, Math.max(0, x))
const ramp = (t, a, b) => T.MathUtils.smoothstep(t, a, b)
const rise = (t, a, b) => sin(PI * clamp((t - a) / (b - a)))
const at = (p, y) => p.clone().addScaledVector(up, y)

// Small pools reuse a fixed set of GPU buffers across all twelve attacks.
export function makeEffects(scene, tiles, canvasMap) {
  const stage = new T.Group()
  scene.add(stage)
  const palette = {
    line: new T.CylinderGeometry(1, 1, 1, 8),
    shard: new T.OctahedronGeometry(1),
    ring: new T.TorusGeometry(1, 0.024, 6, 64),
    arc: new T.TorusGeometry(1, 0.042, 6, 48, PI * 1.25),
    orb: new T.SphereGeometry(1, 24, 16),
  }
  const aura = canvasMap(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [x, v] of [
      [0, 1],
      [0.12, 0.8],
      [0.31, 0.32],
      [0.55, 0.09],
      [1, 0],
    ])
      g.addColorStop(x, 'rgba(255,255,255,' + v + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const pools = {},
    counts = {}
  function begin() {
    for (const [kind, list] of Object.entries(pools)) {
      for (let i = 0; i < counts[kind]; i++) list[i].visible = false
      counts[kind] = 0
    }
    stage.visible = true
  }
  function shape(kind, color, alpha, p) {
    const list = (pools[kind] ??= [])
    const i = counts[kind] ?? 0
    counts[kind] = i + 1
    let o = list[i]
    if (!o) {
      const opts = {
        transparent: true,
        depthWrite: false,
        blending: kind === 'orb' ? T.NormalBlending : T.AdditiveBlending,
      }
      o = list[i] =
        kind === 'glow'
          ? new T.Sprite(new T.SpriteMaterial({ ...opts, map: aura }))
          : new T.Mesh(palette[kind], new T.MeshBasicMaterial(opts))
      stage.add(o)
    }
    o.visible = alpha > 0.001
    o.position.copy(p)
    o.material.color.setHex(color)
    o.material.opacity = clamp(alpha)
    o.scale.setScalar(1)
    o.quaternion.identity()
    return o
  }
  function shine(p, size, c, v) {
    shape('glow', c, v, p).scale.set(size, size, 1)
  }
  function line(a, b, width, c, v) {
    const beam = shape('line', c, v, a),
      delta = b.clone().sub(a)
    beam.position.lerp(b, 0.5)
    beam.scale.set(width, delta.length(), width)
    if (delta.lengthSq()) beam.quaternion.setFromUnitVectors(up, delta.normalize())
  }
  function ring(p, r, c, v, x = PI / 2, y = 0, z = 0, arc = false) {
    const o = shape(arc ? 'arc' : 'ring', c, v, p)
    o.scale.setScalar(r)
    o.rotation.set(x, y, z, 'YXZ')
    return o
  }
  // The tile fractures along actual radial seams. Every fragment has a
  // separate trajectory and returns to its exact corner before the next turn.
  const fragments = []
  const cracks = new T.Group()
  scene.add(cracks)
  cracks.visible = false
  const points = []
  for (let a = 0; a < 16; a++) {
    const k = (a % 4) * 0.25 - 0.5
    const [x, z] = [
      [-0.5, k],
      [k, 0.5],
      [0.5, -k],
      [-k, -0.5],
    ][a >> 2]
    points.push(new V(x, 0, z))
  }
  for (let i = 0; i < 16; i++) {
    const tri = [new V(0.035, 0, 0.026), points[i], points[(i + 1) % 16]]
    const center = tri.reduce((a, b) => a.add(b), new V()).multiplyScalar(1 / 3)
    const top = tri.map((v) => v.clone().sub(center)),
      bottom = top.map((v) => at(v, -0.046))
    const geo = new T.BufferGeometry().setFromPoints([...top, ...bottom])
    geo.setIndex([0, 1, 2, 5, 4, 3, 0, 3, 1, 3, 4, 1, 1, 4, 2, 4, 5, 2, 2, 5, 0, 5, 3, 0])
    geo.computeVertexNormals()
    const item = new T.Mesh(geo, tiles[0].material)
    cracks.add(item)
    fragments.push({ item, center })
  }
  const lava = new T.Mesh(
    new T.PlaneGeometry(0.995, 0.995).rotateX(-PI / 2),
    new T.MeshBasicMaterial(),
  )
  lava.position.y = -0.018
  cracks.add(lava)
  let broken
  function fracture(p, t, ink) {
    if (t <= 0 || t >= 1) {
      if (broken) broken.visible = true
      broken = null
      cracks.visible = false
      return
    }
    if (!broken) {
      broken = tiles[(p.z + 3.5) * 8 + p.x + 3.5]
      broken.visible = false
      cracks.position.set(p.x, 0.047, p.z)
      cracks.visible = true
      lava.material.color.setHex(ink)
    }
    fragments.forEach(({ item, center }, i) => {
      const x = clamp((t - 0.05 * (i % 3)) / 0.89)
      const bounce = 4 * x * (1 - x)
      item.material = broken.material
      item.position.copy(center).multiplyScalar(1 + 0.54 * bounce)
      item.position.y += (0.08 + 0.31 * (0.5 + 0.5 * cos(i * 67))) * bounce
      item.rotation.set(0.85 * sin(i * 3) * bounce, 0.35 * bounce, 0.65 * cos(i) * bounce)
    })
  }
  function stop() {
    fracture(null, 0)
    stage.visible = false
  }
  // Local basis: forward follows the board move, right crosses the attack.
  function strike(o, d, t, dir, move) {
    begin()
    const key = o.color + o.type,
      white = o.color === 'w'
    const ink = white ? 0xff681b : 0x9b43ff,
      hot = white ? 0xffdf83 : 0x40eeff
    const p = d.end,
      center = at(p, 0.58),
      right = new V(dir.z, 0, -dir.x)
    const q = (f, h, r = 0) => at(p, h).addScaledVector(dir, f).addScaledVector(right, r)
    const src = at(o.mesh.position, 0.55)
    const build = rise(t, 0.275, 0.7),
      power = rise(t, 0.424, 0.765),
      rush = ramp(t, 0.397, 0.536)
    const recoil = rise(t, 0.53, 0.78),
      a = t * PI * 6
    const yaw = Math.atan2(dir.x, dir.z)
    const glow = (pos, n) => shine(pos, n, ink, 0.68 * build)
    if (!move.trap) fracture(p, (t - 0.529) / 0.342, ink)
    if (t < 0.18 || t > 0.9) return
    switch (key) {
      case 'wp': {
        const tip = src.clone().lerp(center, rush * 1.31)
        line(src, tip, 0.042, hot, build)
        line(src, tip, 0.096, ink, build * 0.35)
        shine(tip, 0.85, hot, build)
        for (let j = 0; j < 3; j++)
          ring(src.clone().lerp(tip, j * 0.34), 0.075 + 0.052 * j, ink, build, 0, yaw)
        break
      }
      case 'bp': {
        for (let k = 0; k < 3; k++) {
          let last = src
          for (let i = 1; i <= 9; i++) {
            const v = i / 9,
              s = sin(v * PI) * 0.22
            const end = src
              .clone()
              .lerp(center, v * clamp(rush * 1.46))
              .addScaledVector(right, s * sin(54 * i + 3 * k + 87 * t))
            end.y += s * cos(i * 51 + k * 9 + t * 147)
            line(last, end, k ? 0.012 : 0.02, k ? ink : hot, build)
            last = end
          }
        }
        glow(center, 2)
        break
      }
      case 'wn': {
        const v = clamp((t - 0.372) / 0.207)
        const end = q(-0.14, 0.6)
        ring(end, 0.75, hot, power, 0.24, yaw, -v * PI * 1.37, true)
        ring(end, 0.83, ink, power, 0.24, yaw, -v * PI * 1.37 + 0.1, true)
        line(q(-0.57, 1.71), q(0.25, 0.08), 0.035, hot, power)
        glow(end, 1.3)
        break
      }
      case 'bn': {
        for (let i = 0; i < 4; i++) {
          const f = ramp(t, 0.302 + i * 0.037, 0.493 + i * 0.037)
          const z = (i % 2 ? 1 : -1) * 0.27
          line(
            q(-1.72 + f, 0.45 + i * 0.087, z),
            q(-1.32 + f * 2, 0.47 + i * 0.087, -z),
            0.023,
            i % 2 ? ink : hot,
            build,
          )
          ring(q(-1.19 + i * 0.34, 0.57), 0.47, ink, build, 0, yaw, 0.25 * i)
        }
        shine(src, 1.52, hot, build)
        break
      }
      case 'wb': {
        const k = ramp(t, 0.339, 0.526)
        const base = q(0, 3.8 * (1 - k))
        line(base, q(0, 4.7), 0.059, 0xfffcdd, build)
        line(base, q(0, 4.7), 0.19, ink, 0.39 * build)
        for (let i = 0; i < 5; i++)
          ring(q(0, 1.65 * (1 - k) + 0.04 + i * 0.28), 0.24 + 0.19 * sin(i + a) * 0.42, hot, build)
        shine(base, 2, hot, build)
        break
      }
      case 'bb': {
        const portal = q(0.29, 0.64)
        const radius = 0.68 * rise(t, 0.294, 0.816)
        const disk = shape('orb', 0x09021b, 1, portal)
        disk.rotation.y = yaw
        disk.scale.set(radius, radius, 0.045)
        for (let i = 0; i < 6; i++)
          ring(portal, radius * (1 + 0.064 * i), i % 2 ? hot : ink, build, 0, yaw, a + i, true)
        for (let j = 0; j < 7; j++) {
          const ang = a + (j * PI * 2) / 7
          const end = q(0.03, 0.64 + sin(ang) * radius, cos(ang) * radius)
          shine(end, 0.44, ink, build)
        }
        break
      }
      case 'wr': {
        for (let i = 0; i < 7; i++) {
          const f = clamp((t - 0.437 - i * 0.009) / 0.22)
          const base = q(-0.85 + i * 0.25, 0, (i % 2 ? 1 : -1) * 0.23)
          const r = sin(f * PI)
          const s = shape('shard', i % 2 ? ink : hot, r, base)
          s.scale.set(0.107, 0.93 * r, 0.12)
          s.rotation.z = (i % 2 ? 1 : -1) * 0.27
        }
        for (let j = 0; j < 3; j++)
          ring(q(0, 0.039), 0.025 + recoil * (0.72 + j * 0.36), j % 2 ? ink : hot, recoil)
        glow(p, 2)
        break
      }
      case 'br': {
        for (let i = 0; i < 5; i++) {
          const h = 0.08 + i * 0.22
          const r = 0.12 + 0.83 * (1 - rush) + 0.22 * recoil
          ring(q(0, h), r, i % 2 ? hot : ink, build, PI / 2 + sin(a + i) * 0.15, 0, a + i, true)
        }
        for (let i = 0; i < 4; i++) {
          const k = (i * PI) / 2 + a
          line(q(sin(k) * 1.1, 1.15, cos(k) * 1.1), center, 0.014, ink, build)
        }
        shine(center, 2, hot, power)
        break
      }
      case 'wq': {
        for (let i = 0; i < 9; i++) {
          const r = 1.1 * (1 - rush) + 0.65 * recoil,
            theta = a + (i * 2 * PI) / 9
          const pos = q(r * cos(theta), 0.74 + 0.45 * cos(i * 4 + a), r * sin(theta))
          const j = shape('shard', i % 2 ? hot : ink, build, pos)
          j.scale.set(0.048, 0.205, 0.048)
          j.rotation.set(theta, 0, a)
          shine(pos, 0.5, ink, build)
        }
        ring(center, 0.78, hot, build, 1.2, a, a, true)
        ring(center, 0.76, ink, build, 1.97, -a, -a, true)
        break
      }
      case 'bq': {
        for (let i = 0; i < 5; i++) {
          const v = rise(t, 0.336 + i * 0.049, 0.482 + i * 0.049)
          const side = i % 2 ? 1 : -1
          const xy = 0.18 + i * 0.149
          line(
            q(-0.65, xy + 0.38 * side, -0.58),
            q(0.66, xy - 0.38 * side, 0.58),
            0.032,
            i % 2 ? ink : hot,
            v,
          )
          ring(q(0, xy), 0.67, i % 2 ? hot : ink, v, PI / 2 + side * 0.65, yaw, 2.4 * a + i, true)
        }
        shine(center, 1.44, ink, power)
        break
      }
      case 'wk': {
        const pos = q(0, 1.48 - 0.87 * rush)
        for (let i = 0; i < 12; i++) {
          const ang = (i * PI) / 6
          line(
            pos
              .clone()
              .addScaledVector(right, 0.29 * cos(ang))
              .addScaledVector(up, 0.29 * sin(ang)),
            pos
              .clone()
              .addScaledVector(right, 0.48 * cos(ang))
              .addScaledVector(up, 0.48 * sin(ang)),
            0.016,
            hot,
            build,
          )
        }
        ring(pos, 0.29, hot, build, 0, yaw)
        line(q(0, 2.25), p, 0.029, hot, power)
        line(q(0, 0.73, -1.34), q(0, 0.73, 1.34), 0.023, hot, power)
        shine(pos, 1.63, ink, build)
        break
      }
      case 'bk': {
        for (let j = 0; j < 3; j++)
          ring(center, 0.84 - 0.13 * j, j === 1 ? hot : ink, build, 1.05 * j, a * 0.57 + j, a)
        for (let j = 0; j < 10; j++) {
          const ang = (2 * PI * j) / 10 + 1.5 * rush
          const r = 0.77 * (1 - rush) + 0.94 * recoil
          const pt = q(r * cos(ang), 0.68 + r * sin(ang), 0.23 * cos(2 * ang))
          const s = shape('shard', j % 3 ? ink : hot, build, pt)
          s.scale.set(0.048, 0.17, 0.052)
          s.rotation.set(ang, 0, ang)
        }
        shine(center, 1.58, ink, power)
        break
      }
    }
    if (move.secret === 'passage') {
      for (let i = 0; i < 3; i++)
        ring(q(0, 0.08 + i * 0.26), 0.55, hot, build, 1.44, a + i, a, true)
    } else if (move.secret === 'coronation') {
      const v = rise(t, 0.535, 0.917)
      for (let i = 0; i < 7; i++) {
        const p = at(o.mesh.position, 1.16 + 0.13 * v)
        p.x += 0.198 * cos((i * 2 * PI) / 7)
        p.z += 0.198 * sin((i * 2 * PI) / 7)
        shape('shard', 0xffca4e, v, p).scale.set(0.047, 0.112, 0.047)
      }
      ring(at(o.mesh.position, 1.22), 0.198, 0xffbd3d, v)
    }
  }
  function finale(p, t, side) {
    begin()
    const c = side === 'w' ? 0xff9b25 : 0x9d4cff
    const f = rise(t, 0.07, 0.87),
      y = 1.14 + 0.52 * rise(t, 0.11, 0.68)
    const center = at(p, y)
    for (let i = 0; i < 3; i++)
      ring(center, 0.34 + i * 0.11, c, f, PI / 2 + 0.24 * sin(t * 9 + i), 0, t * 8 + i * 2, true)
    for (let j = 0; j < 12; j++) {
      const a = (j * PI) / 6 + t * 2
      const pt = at(p, 0.03)
      pt.x += 0.53 * cos(a)
      pt.z += 0.53 * sin(a)
      line(pt, at(pt, (0.6 + 0.5 * sin(j * 3 + t * 14)) * f), 0.012, c, f)
    }
    const v = ramp(t, 0.48, 0.84)
    ring(at(p, 0.046), 0.26 + v * 2.7, c, 1 - v)
    shine(center, 1.3, c, f)
    shine(at(p, 0.65), 2.6, c, rise(t, 0.44, 0.68))
  }
  return { strike, finale, stop }
}
