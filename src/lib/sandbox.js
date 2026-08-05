// CSP-compliant evaluation scope for hydra functions.
// Uses new Function() + with() + Proxy scope instead of globalThis.eval().
// Maintains iframe sandbox compatibility.
//
// Proxy traps:
//   get:  scopeObj → parent (runtime generators) → globalThis fallback
//   set:  auto-sync speed/bpm/update/fps + n0..nN params to parent
//   has:  always true (typos don't throw ReferenceError)
//
// addToScope(name, value) receives the actual VALUE (reference).

export default function (parent, opts) {
  var makeGlobal = !!(opts && opts.makeGlobal)
  var scopeObj = {}

  // Keys that sync bidirectionally between scope and parent (synth).
  var SYNTH_KEYS = ['speed', 'bpm', 'update', 'afterUpdate', 'fps']

  var scopeProxy = new Proxy(scopeObj, {

    // get: three-tier fallback — scopeObj → parent → globalThis
    get: function (target, key) {
      if (key in scopeObj) {
        return scopeObj[key]
      }
      // Runtime-registered generators (setFunction) and synth methods
      // (setResolution, etc.) that were added after the initial enumeration.
      if (typeof key === 'string' && key in parent) {
        return parent[key]
      }
      // Built-ins and environment (Math, Date, JSON, console, ...)
      return globalThis[key]
    },

    // set: capture assignments, sync mutable props to parent (+ window)
    set: function (target, key, value) {
      scopeObj[key] = value
      // Sync synth-level mutable props
      if (SYNTH_KEYS.indexOf(key) !== -1) {
        parent[key] = value
        // With makeGlobal: true, also write to window so ecosystem
        // extensions and tick() see the value (backward compat).
        if (makeGlobal) {
          window[key] = value
        }
      }
      // Sync numeric params n0..nN
      if (typeof key === 'string' && /^n\d+$/.test(key) && typeof value === 'number') {
        parent[key] = value
      }
      return true
    },

    // has: always true — prevents ReferenceError on typos like
    // osc(60).ot(o0) → .ot is undefined instead of crashing
    has: function (target, key) {
      return true
    }
  })

  var addToScope = function (name, value) {
    scopeObj[name] = value
  }

  var removeFromScope = function (name) {
    delete scopeObj[name]
  }

  return {
    addToScope: addToScope,
    removeFromScope: removeFromScope,
    eval: function (code) {
      var fn = new Function('__scope',
        'with (__scope) {\n' +
        code + '\n' +
        '}'
      )
      fn(scopeProxy)
    },
    /**
     * Async eval: wraps code in `(async function() { ... })()` so user
     * sketches can use `await loadScript(...)`.  Always returns a Promise.
     *
     * Syntax errors are caught and returned as a rejected Promise
     * (unlike eval() which throws them synchronously).
     * Runtime errors reject the Promise naturally.
     */
    evalAsync: function (code) {
      try {
        var fn = new Function('__scope',
          'return (async function() { with(__scope) {\n' +
          code + '\n} })()'
        )
        return fn(scopeProxy)
      } catch (err) {
        return Promise.reject(err)
      }
    }
  }
}
