import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import type {
  AgentMessage,
  Provider,
  ProviderRequest,
  ProviderResponse,
  ToolCall,
  ToolResult,
  Usage,
} from '../../src/agents/index.ts'
import { FINAL_TOOL } from '../../src/agents/index.ts'

export type Turn = (req: ProviderRequest, index: number) => Partial<ProviderResponse> | Promise<Partial<ProviderResponse>>

/** A provider that plays a fixed script; the last turn repeats when `loop` is set. */
export function scripted(turns: Turn[], o: { loop?: boolean; usage?: Usage; id?: string } = {}) {
  const requests: ProviderRequest[] = []
  const provider: Provider & { requests: ProviderRequest[] } = {
    requests,
    info: { id: o.id ?? 'fake', kind: 'model', label: 'Scripted fake', model: 'fake-1', toolMode: 'native' },
    redact: (t) => t,
    async complete(req) {
      const i = requests.length
      requests.push({ ...req, messages: [...req.messages] })
      const turn = turns[Math.min(i, turns.length - 1)]
      if (!turn || (i >= turns.length && !o.loop)) throw new Error(`script exhausted at turn ${i}`)
      const r = await turn(req, i)
      const calls = r.calls ?? []
      return {
        text: r.text ?? '',
        calls,
        stop: r.stop ?? (calls.length ? 'tool' : 'end'),
        usage: r.usage ?? o.usage ?? { inputTokens: 10, outputTokens: 5 },
        model: 'fake-1',
        ...(r.problem ? { problem: r.problem } : {}),
      }
    },
  }
  return provider
}

let n = 0
export const call = (name: string, args: unknown = {}, id = `c${++n}`): ToolCall => ({ id, name, args })
export const finish = (output: Record<string, unknown>) => call(FINAL_TOOL, output)

export function lastResults(req: ProviderRequest): ToolResult[] {
  const last = [...req.messages].reverse().find((m): m is Extract<AgentMessage, { role: 'tool' }> => m.role === 'tool')
  return last?.results ?? []
}

export function resultOf<T = Record<string, unknown>>(req: ProviderRequest, tool: string): T {
  for (const m of [...req.messages].reverse())
    if (m.role === 'tool') for (const r of m.results) if (r.name === tool && r.ok) return JSON.parse(r.content) as T
  throw new Error(`no ${tool} result yet`)
}

export interface Captured {
  method: string
  url: string
  headers: IncomingMessage['headers']
  body: string
}

/** Local HTTP stub on an ephemeral loopback port. */
export async function stubServer(handle: (req: Captured, res: ServerResponse, index: number) => unknown) {
  const seen: Captured[] = []
  const server: Server = createServer((req, res) => {
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => chunks.push(c))
    req.on('end', () => {
      const captured = { method: req.method ?? '', url: req.url ?? '', headers: req.headers, body: Buffer.concat(chunks).toString('utf8') }
      seen.push(captured)
      Promise.resolve(handle(captured, res, seen.length - 1)).catch((err) => {
        res.statusCode = 500
        res.end(String(err))
      })
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  return {
    url: `http://127.0.0.1:${port}`,
    port,
    seen,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  }
}

export function sse(res: ServerResponse, events: (Record<string, unknown> | string)[], named = true) {
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' })
  for (const e of events) {
    if (typeof e === 'string') res.write(`data: ${e}\n\n`)
    else res.write(`${named ? `event: ${String(e.type)}\n` : ''}data: ${JSON.stringify(e)}\n\n`)
  }
  res.end()
}
