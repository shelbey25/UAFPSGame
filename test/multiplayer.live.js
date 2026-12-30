// Run against the local game server with npm run test:live.
import assert from 'node:assert/strict'
import { WebSocket } from 'ws'
const url = 'ws://127.0.0.1:' + (process.env.PORT || 3000)
const sockets = []
function receive(s, type, predicate = () => true) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      s.off('message', handle)
      reject(new Error('Timed out waiting for ' + type))
    }, 5500)
    function handle(data) {
      const m = JSON.parse(data)
      if (m.type === type && predicate(m)) {
        clearTimeout(timer)
        s.off('message', handle)
        resolve(m)
      }
    }
    s.on('message', handle)
  })
}
function client() {
  return new Promise((resolve, reject) => {
    const s = new WebSocket(url)
    sockets.push(s)
    s.once('error', reject)
    s.once('open', () => resolve(s))
  })
}
function send(s, type, values = {}) {
  s.send(JSON.stringify({ type, ...values }))
}
try {
  const [a, b, c] = await Promise.all([client(), client(), client()])
  send(a, 'create', { kit: { weapon: 1, mod: 1, gear: [3, 4, 12], squad: [{ weapon: 2, mod: 1 }] } })
  const { code } = await receive(a, 'lobby')
  assert.match(code, /^[A-Z0-9]{5}$/)
  const start = Promise.all([receive(a, 'start'), receive(b, 'start')])
  send(b, 'join', { code, kit: { weapon: 2, mod: 2 } })
  const pair = await start
  assert.deepEqual(
    pair.map((p) => p.team),
    [0, 1],
  )
  send(c, 'join', { code })
  assert.match((await receive(c, 'error')).message, /full/)
  send(a, 'order', { group: 1, x: 9, z: -55 })
  const [a1, b1] = await Promise.all([
    receive(a, 'state', (s) => s.orders[1].mode === 'move'),
    receive(b, 'state'),
  ])
  assert.equal(a1.units.length, 10)
  assert.equal(a1.units[2].weapon, 2)
  assert.deepEqual(a1.me.gear, [3, 4, 12])
  assert.equal(a1.orders.length, 4)
  assert.equal(a1.me.mod, 1)
  assert.equal(b1.me.mod, 2)
  assert.equal(a1.units[1].weapon, 2)
  assert.equal(b1.units[0].weapon, 1)
  assert.equal(b1.orders[1].mode, 'auto')
  send(a, 'input', { yaw: 1.57, pitch: 0, f: 1, s: 0 })
  await receive(b, 'state', (s) => s.units[0].x > a1.units[0].x + 1)
  send(a, 'leave')
  await receive(b, 'left')
  send(c, 'join', { code, kit: { weapon: 0, squad: [{ weapon: 0 }] } })
  assert.equal((await receive(c, 'start')).team, 0)
  const back = await receive(c, 'state')
  assert(back.time > 0)
  assert.equal(back.units[0].weapon, 1)
  assert.equal(back.units[2].weapon, 2)
  assert.deepEqual(back.me.gear, [3, 4, 12])
  send(a, 'solo')
  const solo = await receive(a, 'start')
  assert(solo.solo)
  send(a, 'pause', { value: true })
  send(c, 'leave')
  send(c, 'join', { code: solo.code })
  assert.match((await receive(c, 'error')).message, /unavailable/)
  send(a, 'pause', { value: false })
  await receive(a, 'state')
  console.log(
    'Passed room capacity, loadouts, private squad orders, synchronized movement, reconnect, and practice isolation.',
  )
} finally {
  for (const s of sockets) s.close()
}
