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
