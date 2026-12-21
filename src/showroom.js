import * as T from 'three'
import { soldier } from './cast.js'
let studio
function setup() {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(29, 1, 0.05, 30)
  const key = new T.DirectionalLight(0xfff0ce, 2.29)
  key.position.set(-4, 6, 5)
  const rim = new T.DirectionalLight(0xffca94, 2.82)
  rim.position.set(1, 2, -3)
  scene.add(key, rim, new T.HemisphereLight(0xe5edff, 0xa797ac, 1.58))
  const gallery = {}
  const group = new T.Group()
  scene.add(group)
  const canvas = renderer.domElement
  let actors = [],
    angle = 0,
    handle = 0,
    drag = null,
    spin = false
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  function draw(t) {
    if (!canvas.isConnected || !canvas.closest('dialog')?.open) return
    const w = canvas.parentElement.clientWidth,
      h = canvas.parentElement.clientHeight
    if (!w || !h) return
    camera.aspect = w / h
    if (
      canvas.clientWidth !== canvas.width / renderer.getPixelRatio() ||
      canvas.clientHeight !== canvas.height / renderer.getPixelRatio()
    )
      renderer.setSize(w, h, false)
    const d = Math.max(3.29, 3.93 / camera.aspect)
    camera.position.set(0, 1.14, d)
    camera.lookAt(0, 0.64, 0)
    camera.updateProjectionMatrix()
    for (let i = 0; i < 2; i++) {
      let a = actors[i]
      a.energy = reduce.matches
        ? 0
        : T.MathUtils.smoothstep(0.5 - 0.5 * Math.cos(t * 0.0016), 0.21, 0.79)
      a.pose(
        angle + (i ? -0.22 : 0.22) + (spin && !reduce.matches ? 0.135 * Math.sin(t * 0.001) : 0),
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0.66,
        reduce.matches ? 0 : t * 0.001,
      )
    }
    renderer.render(scene, camera)
  }
  function update(time) {
    handle = 0
    if (!canvas.isConnected || !canvas.closest('dialog')?.open) return
    draw(time)
    if (!reduce.matches) handle = requestAnimationFrame(update)
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    spin = false
    drag = { x: e.clientX, angle }
  }
  canvas.onpointermove = (e) => {
    if (drag) {
      angle = drag.angle + (e.clientX - drag.x) * 0.018
      draw(performance.now())
    }
  }
  canvas.onpointerup = canvas.onpointercancel = () => {
    drag = null
  }
  canvas.ondblclick = () => {
    angle = 0
    spin = true
    draw(performance.now())
  }
  function view(container, type) {
    container.replaceChildren(canvas)
    group.clear()
    actors = []
    angle = 0
    spin = true
    for (const s of ['w', 'b']) {
      const actor = (gallery[type + s] ??= soldier(type, s, null, true))
      actor.mesh.position.x = s == 'w' ? -0.49 : 0.49
      if (type == 'p') {
        actor.mesh.scale.setScalar(0.985)
      }
      group.add(actor.mesh)
      actors.push(actor)
    }
    if (handle) cancelAnimationFrame(handle)
    update(performance.now())
  }
  return view
}
export function display(container, type) {
  studio ??= setup()
  studio(container, type)
}
