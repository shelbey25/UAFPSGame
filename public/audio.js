// Short procedural game effects. Audio starts on a user gesture.
let ctx, master, noise, engine, engineGain
export function volume(value) {
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const a = noise.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
    engine = ctx.createOscillator()
    engine.type = 'sawtooth'
    engineGain = ctx.createGain()
    engineGain.gain.value = 0
    engine.connect(engineGain).connect(master)
    engine.start()
  }
  if (ctx.state === 'suspended') ctx.resume()
  master.gain.value = value
}
export function motor(speed) {
  if (!ctx) return
  engine.frequency.setTargetAtTime(36 + Math.abs(speed || 0) * 3, ctx.currentTime, 0.08)
  engineGain.gain.setTargetAtTime(speed === null ? 0 : 0.042, ctx.currentTime, 0.04)
}
function play(hz, level, duration, delay = 0, noisy = false, pan = 0, tail = 0.7) {
  if (!ctx) return
  const now = ctx.currentTime + delay
  const node = noisy ? ctx.createBufferSource() : ctx.createOscillator(),
    amp = ctx.createGain(),
    stereo = ctx.createStereoPanner()
  if (noisy) {
    node.buffer = noise
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = hz
    node.connect(f).connect(amp)
  } else {
    node.frequency.setValueAtTime(hz, now)
    node.frequency.exponentialRampToValueAtTime(hz * tail, now + duration)
    node.connect(amp)
  }
  stereo.pan.value = pan
  amp.gain.setValueAtTime(Math.max(0.0001, level), now)
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  amp.connect(stereo).connect(master)
  node.start(now)
  node.stop(now + duration)
}
export function sound(kind, level = 1, pan = 0) {
  if (kind === 'shot' || kind === 'sniper') {
    const k = kind === 'sniper' ? 1.55 : 1
    play(2200, 0.9 * level, 0.28 * k, 0, true, pan)
    play(152, 0.6 * level, 0.24 * k, 0, false, pan, 0.23)
    play(490, 0.51 * level, 0.78 * k, 0.04, true, pan)
    play(5100, 0.14 * level, 0.095, 0.09, true, pan)
    play(3145, 0.018 * level, 0.11, 0.41, false, pan)
  } else if (kind === 'hit') play(1090, 0.16, 0.083, 0, false, 0, 1.3)
  else if (kind === 'damage') play(340, 0.56, 0.43, 0, true)
  else if (kind === 'reload') for (let t of [0, 0.12, 0.77, 0.82, 1.15]) play(2900, 0.25, 0.115, t, true)
  else if (kind === 'step') play(420, 0.19, 0.2, 0, true)
  else if (kind === 'flash') {
    play(5300, level, 0.52, 0, true)
    play(3480, 0.045 * level, 1.85)
  } else if (kind === 'capture') play(590, 0.13, 0.4, 0, false, 0, 1.5)
  else play(1350, 0.072, 0.065)
}

// Single bell strikes, with a slow beating pair of rims and a longer hum.
// The tower has a fixed position in the world, including in the walking tour.
export function chimeClock() {
  let remaining = 7
  return (dt, eye, yaw, tower = { x: 0, z: 0 }) => {
    remaining -= dt
    if (remaining > 0 || !ctx) return
    remaining = 66
    const x = tower.x - eye.x,
      z = tower.z - eye.z
    const d = Math.hypot(x, z, 24),
      pan = (x * Math.cos(yaw) + z * Math.sin(yaw)) / d
    const mix = 0.125 / (1 + Math.pow(d / 104, 1.4))
    const t = ctx.currentTime
    for (const [partial, vol, decay] of [
      [0.5, 0.38, 9],
      [1, 0.65, 7],
      [1.004, 0.31, 6.9],
      [1.191, 0.34, 5.8],
      [1.51, 0.19, 4],
      [2, 1, 4.2],
      [2.514, 0.28, 2.3],
      [3.008, 0.28, 1.6],
      [4.18, 0.12, 0.8],
      [5.43, 0.084, 0.45],
    ]) {
      const osc = ctx.createOscillator(),
        amp = ctx.createGain(),
        panner = ctx.createStereoPanner()
      osc.frequency.value = partial * 294
      panner.pan.value = pan
      amp.gain.setValueAtTime(0, t)
      amp.gain.linearRampToValueAtTime(mix * vol, t + 0.009)
      amp.gain.exponentialRampToValueAtTime(0.00001, t + decay)
      osc.connect(amp).connect(panner).connect(master)
      osc.start(t)
      osc.stop(t + decay + 0.02)
    }
    play(3900, 0.28 * mix, 0.16, 0, true, pan)
  }
}
export function outdoorSound() {
  let nextBird = 3
  if (!ctx) return () => {}
  const breeze = ctx.createBufferSource(),
    gain = ctx.createGain(),
    filter = ctx.createBiquadFilter()
  breeze.buffer = noise
  breeze.loop = true
  filter.type = 'lowpass'
  filter.frequency.value = 640
  gain.gain.value = 0.065
  breeze.connect(filter).connect(gain).connect(master)
  breeze.start()
  return (dt, inside, walking, paved, speed, side) => {
    const now = ctx.currentTime
    filter.frequency.setTargetAtTime(
      inside ? 180 : 690 + 260 * Math.sin(now * 0.62) + 115 * Math.sin(now * 1.46),
      now,
      0.24,
    )
    gain.gain.setTargetAtTime(inside ? 0.024 : 0.05 + 0.006 * speed, now, 0.26)
    if (walking) {
      play(paved ? 420 : 690, 0.12, 0.155, 0, true, side * 0.11)
      play(125, 0.052, 0.083, 0.009, false, side * 0.12, 0.38)
      play(paved ? 2000 : 3500, paved ? 0.032 : 0.072, 0.13, 0.058, true, side * 0.145)
    }
    nextBird -= dt
    if (nextBird < 0 && !inside) {
      nextBird = 3 + Math.random() * 11
      const pan = Math.random() * 1.8 - 0.9
      for (let j = 0; j < 3; j++)
        play(2360 + Math.random() * 650, 0.011, 0.126, j * 0.167, false, pan, j === 1 ? 0.83 : 1.36)
    }
  }
}
