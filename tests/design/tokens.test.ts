import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

/* The design system is a closed set of tokens (src/base.css, explained in docs/DESIGN.md). This test parses every
 * stylesheet and fails on a font size, line height, radius, gap or colour that is not one of them, on a token set
 * that breaks the system's own rules, and on colours or type sizes written into the interface code. */

const root = fileURLToPath(new URL('../../', import.meta.url))
const sheets = readdirSync(join(root, 'src'))
  .filter((f) => f.endsWith('.css'))
  .map((f) => ({ file: 'src/' + f, css: readFileSync(join(root, 'src', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '') }))

interface Decl {
  file: string
  selector: string
  prop: string
  value: string
  inRoot: boolean
  /** Inside @media (prefers-reduced-motion): the one place where motion is switched off wholesale. */
  stillness: boolean
}
/** Declarations with the selector of their rule; `inRoot` marks token definitions (`:root { }`, also inside @media). */
function declarations(file: string, css: string): Decl[] {
  const out: Decl[] = []
  const stack: string[] = []
  let buf = ''
  for (const ch of css) {
    if (ch === '{') {
      stack.push(buf.trim())
      buf = ''
    } else if (ch === '}') {
      flush()
      stack.pop()
      buf = ''
    } else if (ch === ';') {
      flush()
      buf = ''
    } else buf += ch
  }
  function flush() {
    const m = /^\s*(--[\w-]+|[a-z-]+)\s*:\s*([\s\S]+)$/.exec(buf)
    if (!m || !stack.length) return
    const selector = stack[stack.length - 1]
    if (selector.startsWith('@keyframes') || stack.some((s) => s.startsWith('@keyframes'))) return
    out.push({ file, selector, prop: m[1], value: m[2].trim(), inRoot: selector === ':root', stillness: stack.some((x) => x.includes('prefers-reduced-motion')) })
  }
  return out
}
const decls = sheets.flatMap((s) => declarations(s.file, s.css))
const tokens = new Map(decls.filter((d) => d.inRoot && d.prop.startsWith('--')).map((d) => [d.prop, d.value]))
const where = (d: Decl) => `${d.file} ${d.selector} { ${d.prop}: ${d.value} }`
const px = (v: string) => Number(/^(-?[\d.]+)px$/.exec(v)?.[1] ?? NaN)

const colourLiteral = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/
const namedColour = /\b(?:white|black|red|green|blue|gray|grey|orange|yellow|pink|purple|cyan|magenta|silver|navy|teal)\b/
/** A term made only of tokens, environment values, unitless numbers and arithmetic. */
const tokenExpression = /^(?:var\(--[\w-]+(?:,\s*0(?:px)?)?\)|env\([\w-]+\)|max|min|calc|[-+*/().,\s\d]+)+$/

test('colours are defined once, as tokens', () => {
  const bad = decls.filter((d) => !d.inRoot && (colourLiteral.test(d.value) || (namedColour.test(d.value) && !d.prop.startsWith('--') && !/font|content|grid-template-areas|transition|animation/.test(d.prop))))
  assert.deepEqual(bad.map(where), [])
})

test('every font size and line height is on the type scale', () => {
  const bad = decls.filter((d) => {
    if (d.inRoot) return false
    if (d.prop === 'font-size') return !/^(var\(--type-[a-z]+\)|inherit|0)$/.test(d.value)
    if (d.prop === 'line-height') return !/^(var\(--line-[a-z]+\)|inherit)$/.test(d.value)
    if (d.prop === 'font') return d.value !== 'inherit' && !/var\(--type-[a-z]+\)\s*\/\s*var\(--line-[a-z]+\)/.test(d.value)
    return false
  })
  assert.deepEqual(bad.map(where), [])
})

test('every radius is one of the three', () => {
  const bad = decls.filter((d) => !d.inRoot && /radius/.test(d.prop) && !/^(var\(--r-(control|surface|point)\)|0)(\s*!important)?$/.test(d.value))
  assert.deepEqual(bad.map(where), [])
})

test('every gap, margin and padding is a step of the space scale', () => {
  const spacing = /^(margin|padding|gap|row-gap|column-gap)(-[a-z-]+)?$/
  const bad = decls.filter((d) => {
    if (d.inRoot || !spacing.test(d.prop)) return false
    const v = d.value.replace(/\s*!important$/, '')
    // split on top-level spaces only
    const terms: string[] = []
    let depth = 0,
      cur = ''
    for (const ch of v) {
      if (ch === '(') depth++
      if (ch === ')') depth--
      if (ch === ' ' && depth === 0) {
        if (cur) terms.push(cur)
        cur = ''
      } else cur += ch
    }
    if (cur) terms.push(cur)
    return terms.some((t) => !(t === '0' || t === 'auto' || tokenExpression.test(t)))
  })
  assert.deepEqual(bad.map(where), [])
})

test('the token set obeys its own rules', () => {
  const sizes = [...tokens].filter(([k]) => k.startsWith('--type-')).map(([, v]) => px(v))
  assert.ok(sizes.length <= 7, `at most seven type sizes, found ${sizes.length}`)
  // a major third from a 15 px body: every size is 15 × 1.25^n rounded to the pixel
  for (const s of sizes) {
    const n = Math.round(Math.log(s / 15) / Math.log(1.25))
    assert.ok(Math.abs(15 * 1.25 ** n - s) <= 0.5, `${s}px is not on the 1.25 scale from 15px`)
  }
  assert.ok(Math.min(...sizes) >= 12, 'nothing smaller than the 12 px caption')
  assert.equal(px(tokens.get('--type-body')!), 15, 'body text is 15 px (at least 13 px)')
  assert.ok(px(tokens.get('--type-figure')!) >= 28, 'a hero figure is 28 px or more')
  const lines = [...tokens].filter(([k]) => k.startsWith('--line-')).map(([, v]) => px(v))
  assert.equal(lines.length, sizes.length, 'one line height per size')
  for (const l of lines) assert.equal(l % 4, 0, `line height ${l}px is not on the 4 px grid`)
  const radii = [...tokens].filter(([k]) => k.startsWith('--r-'))
  assert.ok(radii.length <= 3, `at most three radii, found ${radii.length}`)
  const steps = [...tokens].filter(([k]) => /^--s-\d+$/.test(k)).map(([, v]) => px(v))
  for (const s of steps) assert.equal(s % 4, 0, `space step ${s}px is not on the 4 px base`)
  const weights = [...tokens].filter(([k]) => k.startsWith('--weight'))
  assert.equal(weights.length, 2, 'two weights')
  const durations = [...tokens].filter(([, v]) => /^\d+ms$/.test(v))
  assert.equal(durations.length, 2, 'two durations')
  const easings = [...tokens].filter(([, v]) => v.startsWith('cubic-bezier'))
  assert.equal(easings.length, 1, 'one easing')
  for (const [, v] of easings) {
    const [, y1, , y2] = v.match(/[-\d.]+/g)!.map(Number)
    assert.ok(y1 >= 0 && y1 <= 1 && y2 >= 0 && y2 <= 1, 'the easing never overshoots')
  }
})

test('font weights, transitions and animations use the tokens', () => {
  const bad = decls.filter(
    (d) =>
      !d.inRoot &&
      !d.stillness &&
      ((d.prop === 'font-weight' && !/^var\(--weight(-strong)?\)$/.test(d.value)) ||
        (/^(transition|animation)(-duration)?$/.test(d.prop) && /\d(ms|s)\b/.test(d.value.replace(/calc\([^)]*\)/g, '')))),
  )
  assert.deepEqual(bad.map(where), [])
})

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|ts)$/.test(f) ? [p] : []
  })
}
test('the interface code writes no colours, type sizes or radii of its own', () => {
  const bad: string[] = []
  for (const file of walk(join(root, 'src/ui'))) {
    const text = readFileSync(file, 'utf8')
    text.split('\n').forEach((line, i) => {
      const code = line.replace(/\/\/.*$/, '')
      if (/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])|rgba?\(\s*\d/.test(code) && !/aria-|href|id=|'#'|`#/.test(code)) bad.push(`${file.slice(root.length)}:${i + 1} colour literal`)
      if (/\b(fontSize|borderRadius|lineHeight)\s*:/.test(code)) bad.push(`${file.slice(root.length)}:${i + 1} inline type or radius`)
      for (const m of code.matchAll(/\bsize=\{(\d+)\}/g)) if (m[1] !== '16' && m[1] !== '20') bad.push(`${file.slice(root.length)}:${i + 1} icon size ${m[1]} (16 or 20)`)
    })
  }
  assert.deepEqual(bad, [])
})

test('census of the system (printed for the report)', (t) => {
  const used = (prefix: string) => new Set(decls.filter((d) => !d.inRoot).flatMap((d) => [...d.value.matchAll(new RegExp('var\\((' + prefix + '[\\w-]*)\\)', 'g'))].map((m) => m[1])))
  const colours = [...tokens].filter(([k, v]) => colourLiteral.test(v) && !k.startsWith('--shadow'))
  t.diagnostic(`type sizes ${used('--type-').size}, radii ${used('--r-').size}, space steps ${used('--s-').size}, colour tokens ${colours.length}`)
  assert.ok(used('--type-').size <= 7)
})
