export const captions = [
  'Shake the globe. Maybe this time.',
  "That's literally rain.",
  "Surely this can't be right.",
  'December, you had one job.',
  "I'm actually begging.",
] as const

export type WeatherLevel = 0 | 1 | 2 | 3 | 4
export type Payoff = 'idle' | 'flake' | 'drop' | 'beat' | 'complete'
// The payoff plays once, on the fifth shake: the storm rages, eases, a flake drifts down and melts on the umbrella.
export const payoffShake = 5
export const payoffTiming = { storm: 1150, flake: 3000, drop: 1000, beat: 1300 }
export const rainEases = (payoff: Payoff) => payoff === 'flake' || payoff === 'drop' || payoff === 'beat'

export type Experience = {
  level: WeatherLevel
  shakes: number
  status: 'ready' | 'shaking' | 'reacting'
  direction: number
  payoff: Payoff
}

export const initialExperience: Experience = { level: 0, shakes: 0, status: 'ready', direction: 1, payoff: 'idle' }

type Action = { type: 'shake'; direction: number } | { type: 'weather' | 'ready' | 'reset' } | { type: 'payoff'; phase: Payoff }

export function experienceReducer(state: Experience, action: Action): Experience {
  switch (action.type) {
    case 'shake':
      return state.status === 'ready'
        ? { ...state, shakes: state.shakes + 1, direction: action.direction, status: 'shaking' }
        : state
    case 'weather':
      return state.status === 'shaking'
        ? { ...state, level: Math.min(4, state.level + 1) as WeatherLevel, status: 'reacting' }
        : state
    case 'payoff':
      return { ...state, payoff: action.phase }
    case 'ready':
      return { ...state, status: 'ready' }
    case 'reset':
      return initialExperience
  }
}
