import { Component, Suspense, lazy, useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { gsap } from 'gsap'
import { GlobeAudio } from './globeAudio'
import { captions, experienceReducer, initialExperience, payoffShake, payoffTiming, rainEases, type WeatherLevel } from './weather'
import '@fontsource/cormorant-garamond/latin-500.css'
import '@fontsource/cormorant-garamond/latin-600-italic.css'
import './styles.css'

const SnowGlobe = lazy(async () => {
  await document.fonts.load('italic 600 81px "Cormorant Garamond"').catch(() => [])
  return import('./SnowGlobe')
})

function GlobeFallback() {
  return <p className="scene-note" role="status">The globe needs WebGL 2 to display.</p>
}

class GlobeBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? <GlobeFallback /> : this.props.children
  }
}

const motionPreference = '(prefers-reduced-motion: reduce)'
function subscribeMotion(callback: () => void) {
  const query = window.matchMedia(motionPreference)
  query.addEventListener('change', callback)
  return () => query.removeEventListener('change', callback)
}
function reducedMotionSnapshot() {
  return window.matchMedia(motionPreference).matches
}

function App() {
  const page = useRef<HTMLElement>(null)
  const stage = useRef<HTMLElement>(null)
  const caption = useRef<HTMLParagraphElement>(null)
  const shakeButton = useRef<HTMLButtonElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const locked = useRef(false)
  const [experience, dispatch] = useReducer(experienceReducer, initialExperience)
  const [audio] = useState(() => new GlobeAudio())
  const [muted, setMuted] = useState(false)
  const [ready, setReady] = useState(false)
  const reducedMotion = useSyncExternalStore(subscribeMotion, reducedMotionSnapshot)

  useLayoutEffect(() => {
    const motion = gsap.matchMedia()
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from('.masthead, .colophon', {
        opacity: 0, y: 5, duration: .68, stagger: .12, ease: 'power2.out', clearProps: 'opacity,transform',
      })
    }, page)
    return () => motion.revert()
  }, [])

  useLayoutEffect(() => {
    if (!caption.current || reducedMotion) return
    const tween = gsap.fromTo(caption.current, { opacity: .11 }, { opacity: 1, duration: .39, ease: 'sine.out', clearProps: 'opacity' })
    return () => { tween.revert() }
  }, [experience.level, reducedMotion])

  useEffect(() => () => {
    window.clearTimeout(timer.current)
    audio.close()
  }, [audio])

  const shake = useCallback((direction = 1) => {
    if (!ready || locked.current) return
    locked.current = true
    audio.unlock()
    audio.play('shake')
    audio.play('shake', .145, .55)
    audio.play('shake', .29, .30)
    dispatch({ type: 'shake', direction })
    const shakeNumber = experience.shakes + 1
    const next = Math.min(experience.level + 1, 4) as WeatherLevel
    const firstStorm = next === 4 && experience.level < 4
    // The weather turns as soon as the first jolt lands.
    timer.current = window.setTimeout(() => {
      dispatch({ type: 'weather' })
      audio.setRain(next)
      if (next === 2 || next === 3) audio.play('umbrella', .30)
      if (firstStorm) audio.play('thunder', .48)
      const finish = () => {
        locked.current = false
        dispatch({ type: 'ready' })
      }
      if (shakeNumber === payoffShake) {
        timer.current = window.setTimeout(() => {
          dispatch({ type: 'payoff', phase: 'flake' })
          audio.setRain(4, true)
          audio.play('flake')
          timer.current = window.setTimeout(() => {
            dispatch({ type: 'payoff', phase: 'drop' })
            timer.current = window.setTimeout(() => {
              dispatch({ type: 'payoff', phase: 'beat' })
              audio.play('splash', 0, 1.55)
              timer.current = window.setTimeout(() => {
                dispatch({ type: 'payoff', phase: 'complete' })
                audio.setRain(4)
                finish()
              }, payoffTiming.beat)
            }, payoffTiming.drop)
          }, payoffTiming.flake)
        }, payoffTiming.storm)
      } else {
        timer.current = window.setTimeout(finish, firstStorm ? 900 : next === 2 || next === 3 ? 620 : 520)
      }
    }, 300)
  }, [audio, experience.level, experience.shakes, ready])

  function reset() {
    window.clearTimeout(timer.current)
    locked.current = false
    audio.reset()
    dispatch({ type: 'reset' })
    shakeButton.current?.focus()
  }

  function toggleSound() {
    const next = !muted
    setMuted(next)
    audio.setMuted(next)
    if (!next) {
      audio.unlock()
      audio.setRain(experience.level, rainEases(experience.payoff))
    }
  }

  const playSplash = useCallback(() => audio.play('splash'), [audio])
  const markReady = useCallback(() => setReady(true), [])
  const busy = !ready || experience.status !== 'ready'

  return (
    <main className="page" ref={page}>
      <button type="button" className="sound-toggle" aria-label="Sound" aria-pressed={!muted} onClick={toggleSound}>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4z" />
          {muted
            ? <path d="M15.5 9.5l5 5m0-5l-5 5" />
            : <path d="M15.4 9.1a4 4 0 010 5.8M17.9 6.7a7.4 7.4 0 010 10.6" />}
        </svg>
      </button>
      <header className="masthead">
        <h1>Let it snow, <em>please.</em></h1>
        <p className="forecast">December forecast: rain, rain &amp; more rain.</p>
      </header>

      <section className="stage" ref={stage} tabIndex={0} aria-label="Interactive textile Christmas snow globe"
        aria-describedby="orbit-help">
        <span className="sr-only" id="orbit-help">
          A quilted village and three ragdolls beneath a grey cloud, joined by a second one as the weather worsens. Swipe or drag sideways to shake.
          Drag vertically, hold Shift while dragging, or use the arrow keys to look around. Press Space or Enter to shake.
        </span>
        <GlobeBoundary>
          <Suspense fallback={<p className="scene-note" role="status">Loading the globe…</p>}>
            <SnowGlobe focusRef={stage} fallback={<GlobeFallback />} experience={experience}
              reducedMotion={reducedMotion} onShake={shake} onReady={markReady} onSplash={playSplash} />
          </Suspense>
        </GlobeBoundary>
      </section>

      <footer className="colophon">
        <p className="prompt" role="status" ref={caption}>{captions[experience.level]}</p>
        <div className="counters">
          <p className="counter snowfall" data-emphasis={experience.payoff === 'drop' || experience.payoff === 'beat'}>SNOWFALL: <span>0 INCHES.</span></p>
          <p className="counter shake-count">SHAKES: <span>{experience.shakes}</span></p>
        </div>
        <div className="globe-actions">
          <button type="button" ref={shakeButton} className="shake-patch" aria-disabled={busy} onClick={() => shake()}
            onKeyDown={(event) => { if (event.key === 'Enter' && event.repeat) event.preventDefault() }} aria-describedby="orbit-help">Shake</button>
          {experience.level === 4 && <button type="button" className="reset-action" onClick={reset}>Try again</button>}
        </div>
        <p className="sr-only" role="status">
          {experience.payoff === 'flake' ? 'A single snowflake appears.' :
            experience.payoff === 'drop' ? 'It melted into a raindrop.' :
            experience.payoff === 'beat' ? 'It landed as rain. Still zero inches.' : ''}
        </p>
      </footer>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
