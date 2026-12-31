// Focus follows the visual arrangement, including responsive loadout grids.
// Preserve the current slot when live stats replace a menu's DOM.
export class PadMenu {
  clear() {
    this.current?.classList.remove('padFocus')
    this.root = this.current = null
  }
  move(root, frame, preferred = 'button.primary', accept = frame.press.a) {
    const changed =
      this.root !== root ||
      !this.current?.isConnected ||
      this.current.disabled ||
      !this.current.getClientRects().length
    if (!changed && !frame.step && !accept) return
    const list = [
      ...root.querySelectorAll(
        'button:not([disabled],.close),a.explore,a.home,footer a[href="/"],input:not([type=text]),select',
      ),
    ].filter((b) => b.getClientRects().length)
    if (!list.length) return this.clear()
    const chosen = list.find((b) => b.matches(preferred))
    let target = changed ? (this.root === root && list[this.index]) || chosen || list[0] : this.current
    const dir = frame.step
    const horizontal = dir === 'left' || dir === 'right'
    if (dir && horizontal && target.matches('input[type=range],select')) {
      const inc = dir === 'left' ? -1 : 1
      if (target.tagName === 'SELECT')
        target.selectedIndex = Math.min(target.options.length - 1, Math.max(0, target.selectedIndex + inc))
      else target.stepUp(inc)
      target.dispatchEvent(new Event('input', { bubbles: true }))
      target.dispatchEvent(new Event('change', { bubbles: true }))
    } else if (dir) {
      const rect = target.getBoundingClientRect()
      let best = Infinity
      for (const b of list) {
        const q = b.getBoundingClientRect()
        const dx = (q.left + q.right - rect.left - rect.right) / 2,
          dy = (q.top + q.bottom - rect.top - rect.bottom) / 2
        const along = { left: -dx, right: dx, up: -dy, down: dy }[dir]
        if (along < 4) continue
        const offset = horizontal ? Math.abs(dy) : Math.abs(dx)
        const overlap = (horizontal ? rect.height + q.height : rect.width + q.width) / 2
        const score = along + offset * 0.7 + Math.max(0, offset - overlap) * 3
        if (score < best) {
          target = b
          best = score
        }
      }
    }
    if (this.current !== target) {
      this.clear()
      this.root = root
      this.index = list.indexOf(target)
      this.current = target
      target.classList.add('padFocus')
      target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
    if (accept) target.click()
  }
}

export const padRows = (mission) => [
  ['Left stick', 'Move · Click to sprint'],
  ['Right stick', 'Look · Click to deploy trap'],
  ['LT / RT', 'Aim / fire'],
  ['A / B', 'Jump / hold to crouch'],
  ['X / Y', 'Reload / cycle weapons'],
  ['Hold X', mission ? 'Get ammo · Enter or exit car' : 'Capture · Get ammo · Enter or exit car'],
  ['LB / RB', 'Hold to line up · Release to throw'],
  ['LT', 'Cancel a throw'],
  mission ? ['D-pad ←', 'Refit at the archive'] : ['D-pad ← / ↓', 'Refit at a terminal / regroup squad'],
  ['D-pad → / ↑', 'Swap campaign kit / start wave'],
  ['View', 'Tap for map · Hold for scores'],
  ['Menu', 'Pause or resume'],
  ['RT / LT', 'Drive a Joyride / reverse · A brakes'],
  ['Left stick', 'Ride a Veo · LT / RT aim / fire · A brakes'],
  ['D-pad →', 'Switch vehicle seat'],
  ['D-pad · A / B', 'Navigate · Select / back'],
  ['LB / RB', 'Change tabs on the home screen'],
  mission ? ['A', 'Return at the archive'] : ['Right stick', 'Map cursor · A orders · Y queues'],
]
export const statusLabel = {
  waiting: 'Waiting for controller input',
  ready: 'Controller connected',
  blocked: 'Open in a browser on localhost or HTTPS',
  layout: 'Standard gamepad layout required',
}
export const padIcon =
  '<svg viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="2.3" aria-hidden="true"><path d="M10 5h12q5 0 6 6l2 8q-1 5-6 1l-4-4h-8l-4 4q-5 4-6-1l2-8q1-6 6-6Z"/><path d="M7 11h6M10 8v6m10-2h2m1-3h2"/></svg>'
export function tester() {
  const face = (key, x, y, col) =>
    `<g data-key="${key}" style="--accent:${col}"><circle cx="${x}" cy="${y}" r="12"/><text x="${x}" y="${y + 4}">${key.toUpperCase()}</text></g>`
  const caps = ['lt', 'rt', 'lb', 'rb', 'view', 'menu'].map((key, i) => {
    const x = (i % 2 ? 1 : -1) * (i >= 4 ? 27 : 103) + 185,
      y = i < 2 ? 18 : i < 4 ? 46 : 95
    return `<g data-key="${key}"><rect x="${x - 23}" y="${y - 11}" width="46" height="22" rx="6"/><text x="${x}" y="${y + 4}">${key.toUpperCase()}</text></g>`
  })
  return `<div class="padTester"><div class="padConnection" role="status"></div>
  <svg viewBox="0 0 370 235" role="img" aria-label="Controller input test">
    <path fill="#303a48" stroke="#637083" stroke-width="2" d="M75 32H295Q338 32 348 109L359 188Q360 236 321 222L275 178Q251 167 223 174H147Q119 167 95 178L49 222Q10 236 11 188L22 109Q32 32 75 32Z"/>
    ${caps}
    <circle cx="82" cy="99" r="31" class="padWell"/><circle cx="226" cy="147" r="28" class="padWell"/>
    ${face('ls', 82, 99, '#e0ebff')}${face('rs', 226, 147, '#e0ebff')}
    ${['up', 'right', 'down', 'left'].map((k, i) => `<rect data-key="${k}" x="131" y="118" width="16" height="21" rx="3" transform="rotate(${90 * i} 139 147)"/>`).join('')}
    ${face('y', 289, 71, '#ffd96a')}${face('x', 263, 97, '#69baff')}${face('b', 315, 97, '#ff687b')}${face('a', 289, 123, '#80ed92')}
    </svg>
    <p>Move the sticks or press buttons to test. B goes back.</p>
    <h3>Pair with a Mac</h3>
    <p>Turn on your Xbox controller. Hold its Pair button until the Xbox light flashes. In System Settings → Bluetooth, connect the controller. Return here and press a button.</p>
    </div>`
}
export function showPad(root, pad, frame) {
  const status = root.querySelector('.padConnection')
  const label = statusLabel[pad.status]
  if (status.textContent !== label) status.textContent = label
  status.classList.toggle('ready', pad.status === 'ready')
  for (const el of root.querySelectorAll('[data-key]')) {
    const k = el.dataset.key
    el.classList.toggle('lit', !!frame.held?.[k])
    if (k === 'ls' || k === 'rs') {
      const [x, y] = k === 'ls' ? [frame.x, frame.y] : [frame.rx, frame.ry]
      el.setAttribute('transform', `translate(${(x || 0) * 14} ${(y || 0) * 14})`)
    }
  }
}
