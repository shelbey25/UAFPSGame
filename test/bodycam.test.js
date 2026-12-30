import assert from 'node:assert/strict'
import test from 'node:test'
import { BodyCam } from '../public/bodycam.js'

function record(fps, input, seconds = 2) {
  const cam = new BodyCam()
  let steps = 0,
    peak = 0
  for (let i = 0; i < fps * seconds; i++) {
    const view = cam.update(1 / fps, { speed: 1.68, yaw: 0, pitch: 0, ...input })
    if (view.step) steps++
    peak = Math.max(peak, Math.abs(view.roll), Math.abs(view.dy))
  }
  return { steps, peak }
}
test('walking cadence is frame rate independent and stops at rest or in air', () => {
  assert.equal(record(30, {}).steps, 3)
  assert.equal(record(144, {}).steps, 3)
  assert.equal(record(60, { speed: 0 }).steps, 0)
  assert.equal(record(60, { ground: false }).steps, 0)
  assert.ok(record(60, { speed: 5.34, sprint: true }).steps > record(60, {}).steps)
})
test('the scope stabilizes the view and reduced motion preserves step timing', () => {
  const walking = record(60, {})
  assert.ok(walking.peak > 0.025)
  assert.ok(record(60, { aim: 1 }).peak < walking.peak * 0.05)
  const still = record(60, { enabled: false })
  assert.equal(still.peak, 0)
  assert.equal(still.steps, walking.steps)
})
test('camera resets remove sprint, turn and landing inertia', () => {
  const cam = new BodyCam()
  const input = { speed: 5, yaw: Math.PI - 0.001, pitch: 0.1, sprint: true }
  cam.update(0.03, { ...input, ground: false })
  const landing = cam.update(0.03, { ...input, yaw: -Math.PI + 0.001 })
  assert.ok(landing.dy < 0)
  assert.ok(Math.abs(landing.bank) < 0.01)
  cam.reset()
  assert.deepEqual(cam.update(0.016, input), new BodyCam().update(0.016, input))
})
