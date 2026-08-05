// handles code evaluation and attaching relevant objects to global and evaluation contexts

import Sandbox from './lib/sandbox.js'
import ArrayUtils from './lib/array-utils.js'

class EvalSandbox {

  constructor(parent, makeGlobal, userProps) {
    if (userProps === undefined) userProps = []

    this.makeGlobal = makeGlobal
    this.sandbox = Sandbox(parent)
    this.parent = parent
    this.userProps = userProps

    // Enumerate all synth properties into the eval scope.
    // With makeGlobal: true, they also go on window for
    // backward compatibility with ecosystem extensions.
    var properties = Object.keys(parent)
    for (var i = 0; i < properties.length; i++) {
      this.add(properties[i])
    }
  }

  add(name) {
    // Inject into the eval scope (works regardless of makeGlobal).
    // Pass the actual value, not a string expression.
    this.sandbox.addToScope(name, this.parent[name])

    // Legacy path: makeGlobal: true also puts it on window
    // for ecosystem extensions (hydra-arithmetics, hyper-hydra, etc.)
    // and backward compatibility.
    if (this.makeGlobal) {
      window[name] = this.parent[name]
    }
  }

  // Public scope injection — for external integrators (hydra-element, etc.)
  // to add identifiers (mem, env, loadScript, providers) to the eval scope
  // after construction.
  addToScope(name, value) {
    this.sandbox.addToScope(name, value)
  }

  // Remove an identifier from the eval scope — for dynamic scope changes
  // (switching loadScript providers, reconfiguring extensions, etc.).
  removeFromScope(name) {
    this.sandbox.removeFromScope(name)
  }

  // sets on window as well as synth object if global
  // (not needed for objects, which can be set directly)
  set(property, value) {
    // Unified: write to the sandbox's scopeObj (the one the Proxy wraps)
    // so eval'd code and get traps see the latest value.
    this.sandbox.addToScope(property, value)
    this.parent[property] = value
    if (this.makeGlobal) {
      window[property] = value
    }
  }

  tick() {
    // Sync mutable user props to the synth from window (makeGlobal: true)
    // or from the sandbox scopeObj (makeGlobal: false).
    //
    // With makeGlobal: false, the Proxy set trap already writes user
    // assignments (speed=2) to both scopeObj and parent, so the
    // scopeObj→parent path is a no-op. The window path handles
    // ecosystem extensions that mutate window.speed directly on the
    // ojack editor (makeGlobal: true).
    for (var i = 0; i < this.userProps.length; i++) {
      var prop = this.userProps[i]
      if (this.makeGlobal && window[prop] !== undefined) {
        this.parent[prop] = window[prop]
        this.sandbox.addToScope(prop, window[prop])
      }
    }
  }

  eval(code) {
    this.sandbox.eval(code)
  }

  evalAsync(code) {
    return this.sandbox.evalAsync(code)
  }
}

export default EvalSandbox
