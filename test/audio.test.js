import { describe, it, expect, vi, afterEach } from 'vitest'
import Audio from '../src/lib/audio.js'

describe('Audio (Bark analyzer)', () => {
  let audio

  afterEach(() => {
    if (audio) {
      audio.hide()
      for (let i = 0; i < 256; i++) delete window['a' + i]
    }
  })

  // ── Robustness ────────────────────────────────────────────────────────

  it('constructor without arguments does not throw', () => {
    expect(() => new Audio()).not.toThrow()
  })

  it("tick doesn't crash when analyser is null", () => {
    audio = new Audio()
    audio.analyser = null
    expect(() => audio.tick()).not.toThrow()
  })

  // ── Public API ────────────────────────────────────────────────────────

  it('setBins(n) resizes public arrays', () => {
    audio = new Audio()
    audio.setBins(6)
    expect(audio.bins).toHaveLength(6)
    expect(audio.fft).toHaveLength(6)
    expect(audio.settings).toHaveLength(6)
    // Defaults preserved
    for (const s of audio.settings) {
      expect(s.cutoff).toBe(2)
      expect(s.scale).toBe(10)
      expect(s.smooth).toBe(0.4)
    }
  })

  it('onBeat can be replaced', () => {
    audio = new Audio()
    const fn = vi.fn()
    audio.onBeat = fn
    expect(audio.onBeat).toBe(fn)
  })

  // ── Beat detection ─────────────────────────────────────────────────────

  it('detectBeat fires onBeat when level exceeds threshold', () => {
    audio = new Audio()
    const fn = vi.fn()
    audio.onBeat = fn
    audio.detectBeat(100)
    expect(fn).toHaveBeenCalledOnce()
  })

  it('detectBeat does not fire below threshold', () => {
    audio = new Audio()
    const fn = vi.fn()
    audio.onBeat = fn
    audio.detectBeat(10)
    expect(fn).not.toHaveBeenCalled()
  })

  it('detectBeat adapts cutoff after beat', () => {
    audio = new Audio()
    audio.detectBeat(100)
    expect(audio.beat._cutoff).toBe(120)
  })

  it('detectBeat decays cutoff over time', () => {
    audio = new Audio()
    audio.detectBeat(100)
    for (let i = 0; i < 50; i++) audio.detectBeat(5)
    expect(audio.beat._cutoff).toBeLessThan(120)
  })

  // ── Integration: full Bark pipeline ───────────────────────────────────
  //
  // OfflineAudioContext → OscillatorNode → AnalyserNode → inject into Audio → tick().
  // Validates the real pipeline: dB → linear → Bark mapping → power-law → binning → beat.

  describe('with oscillator source', () => {
    let origGetUserMedia

    async function setup(type = 'sine', frequency = 440) {
      origGetUserMedia = navigator.mediaDevices.getUserMedia
      navigator.mediaDevices.getUserMedia = () => new Promise(() => {})
      window.navigator.mediaDevices.getUserMedia = () => new Promise(() => {})

      const ctx = new OfflineAudioContext(1, 44100 / 2, 44100)
      const osc = ctx.createOscillator()
      osc.type = type
      osc.frequency.value = frequency
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 2048
      analyser.smoothingTimeConstant = 0
      osc.connect(analyser)
      analyser.connect(ctx.destination)
      osc.start(0)
      await ctx.startRendering()

      const freqData = new Float32Array(analyser.frequencyBinCount)
      analyser.getFloatFrequencyData(freqData)

      const a = new Audio({ numBins: 24 })
      a.analyser = analyser
      a.context = ctx
      a.freqData = freqData
      a.linear = new Float32Array(analyser.frequencyBinCount)
      a.specific = new Float32Array(24)
      a.tick()

      audio = a
      return a
    }

    afterEach(() => {
      if (origGetUserMedia) {
        navigator.mediaDevices.getUserMedia = origGetUserMedia
        window.navigator.mediaDevices.getUserMedia = origGetUserMedia
      }
      if (audio) {
        audio.hide()
        for (let i = 0; i < 256; i++) delete window['a' + i]
      }
    })

    it('tick produces non-zero loudness for a 440 Hz sine wave', async () => {
      const a = await setup()
      expect(a.vol).toBeGreaterThan(0)
    })

    it('square wave has higher loudness than sine', async () => {
      const volSine = (await setup('sine')).vol
      const volSquare = (await setup('square')).vol
      expect(volSquare).toBeGreaterThan(volSine * 1.2)
    })

    it('detectBeat fires when volume spike exceeds threshold', async () => {
      const a = await setup()
      const fn = vi.fn()
      a.onBeat = fn
      a.detectBeat(200)
      expect(fn).toHaveBeenCalled()
    })
  })
})
