// Array sequence value evaluation — computes the current value of a
// sequence-like object at a given time and bpm.
//
// Works with duck-typed objects that have:
//   _arr, _speed, _smooth, _ease, _offset
//
// Used by format-arguments.js to evaluate array arguments in shaders.

import easing from './easing-functions.js'

var map = (num, in_min, in_max, out_min, out_max) => {
  return (num - in_min) * (out_max - out_min) / (in_max - in_min) + out_min
}

var modulo = (n, d) => ((n % d) + d) % d

export function getValue(seq = []) {
  return ({ time, bpm }) => {
    let speed = seq._speed != null ? seq._speed : 1
    let smooth = seq._smooth != null ? seq._smooth : 0
    let arr = seq._arr || seq
    let index = time * speed * (bpm / 60) + (seq._offset || 0)

    if (smooth !== 0) {
      let ease = seq._ease || easing['linear']
      let _index = index - (smooth / 2)
      let currValue = arr[Math.floor(modulo(_index, arr.length))]
      let nextValue = arr[Math.floor(modulo(_index + 1, arr.length))]
      let t = Math.min(modulo(_index, 1) / smooth, 1)
      return ease(t) * (nextValue - currValue) + currValue
    } else {
      return arr[Math.floor(index % arr.length)]
    }
  }
}
