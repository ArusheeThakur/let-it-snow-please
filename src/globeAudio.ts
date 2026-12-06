import type { WeatherLevel } from './weather'

type Cue = 'shake' | 'umbrella' | 'splash' | 'thunder' | 'flake'

const rainLevels = [0, .032, .062, .098, .136]
const cues = {
  shake: { filter: 'bandpass', frequency: 535, volume: .188, decay: .24, attack: .036 },
  umbrella: { filter: 'bandpass', frequency: 1250, volume: .095, decay: .19, attack: .012 },
  splash: { filter: 'bandpass', frequency: 1840, volume: .049, decay: .16, attack: .01 },
  flake: { filter: 'bandpass', frequency: 2270, volume: .049, decay: .55, attack: .072 },
  thunder: { filter: 'lowpass', frequency: 165, volume: .205, decay: 1.8, attack: .20 },
} satisfies Record<Cue, { filter: BiquadFilterType; frequency: number; volume: number; decay: number; attack: number }>

export class GlobeAudio {
  private context?: AudioContext
  private master?: GainNode
  private rain?: GainNode
  private rainFilter?: BiquadFilterNode
  private noise?: AudioBuffer
  private playing = new Set<AudioBufferSourceNode>()
  private muted = false

  unlock() {
    if (this.muted) return
    if (!this.context) {
      const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Audio) return

      try {
        const context = new Audio()
        const master = context.createGain()
        const rain = context.createGain()
        const filter = context.createBiquadFilter()
        const noise = context.createBuffer(1, context.sampleRate * 4, context.sampleRate)
        const samples = noise.getChannelData(0)
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1

        master.gain.value = .66
        rain.gain.value = 0
        filter.type = 'lowpass'
        filter.frequency.value = 1550
        filter.Q.value = .45
        filter.connect(rain).connect(master).connect(context.destination)

        const source = context.createBufferSource()
        source.buffer = noise
        source.loop = true
        source.connect(filter)
        source.start()
        this.context = context
        this.master = master
        this.rain = rain
        this.rainFilter = filter
        this.noise = noise
      } catch {
        return
      }
    }

    if (this.context.state !== 'running') void this.context.resume().catch(() => {})
  }

  setMuted(muted: boolean) {
    this.muted = muted
    if (this.context && this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : .66, this.context.currentTime, .035)
    }
  }

  setRain(level: WeatherLevel, eased = false) {
    if (!this.context || !this.rain || !this.rainFilter) return
    const now = this.context.currentTime
    this.rain.gain.setTargetAtTime(rainLevels[level] * (eased ? .1 : 1), now, .17)
    this.rainFilter.frequency.setTargetAtTime(1550 + level * 240, now, .24)
  }

  play(cue: Cue, delay = 0, strength = 1) {
    if (this.muted || !this.context || !this.master || !this.noise) return
    const context = this.context
    const { filter, frequency, volume, decay, attack } = cues[cue]
    const start = context.currentTime + delay
    const source = context.createBufferSource()
    const band = context.createBiquadFilter()
    const envelope = context.createGain()
    band.type = filter
    band.Q.value = cue === 'thunder' ? .6 : .78
    band.frequency.setValueAtTime(frequency, start)
    band.frequency.exponentialRampToValueAtTime(frequency * .59, start + decay)
    envelope.gain.setValueAtTime(.0001, start)
    envelope.gain.exponentialRampToValueAtTime(volume * strength, start + attack)
    envelope.gain.exponentialRampToValueAtTime(.0001, start + decay)
    source.buffer = this.noise
    source.connect(band).connect(envelope).connect(this.master)
    this.playing.add(source)
    source.onended = () => {
      this.playing.delete(source)
      source.disconnect()
      band.disconnect()
      envelope.disconnect()
    }
    source.start(start, Math.random() * 1.8)
    source.stop(start + decay + .02)
  }

  reset() {
    this.setRain(0)
    for (const source of this.playing) source.stop()
  }

  close() {
    this.reset()
    if (this.context) void this.context.close().catch(() => {})
    this.context = undefined
    this.master = undefined
    this.rain = undefined
    this.rainFilter = undefined
    this.noise = undefined
  }
}
