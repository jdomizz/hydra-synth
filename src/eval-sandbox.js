// handles code evaluation and attaching relevant objects to global and evaluation contexts

import Sandbox from './lib/sandbox.js'
import ArrayUtils from './lib/array-utils.js'

class EvalSandbox {
  // Mutable scope object for bidirectional sync of user-editable props
  // (speed, bpm, update, afterUpdate, fps).
  // Works with both makeGlobal: true and false.
  #scopeObj

  constructor(parent, makeGlobal, userProps) {
    if (userProps === undefined) userProps = []

    this.makeGlobal = makeGlobal
    this.sandbox = Sandbox(parent, { makeGlobal: makeGlobal })
    this.parent = parent
    this.userProps = userProps
    this.#scopeObj = {}

    // Enumerate all synth properties into the eval scope.
    // With makeGlobal: true, they also go on window for
    // backward compatibility with ecosystem extensions.
    var properties = Object.keys(parent)
    for (var i = 0; i < properties.length; i++) {
      this.add(properties[i])
    }

    // Seed the scope object with mutable user props so
    // assignments inside eval'd code are captured.
    for (var j = 0; j < userProps.length; j++) {
      var prop = userProps[j]
      this.#scopeObj[prop] = this.makeGlobal && window[prop] !== undefined
        ? window[prop]
        : this.parent[prop]
    }
  }

  add(name) {
    // Inject into the eval scope (works regardless of makeGlobal).
    this.sandbox.addToContext(name, this.parent[name])

    // Legacy path: makeGlobal: true also puts it on window
    // for ecosystem extensions and backward compatibility.
    if (this.makeGlobal) {
      window[name] = this.parent[name]
    }
  }

  // sets on window as well as synth object if global
  // (not needed for objects, which can be set directly)
  set(property, value) {
    this.#scopeObj[property] = value
    this.parent[property] = value
    if (this.makeGlobal) {
      window[property] = value
    }
  }

  tick() {
    // Sync mutable user props back to the synth.
    // When makeGlobal: true — reads from window (backward compat).
    // When makeGlobal: false — reads from the scope object.
    for (var i = 0; i < this.userProps.length; i++) {
      var prop = this.userProps[i]
      if (this.makeGlobal && window[prop] !== undefined) {
        this.parent[prop] = window[prop]
        this.#scopeObj[prop] = window[prop]
      } else if (this.#scopeObj[prop] !== undefined) {
        this.parent[prop] = this.#scopeObj[prop]
      }
    }
  }

  eval(code) {
    this.sandbox.eval(code)
  }
}

export default EvalSandbox
