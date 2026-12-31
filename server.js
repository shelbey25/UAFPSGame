import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { networkInterfaces } from 'node:os'
import { randomInt } from 'node:crypto'
import { WebSocketServer } from 'ws'
import { Game } from './game.js'
import { Campaign } from './campaign.js'

const port = Number(process.env.PORT || 3000)
const ip = Object.values(networkInterfaces())
  .flat()
  .find((i) => !i.internal && i.family === 'IPv4')?.address
const files = {
  '/HDRLoader.js': 'three/examples/jsm/loaders/HDRLoader.js',
  '/three.module.js': 'three/build/three.module.js',
  '/three.core.js': 'three/build/three.core.js',
  '/meshopt_decoder.js': 'three/examples/jsm/libs/meshopt_decoder.module.js',
  '/anton.woff2': '@fontsource/anton/files/anton-latin-400-normal.woff2',
  '/barlow.woff2': '@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2',
  '/inter.woff2': '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
}
const types = {
  js: 'text/javascript',
  json: 'application/json',
  html: 'text/html',
  css: 'text/css',
  png: 'image/png',
  jpg: 'image/jpeg',
  hdr: 'application/octet-stream',
  svg: 'image/svg+xml',
  woff2: 'font/woff2',
}
const server = http.createServer(async (req, res) => {
  try {
    let path = new URL(req.url, 'http://localhost').pathname
    if (path === '/') path = '/index.html'
    if (!/^\/[a-zA-Z0-9_./-]+$/.test(path) || path.includes('..')) throw Error()
    const content = await readFile(
      new URL(
        Object.hasOwn(files, path) ? './node_modules/' + files[path] : './public' + path,
        import.meta.url,
      ),
    )
    res.writeHead(200, {
      'Content-Type': types[path.split('.').pop()] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    })
    res.end(content)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
const wss = new WebSocketServer({ server, maxPayload: 2048 })
const rooms = new Map()
const send = (ws, data) => {
  if (ws?.readyState === 1) ws.send(JSON.stringify(data))
}
function broadcast(r, m) {
  for (const w of r.players) send(w, m)
}
function newGame(r) {
  if (r.campaign) {
    const side = r.players.findIndex(Boolean)
    r.game = new Campaign(side, r.players[side].kit)
  } else {
    r.game = new Game()
    r.players.forEach((s, t) => r.game.load(t, s?.kit))
  }
  r.paused = false
  r.ended = false
  r.votes = new Set()
  r.players.forEach((s, t) => send(s, { type: 'start', team: t, solo: r.solo, code: r.code }))
}
function leave(s) {
  const r = s.room
  if (!r) return
  r.players[s.team] = null
  s.room = null
  if (!r.players.some(Boolean)) rooms.delete(r.code)
  else if (r.game) {
    const p = r.game.units[s.team]
    if (p.car >= 0) r.game.exit(p)
    r.game.command(s.team, { type: 'order', group: r.game.orders[s.team].length, mode: 'auto' })
    p.input.fire = p.input.use = p.trigger = false
    broadcast(r, { type: 'left' })
    r.votes.delete(s.team)
    if (r.ended && r.votes.size) newGame(r)
  }
}
wss.on('connection', (ws, req) => {
  if (req.headers.origin) {
    try {
      if (new URL(req.headers.origin).host !== req.headers.host) return ws.close()
    } catch {
      return ws.close()
    }
  }
  ws.alive = true
  ws.on('pong', () => (ws.alive = true))
  ws.on('error', () => leave(ws))
  ws.on('close', () => leave(ws))
  ws.on('message', (data) => {
    let m
    try {
      m = JSON.parse(data)
    } catch {
      return
    }
    if (!m || typeof m !== 'object') return
    if (m.type === 'leave') return leave(ws)
    if (!ws.room) {
      if (!['create', 'join', 'solo', 'campaign'].includes(m.type)) return
      ws.kit = m.kit
      if (m.type === 'join') {
        const r = rooms.get(m.code)
        if (!r || r.solo || r.ended)
          return send(ws, { type: 'error', message: 'Room unavailable. Check your code.' })
        const t = r.players.indexOf(null)
        if (t === -1) return send(ws, { type: 'error', message: 'This room is full.' })
        ws.team = t
        ws.room = r
        r.players[t] = ws
        if (!r.game) newGame(r)
        else {
          r.game.load(t, ws.kit)
          send(ws, { type: 'start', team: t, solo: false, code: r.code })
          send(r.players[1 - t], { type: 'joined' })
        }
      } else {
        let code
        do {
          code = Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)]).join('')
        } while (rooms.has(code))
        // Hosts play for the side of their character. Whoever joins gets the other one.
        const t = Number(m.kit?.side === 1)
        ws.team = t
        const campaign = m.type === 'campaign'
        const r = { code, campaign, solo: campaign || m.type === 'solo', players: t ? [null, ws] : [ws, null] }
        rooms.set(code, r)
        ws.room = r
        if (r.solo) newGame(r)
        else send(ws, { type: 'lobby', code, lan: ip ? 'http://' + ip + ':' + port : '' })
      }
      return
    }
    const r = ws.room,
      t = ws.team,
      g = r.game
    if (!g) {
      if (m.type === 'practice') {
        r.solo = true
        newGame(r)
      }
      return
    }
    if (m.type === 'rematch' && r.ended) {
      r.votes.add(t)
      if (r.players.every((s, i) => !s || r.votes.has(i))) newGame(r)
      else broadcast(r, { type: 'voted', team: t })
    } else if (m.type === 'pause' && r.solo) r.paused = !!m.value
    else if (!r.paused && !r.ended) {
      if (m.type === 'input') g.input(t, m)
      else g.command(t, m)
    }
  })
})
setInterval(() => {
  for (const r of rooms.values()) {
    if (!r.game || r.paused || r.ended) continue
    const g = r.game
    g.tick(r.players.map(Boolean))
    if (g.ticks % 2 === 0 || g.winner !== null) {
      r.players.forEach((s, t) => {
        if (s?.readyState === 1 && (s.bufferedAmount < 65536 || g.winner !== null))
          s.send(
            JSON.stringify(g.state(t), (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)),
          )
      })
      g.fx = []
      if (g.winner !== null) r.ended = true
    }
  }
}, 1000 / 30)
setInterval(() => {
  for (const s of wss.clients) {
    if (!s.alive) s.terminate()
    else {
      s.alive = false
      s.ping()
    }
  }
}, 15000)
server.listen(port, '0.0.0.0', () =>
  console.log('Crimson Front • http://localhost:' + port + (ip ? '  •  http://' + ip + ':' + port : '')),
)
