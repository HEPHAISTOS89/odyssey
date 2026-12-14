import { useEffect, useRef, useState } from 'react'
import type { AgentEvent } from '../agents'
import type { JobMessage, JobRequest } from './engine.worker'

type Body = JobRequest extends infer R ? (R extends { id: number } ? Omit<R, 'id'> : never) : never
export interface JobHooks {
  progress?: (done: number, total: number, note?: string) => void
  event?: (e: AgentEvent) => void
}
interface Pending extends JobHooks {
  resolve: (v: unknown) => void
  reject: (e: Error) => void
}
let worker: Worker | null = null
let seq = 0
const pending = new Map<number, Pending>()
function spawn() {
  if (worker) return worker
  worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = (e: MessageEvent<JobMessage>) => {
    const m = e.data,
      p = pending.get(m.id)
    if (!p) return
    if (m.type === 'progress') p.progress?.(m.done, m.total, m.note)
    else if (m.type === 'event') p.event?.(m.event)
    else {
      pending.delete(m.id)
      if (m.type === 'result') p.resolve(m.value)
      else p.reject(Error(m.message))
    }
  }
  worker.onerror = (e) => {
    e.preventDefault()
    for (const p of pending.values()) p.reject(Error('The engine worker stopped: ' + (e.message || 'unknown error')))
    pending.clear()
    worker?.terminate()
    worker = null
  }
  return worker
}
/** Runs one engine job in the worker; returns its id (for abort) and the result. */
export function startJob<T>(body: Body, hooks: JobHooks = {}): { id: number; done: Promise<T> } {
  const id = ++seq
  const done = new Promise<T>((resolve, reject) => {
    pending.set(id, { ...hooks, resolve: resolve as (v: unknown) => void, reject })
    spawn().postMessage({ ...body, id } as JobRequest)
  })
  return { id, done }
}
export const runJob = <T>(body: Body, hooks?: JobHooks) => startJob<T>(body, hooks).done
export function abortJob(id: number) {
  worker?.postMessage({ abort: id })
}

export interface JobState<T> {
  status: 'idle' | 'running' | 'done' | 'error'
  value: T | null
  error: string | null
  progress: { done: number; total: number; note?: string } | null
  /** Key of the inputs the current value was computed for. */
  key: string | null
}
/** Runs a job when `key` changes (or on `run()` when not automatic). A result for a stale key is dropped. */
export function useJob<T>(key: string | null, body: () => Body, auto = true) {
  const [state, set] = useState<JobState<T>>({ status: 'idle', value: null, error: null, progress: null, key: null })
  const current = useRef<string | null>(null)
  const make = useRef(body)
  make.current = body
  const start = (k: string) => {
    current.current = k
    set((s) => ({ ...s, status: 'running', error: null, progress: null }))
    runJob<T>(make.current(), {
      progress: (done, total, note) => {
        if (current.current === k) set((s) => ({ ...s, progress: { done, total, note } }))
      },
    }).then(
      (value) => current.current === k && set({ status: 'done', value, error: null, progress: null, key: k }),
      (e: Error) => current.current === k && set((s) => ({ ...s, status: 'error', error: e.message, progress: null })),
    )
  }
  useEffect(() => {
    if (key && auto) start(key)
    if (!key) current.current = null
    // body is read through a ref; only the key decides when to run
  }, [key, auto])
  return { ...state, fresh: state.key === key, run: () => key && start(key) }
}
