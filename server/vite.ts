import type { Plugin } from 'vite'
import { createBridgeHandler, type BridgeOptions } from './bridge.ts'

/** Mounts the Claude Code bridge on the Vite dev server and on `vite preview`. */
export function reachBridge(options: BridgeOptions = {}): Plugin {
  const handler = createBridgeHandler({ log: (line) => console.info(line), ...options })
  return {
    name: 'reach-agent-bridge',
    configureServer(server) {
      server.middlewares.use(handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler)
    },
  }
}
