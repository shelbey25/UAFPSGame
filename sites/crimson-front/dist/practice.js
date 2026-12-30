// Run the same fixed-step match as the LAN server in a dedicated browser worker.
import { Game } from './game.js'
let match, kit, paused, timer

function start() {
  clearInterval(timer)
  match = new Game()
  match.load(0,kit)
  paused = false
  self.postMessage({type:'start',team:0,solo:true,code:''})
  timer = setInterval(() => {
    if (paused) return
    match.tick([true,false])
    if (match.ticks % 2 === 0 || match.winner !== null) {
      self.postMessage(match.state(0))
      match.fx = []
      if (match.winner !== null) clearInterval(timer)
    }
  }, 1000 / 30)
}

self.onmessage = ({data}) => {
  if (data.type === 'solo') {
    kit = data.kit
    start()
  } else if (data.type === 'leave') {
    clearInterval(timer)
    match = null
  } else if (match) {
    if (data.type === 'rematch' && match.winner !== null) start()
    else if (data.type === 'pause') paused = data.value
    else if (!paused && match.winner === null) {
      if (data.type === 'input') match.input(0, data)
      else match.command(0, data)
    }
  }
}
