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
export function motor(speed) {
  if (!ctx) return
  const now = ctx.currentTime,
    pace = Math.abs(speed || 0)
  engine.frequency.setTargetAtTime(41 + pace * 2.3, now, 0.08)
  engineGain.gain.setTargetAtTime(speed === null ? 0 : 0.085, now, 0.04)
  whine.frequency.setTargetAtTime(150 + pace * 27, now, 0.1)
  whineGain.gain.setTargetAtTime(speed === null ? 0 : Math.min(0.017, pace * 0.0014), now, 0.06)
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
  else if (kind === 'metal') {
    play(2300, 0.075 * level, 0.09, 0, false, pan, 0.86)
    play(3470, 0.04 * level, 0.13, 0, false, pan, 0.93)
    play(1800, 0.14 * level, 0.05, 0, true, pan)
  } else if (kind === 'seat') for (const t of [0, 0.09]) play(520, 0.12, 0.09, t, true)
  else if (kind === 'alarm') for (const t of [0, 0.13]) play(1180, 0.075, 0.085, t, false, 0, 1)
  else if (kind === 'boom') {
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
  } else if (kind === 'flash') {
    play(5300, level, 0.52, 0, true)
    play(3480, 0.045 * level, 1.85)
  } else if (kind === 'capture') play(590, 0.13, 0.4, 0, false, 0, 1.5)
  else play(1350, 0.072, 0.065)
}
