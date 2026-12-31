// Short procedural game effects. Audio starts on a user gesture.
let ctx, master, noise, engine, engineGain, whine, whineGain
export function volume(value) {
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    // Catch the peaks when an explosion lands on top of gunfire.
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -7
    limit.ratio.value = 9
    limit.release.value = 0.2
    master.connect(limit).connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const a = noise.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
    // Golf cart drivetrain: a muffled putter under a thin electric whine.
    const muffler = ctx.createBiquadFilter()
    muffler.type = 'lowpass'
    muffler.frequency.value = 330
    ;[engine, whine] = ['sawtooth', 'triangle'].map((type) => Object.assign(ctx.createOscillator(), { type }))
    ;[engineGain, whineGain] = [0, 0].map((value) => new GainNode(ctx, { gain: value }))
    engine.connect(muffler).connect(engineGain).connect(master)
    whine.connect(whineGain).connect(master)
    engine.start()
    whine.start()
  }
  if (ctx.state === 'suspended') ctx.resume()
  master.gain.value = value
}
export function motor(speed, bike = false) {
  if (!ctx) return
  const now = ctx.currentTime,
    pace = Math.abs(speed || 0),
    // A Veo has no putter, just the hum of its tires and a hub motor that sings higher as it speeds up.
    [low, climb, putter, note, rise, song] = bike
      ? [66, 3.4, Math.min(0.03, pace * 0.004), 240, 36, 0.024]
      : [41, 2.3, 0.085, 150, 27, 0.017]
  engine.frequency.setTargetAtTime(low + pace * climb, now, 0.08)
  engineGain.gain.setTargetAtTime(speed === null ? 0 : putter, now, 0.04)
  whine.frequency.setTargetAtTime(note + pace * rise, now, 0.1)
  whineGain.gain.setTargetAtTime(speed === null ? 0 : Math.min(song, pace * song * 0.082), now, 0.06)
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
  } else if (kind === 'radio') {
    play(2300, 0.13, 0.24, 0, true)
    play(1180, 0.078, 0.13, 0.04, false, 0, 1)
    play(1740, 0.05, 0.12, 0.15, false, 0, 1)
  } else if (kind === 'hit') play(1090, 0.16, 0.083, 0, false, 0, 1.3)
  else if (kind === 'damage') play(340, 0.56, 0.43, 0, true)
  else if (kind === 'reload') for (let t of [0, 0.12, 0.77, 0.82, 1.15]) play(2900, 0.25, 0.115, t, true)
  else if (kind === 'step') play(420, 0.19, 0.2, 0, true)
  else if (kind === 'metal') {
    play(2300, 0.075 * level, 0.09, 0, false, pan, 0.86)
    play(3470, 0.04 * level, 0.13, 0, false, pan, 0.93)
    play(1800, 0.14 * level, 0.05, 0, true, pan)
  } else if (kind === 'seat') for (const t of [0, 0.09]) play(520, 0.12, 0.09, t, true)
  else if (kind === 'unlock') {
    // The lock clunks open and the bike chirps hello.
    play(900, 0.3, 0.06, 0, true)
    play(210, 0.2, 0.09, 0, false, 0, 0.5)
    for (const [t, hz] of [
      [0.09, 1046],
      [0.19, 1568],
    ])
      play(hz, 0.06, 0.16, t, false, 0, 1)
  } else if (kind === 'alarm') for (const t of [0, 0.13]) play(1180, 0.075, 0.085, t, false, 0, 1)
  else if (kind === 'burst') {
    play(1700, 0.55 * level, 0.19, 0, true, pan)
    play(104, 0.6 * level, 0.23, 0, false, pan, 0.3)
  } else if (kind === 'shove') {
    play(620, 0.5 * level, 0.17, 0, true, pan)
    play(172, 0.42 * level, 0.15, 0, false, pan, 0.38)
  } else if (kind === 'boom') {
    // Crack, body and rolling rumble, then the chassis slamming back down among falling scrap.
    play(5600, 0.9 * level, 0.2, 0, true, pan)
    play(1150, 1.25 * level, 1.3, 0.01, true, pan)
    play(300, 1.3 * level, 2.9, 0.05, true, pan)
    play(165, 1.1 * level, 1.05, 0, false, pan, 0.15)
    play(62, 0.8 * level, 1.7, 0.03, false, pan, 0.42)
    for (let i = 0; i < 9; i++)
      play(1300 + Math.random() * 2600, 0.035 * level, 0.16, 0.7 + Math.random() * 1.5, false, pan, 0.9)
    play(820, 0.75 * level, 0.34, 1.34, true, pan)
    play(118, 0.7 * level, 0.36, 1.34, false, pan, 0.34)
    for (const hz of [412, 633, 1015]) play(hz, 0.075 * level, 0.52, 1.345, false, pan, 0.95)
    play(640, 0.3 * level, 0.2, 1.72, true, pan)
  } else if (kind === 'glass') {
    // The pane gives way with a crack, then the pieces ring out on the floor.
    play(7600, 0.62 * level, 0.12, 0, true, pan)
    play(2700, 0.4 * level, 0.34, 0.012, true, pan)
    for (let i = 0; i < 13; i++) {
      const wait = 0.02 + Math.random() ** 1.5 * 0.85
      play(2300 + Math.random() * 4300, 0.052 * level, 0.07 + Math.random() * 0.2, wait, false, pan, 0.97)
    }
  } else if (kind === 'lamp') {
    // A hollow pop, a few splinters and the wires spitting
    play(5200, 0.55 * level, 0.07, 0, true, pan)
    play(390, 0.3 * level, 0.1, 0, false, pan, 0.42)
    for (let i = 0; i < 5; i++)
      play(3100 + Math.random() * 3600, 0.035 * level, 0.12, 0.05 + Math.random() * 0.5, false, pan, 0.97)
    for (const t of [0.07, 0.13, 0.17, 0.31]) play(6800, 0.13 * level, 0.03, t, true, pan)
  } else if (kind === 'flash') {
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
