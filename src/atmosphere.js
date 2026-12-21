import { rivals } from './opponents.js'

// One quiet four-note phrase per stop. All sound comes from Web Audio.
export function ambience() {
  let timer, bus, bed
  function stop() {
    clearInterval(timer)
    if (bus) {
      const now = bus.context.currentTime
      bus.gain.setTargetAtTime(0, now, 0.08)
      bed.stop(now + 0.45)
      const old = bus
      setTimeout(() => old.disconnect(), 600)
      bus = null
    }
  }
  function start(ctx, index) {
    stop()
    if (!ctx) return
    const { rank, weather } = rivals[index]
    const base = 55 * 2 ** ([0, 5, -2, 7][index % 4] / 12)
    bus = ctx.createGain()
    bus.gain.value = 0.032
    bus.connect(ctx.destination)
    const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() - 0.5
    bed = ctx.createBufferSource()
    bed.buffer = noise
    bed.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = { rain: 1550, ash: 260, mist: 410, snow: 680 }[weather]
    bed.connect(filter).connect(bus)
    bed.start()
    let step = 0
    const sequence = [
      [0, 7, 12, 15],
      [0, 10, 7, 14],
      [0, 3, 7, 10],
      [0, 12, 5, 7],
    ][Math.floor(index / 4)]
    function beat() {
      if (ctx.state !== 'running' || document.hidden) return
      const t = ctx.currentTime,
        part = step++ % 4
      for (const oct of part ? [4] : [1, 2]) {
        const osc = ctx.createOscillator(),
          gain = ctx.createGain()
        osc.type = part ? 'sine' : 'triangle'
        osc.frequency.value = base * oct * 2 ** (sequence[part] / 12)
        gain.gain.setValueAtTime(0.0001, t)
        gain.gain.exponentialRampToValueAtTime(part ? 0.12 : 0.31, t + 0.42)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + (part ? 3 : 6))
        osc.connect(gain).connect(bus)
        osc.start(t)
        osc.stop(t + 6.05)
      }
    }
    beat()
    timer = setInterval(beat, 2470 - rank * 43)
  }
  return { start, stop }
}
export function weather(canvas) {
  const ctx = canvas.getContext('2d')
  const points = Array.from({ length: 145 }, () => [Math.random(), Math.random(), Math.random()])
  let frame = 0,
    last = 0
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  return function set(i) {
    cancelAnimationFrame(frame)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (i == null || reduced.matches) return
    const { weather: effect } = rivals[i]
    function draw(now) {
      if (reduced.matches) {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        return
      }
      frame = requestAnimationFrame(draw)
      if (now - last < 42 || document.hidden) return
      last = now
      const w = innerWidth,
        h = innerHeight
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      ctx.clearRect(0, 0, w, h)
      const t = now * 0.001
      if (effect === 'mist') {
        for (let j = 0; j < 4; j++) {
          const x = w * (0.5 + 0.54 * Math.sin(t * 0.084 + 2 * j)),
            y = h * (0.22 + 0.042 * j)
          const halo = ctx.createRadialGradient(x, y, 0, x, y, w * 0.36)
          halo.addColorStop(0, '#adbfff29')
          halo.addColorStop(1, '#93b7ff00')
          ctx.fillStyle = halo
          ctx.fillRect(0, 0, w, h * 0.48)
        }
        return
      }
      const rain = effect === 'rain',
        ash = effect === 'ash'
      ctx.fillStyle = ctx.strokeStyle = rain ? '#bce3ff' : ash ? '#ffac72' : '#e7f9ff'
      for (const [a, b, z] of points) {
        const f = (b + t * (rain ? 0.89 : ash ? -0.06 : 0.087) * (0.56 + z) + 1000) % 1
        const x = a * w + (rain ? -f * 70 : Math.sin(t * 0.47 + 19 * b) * 32),
          y = f * h
        if (f > 0.46 && x > w * 0.13 && x < w * 0.87) continue
        ctx.globalAlpha =
          (rain ? 0.28 : 0.65) *
          z *
          Math.min(1, f * 9, (1 - f) * 9) *
          (f < 0.25 ? 1 : Math.max(0, 1 - (f - 0.25) * 5))
        if (!ctx.globalAlpha) continue
        ctx.beginPath()
        if (rain) {
          ctx.moveTo(x, y)
          ctx.lineTo(x - 1.6, y + z * 13)
          ctx.stroke()
        } else {
          ctx.arc(x, y, 0.4 + z * 1.25, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }
    frame = requestAnimationFrame(draw)
  }
}
