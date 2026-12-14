import type { Metro } from '../model/metro'

/** City models already built this session, readable without importing the engine. */
export const readyMetros = new Map<string, Metro>()
export const peekMetro = (city: string) => readyMetros.get(city) ?? null
