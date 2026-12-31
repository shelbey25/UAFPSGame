// The buildings that are open on every floor. Their windows and lamps are numbered through, one building after the
// other, and `first` is where each one starts.
import * as aoii from './aoii.js'
import * as gorgas from './gorgas.js'

let next = 0
export const plans = [gorgas, aoii].map((plan) => {
  const first = next
  next += plan.breakables
  return { ...plan, first }
})
