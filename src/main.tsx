import { Component, Suspense, lazy, useLayoutEffect, useRef, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { gsap } from 'gsap'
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

function App() {
  const page = useRef<HTMLElement>(null)
  const stage = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const motion = gsap.matchMedia()
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from('.masthead, .colophon', {
        opacity: 0, y: 5, duration: .68, stagger: .12, ease: 'power2.out', clearProps: 'opacity,transform',
      })
    }, page)
    return () => motion.revert()
  }, [])

  return (
    <main className="page" ref={page}>
      <header className="masthead">
        <p className="date">December 2026</p>
        <h1>Let it snow, <em>please.</em></h1>
      </header>

      <section className="stage" ref={stage} tabIndex={0} aria-label="Interactive textile Christmas snow globe"
        aria-describedby="orbit-help">
        <span className="sr-only" id="orbit-help">
          A quilted village and three ragdolls under a grey cloud. Drag or press the arrow keys to look around.
        </span>
        <GlobeBoundary>
          <Suspense fallback={<p className="scene-note" role="status">Loading the globe…</p>}>
            <SnowGlobe focusRef={stage} fallback={<GlobeFallback />} />
          </Suspense>
        </GlobeBoundary>
      </section>

      <footer className="colophon">
        <p className="prompt">Shake the globe. Maybe this time.</p>
        <p className="counter">Snowfall: <span>0 inches.</span></p>
      </footer>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
