// Fictional court runs east–west, leaving a continuous aisle between both entrances.
export function coliseumPlan({ x, z }, put, lights) {
  for (const side of [-1, 1]) {
    put('stanchion', side * 15.3, 0, 1.2, 1.6, 3.4, 0, side)
    put('backboard', side * 12.8, 0, 0.12, 1.84, 3.95, 2.85, side)
    for (const end of [-1, 1]) {
      for (let row = 0; row < 6; row++)
        put('bleacher', end * 9.9, side * (9.75 + row * 0.9), 13.6, 0.9, 1.8 + row * 0.7, 0, side)
      lights.push([x + end * 9, z + side * 4, 6], [x + end * 18, z + side * 10, 6])
    }
    lights.push([x + side * 3, z + side * 4, 6], [x, z + side * 14, 6])
  }
  put('scoreboard', 0, 0, 4.8, 3.6, 9.3, 6.6)
}
