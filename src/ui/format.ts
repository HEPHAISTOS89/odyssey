/** Presentation helpers. Money is integer cents in, text out; time of day is minutes from midnight. */

export const usd = (cents: number, opts: { sign?: boolean; exact?: boolean } = {}) => {
  const v = cents / 100
  const abs = Math.abs(v)
  const body = abs.toLocaleString('en-US', {
    minimumFractionDigits: opts.exact ? 2 : 0,
    maximumFractionDigits: opts.exact ? 2 : 0,
  })
  const sign = v < 0 ? '−' : opts.sign && v > 0 ? '+' : ''
  return sign + '$' + body
}
/** $1.2k style for axis ticks and tight spaces. */
export const usdShort = (cents: number) => {
  const v = cents / 100,
    a = Math.abs(v),
    s = v < 0 ? '−' : ''
  if (a >= 1e6) return s + '$' + (a / 1e6).toFixed(1).replace(/\.0$/, '') + 'M'
  if (a >= 1e4) return s + '$' + Math.round(a / 1e3) + 'k'
  if (a >= 1e3) return s + '$' + (a / 1e3).toFixed(1).replace(/\.0$/, '') + 'k'
  return s + '$' + Math.round(a)
}
export const clock = (minute: number) => {
  const m = ((Math.round(minute) % 1440) + 1440) % 1440
  const h = Math.floor(m / 60),
    mm = m % 60
  return (h % 12 || 12) + ':' + String(mm).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM')
}
export const clockShort = (minute: number) => {
  const h = Math.floor((((minute % 1440) + 1440) % 1440) / 60)
  return (h % 12 || 12) + (h < 12 ? 'a' : 'p')
}
export const duration = (minutes: number) => {
  const m = Math.round(minutes)
  if (m < 60) return m + ' min'
  const h = Math.floor(m / 60),
    r = m % 60
  return h + ' h' + (r ? ' ' + r + ' min' : '')
}
export const pct = (x: number, digits = 0) => (x * 100).toFixed(digits) + '%'
export const km = (meters: number) => (meters >= 1000 ? (meters / 1000).toFixed(1) + ' km' : Math.round(meters) + ' m')
export const plural = (n: number, one: string, many = one + 's') => n + ' ' + (n === 1 ? one : many)
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const weekday = (w: number) => WEEKDAYS[w] ?? ''
/** "Mon 1 Jun" from an ISO date. */
export const dateLabel = (iso: string, weekdayIndex?: number) => {
  const [, m, d] = iso.split('-').map(Number)
  return (weekdayIndex !== undefined ? WEEKDAYS[weekdayIndex] + ' ' : '') + d + ' ' + MONTHS[m - 1]
}
export const sky = { clear: 'Clear', rain: 'Rain', storm: 'Storm', snow: 'Snow', heat: 'Heat' } as const
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** A listing's display title: "Capitol Hill · Shared loft" stays; "Studio, 25 m², 8-storey building, …" → "Studio, 25 m²". */
export const homeTitle = (name: string) => (name.includes(' · ') ? name : name.split(', ').slice(0, 2).join(', '))
/** The rest of a generated listing name: "8-storey building, 380 m to …". */
export const homeDetail = (name: string) => (name.includes(' · ') ? '' : name.split(', ').slice(2).join(', '))
