import { defineConfig } from 'vite'
import { reachBridge } from './server/vite.ts'

// Keep the renderer, math core and UI runtime cacheable across scenario changes.
export default defineConfig({
  // Loopback bridge to the locally installed Claude Code CLI (dev and preview servers only).
  plugins: [reachBridge()],
  build: {
    rolldownOptions: {
      onwarn(warning, forward) {
        // This is a browser-only build with no server components.
        if (
          warning.code === 'MODULE_LEVEL_DIRECTIVE' &&
          warning.message.includes('lucide-react') &&
          warning.message.includes('use client')
        )
          return
        forward(warning)
      },
      output: {
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            { name: 'three-core', test: /three\/build\/three\.core/ },
            { name: 'three-webgl', test: /three\/build\/three\.module/ },
            { name: 'react', test: /node_modules\/(react|react-dom|scheduler)\// },
          ],
        },
      },
    },
  },
})
