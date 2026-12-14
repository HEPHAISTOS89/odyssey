import { createBridgeProvider, type BridgeProviderOptions } from './providers/bridge'
import { createAnthropicProvider, type AnthropicOptions } from './providers/anthropic'
import { createOpenAICompatibleProvider, type OpenAICompatibleOptions } from './providers/openai'
import { createPlannerProvider } from './planner'
import type { BridgeHealth } from './bridge-contract'
import type { Provider, ProviderId } from './types'

/**
 * User-supplied keys live in memory, or in sessionStorage when the user opts in. Never
 * localStorage, never serialised, never logged.
 */

export type KeyId = 'anthropic' | 'openai-compatible'
type SessionLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export interface KeyStore {
  readonly persistence: 'memory' | 'session'
  get(id: KeyId): string | null
  set(id: KeyId, key: string): void
  has(id: KeyId): boolean
  clear(id?: KeyId): void
  toJSON(): { persistence: 'memory' | 'session'; stored: KeyId[] }
}

const SESSION_PREFIX = 'reach.agents.key.'

export function createKeyStore(o: { persist?: 'memory' | 'session'; session?: SessionLike } = {}): KeyStore {
  const memory = new Map<KeyId, string>()
  const session =
    o.persist === 'session'
      ? (o.session ?? ((globalThis as { sessionStorage?: SessionLike }).sessionStorage as SessionLike | undefined))
      : undefined
  const persistence = session ? 'session' : 'memory'
  const read = (id: KeyId) => {
    const value = memory.get(id)
    if (value) return value
    try {
      return session?.getItem(SESSION_PREFIX + id) ?? null
    } catch {
      return null
    }
  }
  const store: KeyStore = {
    persistence,
    get: read,
    has: (id) => !!read(id),
    set(id, key) {
      const clean = key.trim()
      if (!clean) return store.clear(id)
      memory.set(id, clean)
      try {
        session?.setItem(SESSION_PREFIX + id, clean)
      } catch {
        // sessionStorage unavailable or full: memory only
      }
    },
    clear(id) {
      for (const k of id ? [id] : (['anthropic', 'openai-compatible'] as KeyId[])) {
        memory.delete(k)
        try {
          session?.removeItem(SESSION_PREFIX + k)
        } catch {
          // ignore
        }
      }
    },
    toJSON: () => ({ persistence, stored: (['anthropic', 'openai-compatible'] as KeyId[]).filter((k) => !!read(k)) }),
  }
  return store
}

export interface ProviderSettings {
  /** Explicit choice; falls through to the next available provider when it cannot be built. */
  prefer?: ProviderId
  keys?: KeyStore
  anthropic?: Omit<AnthropicOptions, 'apiKey'>
  openai?: Omit<OpenAICompatibleOptions, 'apiKey'>
  /** Result of checkBridge(); null or cli.present false means the bridge is unavailable. */
  bridge?: BridgeHealth | null
  bridgeOptions?: BridgeProviderOptions
}

export interface ProviderOption {
  id: ProviderId
  available: boolean
  reason: string
}

/** What the interface can offer right now, in fallback order. */
export function providerOptions(s: ProviderSettings): ProviderOption[] {
  const anthropic = !!s.keys?.has('anthropic')
  const openai = !!s.keys?.has('openai-compatible') && !!s.openai?.baseUrl && !!s.openai?.model
  const bridge = !!s.bridge?.ok && !!s.bridge.cli.present
  return [
    { id: 'anthropic', available: anthropic, reason: anthropic ? 'Anthropic key provided' : 'no Anthropic key' },
    {
      id: 'openai-compatible',
      available: openai,
      reason: openai ? 'OpenAI-compatible key, base URL and model provided' : 'needs key, base URL and model',
    },
    {
      id: 'claude-bridge',
      available: bridge,
      reason: bridge ? `Claude Code ${s.bridge!.cli.version ?? ''} found by the local bridge`.trim() : 'local bridge or Claude Code CLI not found',
    },
    { id: 'local-planner', available: true, reason: 'always available offline (no AI model)' },
  ]
}

export function selectProvider(s: ProviderSettings): Provider {
  const options = providerOptions(s)
  const order = s.prefer ? [s.prefer, ...options.map((o) => o.id).filter((id) => id !== s.prefer)] : options.map((o) => o.id)
  for (const id of order) {
    if (!options.find((o) => o.id === id)?.available) continue
    if (id === 'anthropic') return createAnthropicProvider({ ...s.anthropic, apiKey: s.keys!.get('anthropic')! })
    if (id === 'openai-compatible')
      return createOpenAICompatibleProvider({ ...s.openai!, apiKey: s.keys!.get('openai-compatible')! })
    if (id === 'claude-bridge') return createBridgeProvider(s.bridgeOptions)
    if (id === 'local-planner') return createPlannerProvider()
  }
  return createPlannerProvider()
}
