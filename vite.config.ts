import { defineConfig } from 'vite'

export default defineConfig({
  base: '/let-it-snow-please/',
  build: {
    target: ['safari16.4', 'chrome110'],
  },
})
