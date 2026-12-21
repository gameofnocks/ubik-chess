import * as T from 'three'

// One set of retracting panels serves the whole board. The ground surface
// occludes the falling figure so the portrait stays rigid as it vanishes.
export function makeGate(board, tiles) {
  const group = new T.Group()
  board.add(group)
  group.visible = false
  const plane = (w, h, material, y) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h).rotateX(-Math.PI / 2), material)
    group.add(m)
    m.position.y = y
    return m
  }
  const shaft = plane(
    0.999,
    0.999,
    new T.ShaderMaterial({
      uniforms: { phase: { value: 0 }, ink: { value: new T.Color() } },
      vertexShader:
        'varying vec2 v; void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;uniform float phase;uniform vec3 ink;
    void main(){
      vec2 p=abs(v); float r=max(p.x,p.y);
      float tunnel=fract(-log(max(.002,r))*2.3-phase*3.2);
      float bands=1.-smoothstep(.0,.11,abs(tunnel-.45));
      float corners=exp(-abs(p.x-p.y)*32.);
      vec3 fire=ink*(.16+1.6*bands+.7*corners)*r*r;
      gl_FragColor=vec4(vec3(.006,.002,.023)+fire+smoothstep(.93,.99,r)*ink*3.,1.);
      #include <colorspace_fragment>
    }`,
    }),
    0.049,
  )
  const neon = new T.MeshBasicMaterial()
  const panels = [-1, 1].map((s) => ({
    s,
    door: plane(0.5, 1, null, 0.056),
    edge: plane(0.018, 1, neon, 0.059),
  }))
  const light = new T.PointLight(0xff9944, 0, 1.75)
  light.position.y = 0.36
  group.add(light)
  let tile = null
  function stop() {
    if (tile) tile.visible = true
    tile = null
    group.visible = false
  }
  function play(pos, side, t) {
    if (t <= 0 || t >= 1) {
      stop()
      return
    }
    if (!tile) {
      tile = tiles[(pos.z + 3.5) * 8 + pos.x + 3.5]
      tile.visible = false
      group.visible = true
      group.position.set(pos.x, 0, pos.z)
      const col = side === 'w' ? 0xff650b : 0x893aff
      shaft.material.uniforms.ink.value.setHex(col)
      neon.color.setHex(side === 'w' ? 0xffe6aa : 0x72ffff)
      light.color.setHex(col)
    }
    const f = T.MathUtils.smoothstep(t, 0, 0.32) * (1 - T.MathUtils.smoothstep(t, 0.75, 1))
    shaft.material.uniforms.phase.value = t
    light.intensity = 0.93 * f
    for (const { s, door, edge } of panels) {
      door.material = tile.material
      door.scale.x = 1 - 0.968 * f
      door.position.x = s * (0.5 - door.scale.x * 0.25)
      edge.position.x = s * 0.484 * f
    }
  }
  return { stop, play }
}
