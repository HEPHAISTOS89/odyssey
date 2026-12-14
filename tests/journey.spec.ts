import { test, expect, type Page } from '@playwright/test'

/* Journeys through the real product: every number on screen comes from the engine running in the page.
 * Each test fails on a page error, a console error, or a request to any host other than the preview server. */

// The preview server of playwright.config.ts; ODYSSEY_ORIGIN points the same journeys at another local server.
const ORIGIN = process.env.ODYSSEY_ORIGIN ?? 'http://127.0.0.1:44312/'
const watch = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page }) => {
  const errors: string[] = []
  watch.set(page, errors)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('request', (req) => {
    if (/^https?:/.test(req.url()) && !req.url().startsWith(ORIGIN)) errors.push('Third-party request: ' + req.url())
  })
})
test.afterEach(async ({ page }) => expect(watch.get(page)).toEqual([]))

const rail = (p: Page, name: string) => p.locator('.rail').getByRole('button', { name, exact: true })
/** Opens a deep link and waits until the city has drawn (the loading veil is gone). */
async function city(p: Page, url: string) {
  await p.goto(url)
  await expect(p.locator('.deck')).toBeVisible()
  await expect(p.locator('.stage .building')).toHaveCount(0, { timeout: 30000 })
}
const readout = (p: Page) => p.locator('.readout-chip')
/** Opens a disclosure of the open panel ("More", "Change this day"…) where a reduced panel keeps its details. */
const reveal = (p: Page, title: string | RegExp) => p.locator('.panel summary').filter({ hasText: title }).first().click()
/** Defines an opportunity of the person's own in Seattle with its office at a named OpenStreetMap place, and
 * returns the commute (p90) the editor's preview showed at the scenario office and at the chosen one. */
async function ownOpportunity(p: Page) {
  await p.goto('/')
  await p.getByRole('tab', { name: 'Seattle' }).click()
  await p.getByRole('button', { name: /Define your own opportunity in Seattle/ }).click()
  await p.getByLabel('Employer').fill('Harbor Robotics')
  await p.getByLabel('Role').fill('Field engineer')
  const p90 = p.locator('.opp-editor .effect tr').filter({ hasText: 'Bad-day commute' })
  await expect(p90).toBeVisible({ timeout: 30000 })
  const before = await p90.innerText()
  await p.getByLabel('Or choose a named place', { exact: true }).selectOption({ label: 'Capitol Hill Tool Library' })
  await expect(p.locator('.office-picker .hint')).toContainText('from the point you chose')
  await expect(p90).not.toHaveText(before)
  const after = await p90.innerText()
  await p.getByRole('button', { name: 'Save and explore' }).click()
  await expect(p.locator('.identity')).toContainText('Harbor Robotics')
  await expect(p.locator('.stage .building')).toHaveCount(0, { timeout: 40000 })
  return { before, after }
}

test('arrive on Earth, say who you are, and descend into a city without a cut', async ({ page: p }) => {
  test.setTimeout(90000)
  await p.goto('/')
  await expect(p.locator('h1')).toHaveText('Explore the life behind every opportunity.')
  await expect(p.locator('.globe-layer canvas')).toBeVisible()
  await expect(p.locator('.pin').first()).toBeVisible()
  // the persona is open: pick an example (the quick starts live in the profile builder), then edit a field
  await p.getByRole('button', { name: 'Build your profile' }).click()
  await p.getByRole('dialog').getByRole('button', { name: 'F-1 international student' }).click()
  await expect(p.locator('.who-line')).toContainText('nonresident for tax')
  const savings = p.getByLabel('Savings on arrival')
  await savings.fill('6000')
  await expect(p.locator('.who-line')).toContainText('$6,000 saved')
  await p.getByRole('button', { name: 'Close', exact: true }).click()
  // five cities, fictional offers
  await expect(p.getByRole('tab')).toHaveCount(5)
  await p.getByRole('tab', { name: 'Seattle' }).click()
  await p.getByRole('button', { name: /Explore Cloud engineering intern at Cirrus Labs/ }).click()
  // the globe descends over the city, then hands over
  await expect(p.locator('.arrival')).toContainText('Seattle')
  await expect(p.locator('.identity-city')).toHaveText('Seattle')
  await expect(p.locator('.globe-layer')).toHaveAttribute('data-state', 'hidden', { timeout: 40000 })
  await expect(p.locator('.stage .building')).toHaveCount(0)
  await expect(p).toHaveURL(/city=seattle/)
  // the edited persona carried into the life
  await p.getByRole('button', { name: /F-1 international student/ }).click()
  await expect(p.getByLabel('Savings on arrival')).toHaveValue('6000')
  await p.getByRole('button', { name: 'Close', exact: true }).click()
  // live the day: play, scrub, camera modes, day and night, 2D
  // the Day instrument opens with the city; pressing an open instrument closes it
  await expect(rail(p, 'Day')).toHaveAttribute('aria-pressed', 'true')
  await expect(p.locator('.agenda li').first()).toBeVisible()
  await p.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(p.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
  await expect.poll(async () => Number(await p.getByLabel('Time of day').inputValue())).toBeGreaterThan(470)
  await p.getByRole('button', { name: 'Pause', exact: true }).click()
  for (const name of ['Follow', 'Street', 'Orbit', 'Overview'])
    await p.locator('.camera').getByRole('button', { name, exact: true }).click()
  await expect(p.locator('.camera').getByRole('button', { name: 'Overview', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await p.getByRole('button', { name: 'Night', exact: true }).click()
  await expect(p.locator('.hud-time')).toHaveText('9:30 PM')
  await reveal(p, 'Change this day')
  await p.getByRole('button', { name: 'Rain', exact: true }).click()
  await expect(p.locator('.tape .weather')).toContainText(/Rain|Storm/)
  await p.getByRole('button', { name: 'Show 2D' }).click()
  await expect(p.locator('.flat-map')).toBeVisible()
  await p.getByRole('button', { name: 'Show 3D' }).click()
  // and back up to Earth
  await p.getByRole('button', { name: 'Back to Earth' }).first().click()
  await expect(p.locator('.landing')).toBeVisible({ timeout: 20000 })
  await expect(p.getByRole('button', { name: /Continue/ })).toBeVisible()
})

test('build an open profile and your own opportunity; both survive a reload and can be reset', async ({ page: p }) => {
  test.setTimeout(90000)
  await p.goto('/')
  // the profile builder covers the whole persona model; the engine shows what each change does
  await p.getByRole('button', { name: 'Build your profile' }).click()
  await expect(p.locator('.effect table')).toBeVisible({ timeout: 30000 })
  await p.getByLabel('Savings on arrival').fill('9000')
  await p.getByLabel('US credit history').selectOption('none')
  await p.getByLabel('Filing status').selectOption('head')
  await p.getByRole('button', { name: 'Add a child' }).click()
  await p.getByRole('button', { name: 'Add an obligation' }).click()
  await expect(p.locator('.effect')).toContainText('Changed: children, filing status, credit history, savings, obligations.')
  await expect(p.locator('.effect td.good, .effect td.bad').first()).toBeVisible()
  await p.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(p.locator('.who-line')).toContainText('1 child')
  // an opportunity of your own, on the engine's Opportunity model
  await p.getByRole('tab', { name: 'Chicago' }).click()
  await p.getByRole('button', { name: /Define your own opportunity in Chicago/ }).click()
  await p.getByLabel('Employer').fill('Lakeshore Analytics')
  await p.getByLabel('Role').fill('Data analyst')
  await p.getByRole('button', { name: 'Salary', exact: true }).click()
  await p.getByLabel('Annual salary').fill('98000')
  await expect(p.locator('.opp-editor .effect table')).toBeVisible({ timeout: 30000 })
  await p.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(p.locator('.city-offers li.mine')).toContainText('Data analyst')
  await expect(p.locator('.pin small').first()).toBeAttached()
  await p.goto('/?city=chicago')
  await expect(p.locator('.deck')).toBeVisible()
  // reload: the profile and the opportunity are still there
  await p.goto('/')
  await p.reload()
  await expect(p.locator('.who-line')).toContainText('$9,000 saved')
  await p.getByRole('tab', { name: 'Chicago' }).click()
  await p.getByRole('button', { name: /Explore Data analyst at Lakeshore Analytics/ }).click()
  await expect(p.locator('.identity')).toContainText('Lakeshore Analytics')
  await expect(p.locator('.identity')).toContainText('your own offer')
  await expect(p.locator('.stage .building')).toHaveCount(0, { timeout: 40000 })
  // edit the offer from the city: the season re-simulates
  const was = await readout(p).innerText()
  await p.getByRole('button', { name: 'Edit your opportunity' }).click()
  await p.getByLabel('Annual salary').fill('140000')
  await p.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(readout(p)).not.toHaveText(was)
  // lifestyle is editable too
  await reveal(p, 'Change this day')
  await p.getByRole('button', { name: /How you live/ }).click()
  await p.getByLabel('Exercise at').getByRole('button', { name: 'Park' }).click()
  await expect(p.locator('.effect-line')).toBeVisible()
  // start over clears everything in this tab
  await p.getByRole('button', { name: 'Back to Earth' }).first().click()
  await expect(p.locator('.landing')).toBeVisible({ timeout: 20000 })
  await p.getByRole('button', { name: 'Start over' }).click()
  await p.getByRole('button', { name: 'Clear', exact: true }).click()
  await expect(p.locator('.who-line')).toContainText('Student intern.')
  await p.getByRole('tab', { name: 'Chicago' }).click()
  await expect(p.locator('.city-offers li.mine')).toHaveCount(0)
})

test('your own office is routed to: placing it changes the commute', async ({ page: p }) => {
  test.setTimeout(90000)
  const { before, after } = await ownOpportunity(p)
  expect(after).not.toEqual(before)
  // the descent can be skipped; the office is drawn where the person put it
  await p.keyboard.press('Escape')
  await expect(p.locator('.globe-layer')).toHaveAttribute('data-state', 'hidden', { timeout: 15000 })
  await expect(p.locator('.geo-label.place.work')).toContainText('Harbor Robotics')
  await rail(p, 'Move').click()
  await expect(p.locator('.panel-lede')).toContainText('Harbor Robotics')
  await expect(p.locator('table.means tbody tr')).toHaveCount(6)
})

test('Ask REACH answers about your own opportunity, and its recovery plan applies to your life', async ({ page: p }) => {
  test.setTimeout(150000)
  await ownOpportunity(p)
  await rail(p, 'Ask REACH').click()
  // the current life (S0) is the person's own: the agents see the custom opportunity
  await p.locator('#ask-input').fill('Explain where my money goes this season')
  await p.getByRole('button', { name: 'Ask', exact: true }).click()
  await expect(p.locator('.answer')).toBeVisible({ timeout: 60000 })
  await expect(p.locator('.answered-by')).toContainText('Local deterministic planner')
  await expect(p.locator('.grounding')).toContainText('Grounded')
  await expect(p.locator('.trace li.tool').filter({ hasText: 'get_context' }).first()).toBeVisible()
  // a recovery plan from the agents is applied as engine interventions
  await p.locator('#ask-input').fill('I lose my job on day 30. How do I recover?')
  await p.getByRole('button', { name: 'Ask', exact: true }).click()
  const apply = p.locator('.answer-actions button').filter({ hasText: 'Apply recovery plan' }).first()
  await expect(apply).toBeVisible({ timeout: 90000 })
  await expect(p.locator('.grounding')).toContainText('Grounded')
  const was = await readout(p).innerText()
  await apply.click()
  await expect(p.locator('.answer-actions .applied')).toContainText('Applied')
  await expect(readout(p)).not.toHaveText(was)
  await rail(p, 'Recovery').click()
  await expect(p.locator('.tags .tag.warn')).toContainText('Job loss')
  await expect(p.getByText('Applied interventions')).toBeVisible()
})

test('find a home under a commute limit and move in', async ({ page: p }) => {
  await city(p, '/?city=seattle&panel=home')
  await expect(p.locator('.notice')).toContainText('Synthetic listings')
  const pass = p.locator('.home-count')
  const before = await pass.innerText()
  const limit = p.getByRole('slider', { name: 'Commute to work' })
  await limit.focus()
  for (let i = 0; i < 3; i++) await limit.press('ArrowLeft')
  await expect(limit).toHaveAttribute('aria-valuetext', 'Within 20 min')
  await expect(pass).not.toHaveText(before)
  await expect(p.locator('.your-home')).toBeVisible()
  // why a home ranks where it does
  await p.locator('.homes .home-main').nth(1).click()
  await reveal(p, 'Why this rank')
  await expect(p.locator('.score-parts')).toBeVisible()
  await expect(p.locator('.versus').first()).toContainText(/Ahead of #|Lowest-ranked/)
  const was = await readout(p).innerText()
  await p.locator('.preview-bar').getByRole('button', { name: 'Live here' }).click()
  await expect(readout(p)).not.toHaveText(was)
  await expect(p.locator('.home.current')).toHaveCount(1)
})

test('compare travel means for this home and job', async ({ page: p }) => {
  await city(p, '/?city=seattle&panel=move')
  await expect(p.locator('table.means tbody tr')).toHaveCount(6)
  await p.getByRole('button', { name: 'Bike', exact: true }).click()
  await expect(p.locator('.trip .leg').first()).toContainText('Cycle')
  const was = await readout(p).innerText()
  await p.getByRole('button', { name: 'Travel by bike' }).click()
  await expect(readout(p)).not.toHaveText(was)
})

test('read paychecks, modelled taxes, the reconciled ledger and the uncertainty band', async ({ page: p }) => {
  await city(p, '/?city=seattle&panel=money')
  await reveal(p, /^More$/)
  await expect(p.getByText('Modelled assumptions, not tax advice.')).toBeVisible()
  await expect(p.getByText('Reconciled to the cent')).toBeVisible()
  await expect(p.getByRole('region', { name: 'Paychecks' }).locator('tbody tr').first()).toBeVisible()
  await expect(p.getByText(/Across 64 seasons/)).toBeVisible({ timeout: 30000 })
  await expect(p.locator('.balance .band')).toHaveCount(1)
  await p.getByRole('button', { name: /Show the assumptions table/ }).click()
  await expect(p.getByRole('region', { name: 'Assumptions' }).locator('li').first()).toBeVisible()
  await p.locator('.balance').getByRole('button', { name: 'Table' }).click()
  await expect(p.locator('.balance table tbody tr')).toHaveCount(90)
})

test('run the optimiser, teach it a trade-off and use a plan', async ({ page: p }) => {
  test.setTimeout(150000)
  await city(p, '/?city=seattle&panel=plan')
  await p.getByRole('button', { name: 'Find the Pareto front' }).click()
  await expect(p.locator('.progress')).toBeVisible()
  await expect(p.locator('.pareto svg')).toBeVisible({ timeout: 120000 })
  expect(await p.locator('.front-list li').count()).toBeGreaterThan(1)
  await reveal(p, /^More$/)
  await p.locator('.duel-option').first().click()
  await expect(p.locator('.weights')).toBeVisible()
  const was = await readout(p).innerText()
  const items = p.locator('.front-list button')
  for (let i = 0; i < (await items.count()); i++) {
    await items.nth(i).click()
    if (await p.getByRole('button', { name: 'Use this plan' }).count()) break
  }
  await p.getByRole('button', { name: 'Use this plan' }).click()
  await expect(readout(p)).not.toHaveText(was)
})

test('inject a disruption on any day and apply a recovery plan', async ({ page: p }) => {
  test.setTimeout(120000)
  await city(p, '/?city=seattle&panel=recover')
  await p.getByLabel('What happens').selectOption({ label: 'Job loss' })
  const day = p.getByRole('slider', { name: 'On day' })
  await day.focus()
  for (let i = 0; i < 29; i++) await day.press('ArrowRight')
  await p.getByRole('button', { name: 'Inject on day 30' }).click()
  await expect(p.locator('.tags .tag.warn')).toContainText('Job loss · day 30')
  await p.getByRole('button', { name: 'Find recovery plans' }).click()
  await expect(p.locator('.plans li').first()).toBeVisible({ timeout: 90000 })
  await p.getByRole('button', { name: 'Apply this plan' }).click()
  await reveal(p, 'What it does')
  await expect(p.getByRole('columnheader', { name: 'With recovery' })).toBeVisible()
})

test('ask REACH with the local planner and get a grounded answer', async ({ page: p }) => {
  test.setTimeout(90000)
  await city(p, '/?city=seattle&panel=ask')
  await expect(p.getByText('Rules and templates, no AI model.')).toBeVisible()
  await p.getByRole('button', { name: /A room under \$1,800/ }).click()
  await expect(p.locator('.trace li').first()).toBeVisible()
  await expect(p.locator('.answer')).toBeVisible({ timeout: 60000 })
  await expect(p.locator('.answered-by')).toContainText('Local deterministic planner')
  await expect(p.locator('.grounding')).toContainText('Grounded')
  await expect(p.locator('.trace li.tool').first()).toBeVisible()
  const was = await readout(p).innerText()
  await p.locator('.answer-actions button').first().click()
  await expect(readout(p)).not.toHaveText(was)
})

test('live parallel futures on one clock and add another', async ({ page: p }) => {
  await p.goto('/?view=parallel')
  await expect(p.locator('.viewport-title')).toHaveCount(3, { timeout: 30000 })
  await expect(p.locator('.stage .building')).toHaveCount(0, { timeout: 30000 })
  // B and C are each compared with A, as differences in their column heads
  await expect(p.locator('table.versus thead .delta')).toHaveCount(2)
  await expect(p.locator('table.versus tbody tr').first()).toBeVisible()
  await p.getByLabel('Opportunity').selectOption({ label: 'Seattle · Software engineer' })
  await p.getByRole('button', { name: /Add life D/ }).click()
  await expect(p.locator('.viewport-title')).toHaveCount(4, { timeout: 30000 })
  await p.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(p.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
  await expect(p).toHaveURL(/view=parallel&lives=/)
})

test('from the landing, Parallel lives opens on the lives you made, never on an empty comparison', async ({ page: p }) => {
  test.setTimeout(120000)
  // two lives: one explored in Seattle, one in Dallas, then back on Earth
  await city(p, '/?city=seattle')
  await p.getByRole('button', { name: 'Back to Earth' }).first().click()
  await p.getByRole('tab', { name: 'Dallas' }).click()
  await p.getByRole('button', { name: /^Explore / }).first().click()
  await expect(p.locator('.identity-city')).toHaveText('Dallas')
  await expect(p.locator('.globe-layer')).toHaveAttribute('data-state', 'hidden', { timeout: 40000 })
  await expect(p.locator('.stage .building')).toHaveCount(0, { timeout: 40000 })
  await p.getByRole('button', { name: 'Back to Earth' }).first().click()
  // the landing now offers the comparison; it opens on both lives, not on "Add a second life"
  await p.locator('.landing-nav').getByRole('button', { name: 'Parallel lives' }).click()
  await expect(p.locator('.viewport-title')).toHaveCount(2, { timeout: 40000 })
  await expect(p.locator('.stage .building')).toHaveCount(0, { timeout: 40000 })
  await expect(p.locator('table.versus thead .delta')).toHaveCount(1)
  await expect(p.getByText(/Add (a second life|two lives) to compare/)).toHaveCount(0)
})

test('phone layout works end to end', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  const p = await context.newPage()
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(ORIGIN)
  await expect(p.locator('h1')).toBeVisible()
  await p.goto(ORIGIN + '?city=seattle')
  await expect(p.locator('.stage .building')).toHaveCount(0, { timeout: 30000 })
  // a tab bar of five: four instruments and More, which opens the other four
  for (const name of ['Day', 'Home', 'Money', 'Ask REACH']) await expect(rail(p, name)).toBeInViewport()
  await rail(p, 'More').click()
  for (const name of ['Move', 'Optimise', '90 days', 'Recovery']) await expect(p.getByRole('dialog').getByRole('button', { name, exact: true })).toBeInViewport()
  await p.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await rail(p, 'Money').click()
  await expect(p.locator('.panel')).toBeVisible()
  await reveal(p, /^More$/)
  await expect(p.getByText('Reconciled to the cent')).toBeVisible()
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  expect(errors).toEqual([])
  await context.close()
})

test('without WebGL the globe and the city fall back to 2D maps', async ({ page: p }) => {
  await p.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (type === 'webgl2' || type === 'webgl') return null
      return (original as (...a: unknown[]) => RenderingContext | null).call(this, type, ...rest)
    } as typeof original
  })
  await p.goto('/')
  await expect(p.locator('.flat-globe')).toBeVisible()
  await p.goto('/?city=seattle')
  await expect(p.locator('.flat-map')).toBeVisible({ timeout: 30000 })
  await expect(p.getByText('WebGL 2 is not available here')).toBeVisible()
  await p.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(p.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
})

/** Labels on the world never cover a marker or another label (src/ui/labels.ts places them). */
async function labelOverlaps(p: Page, scope: string) {
  return p.evaluate((scope) => {
    const root = document.querySelector(scope)!
    const shown = (e: Element) => {
      for (let a: Element | null = e; a && a !== root; a = a.parentElement) {
        if ((a as HTMLElement).hidden || getComputedStyle(a).visibility === 'hidden' || getComputedStyle(a).display === 'none') return false
      }
      return true
    }
    const tags = [...root.querySelectorAll('[data-tag]')].filter(shown).map((e) => e.getBoundingClientRect())
    const marks = [...root.querySelectorAll('[data-mark]')].filter(shown).map((e) => e.getBoundingClientRect())
    const hit = (a: DOMRect, b: DOMRect) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5
    let n = 0
    tags.forEach((a, i) => {
      tags.slice(i + 1).forEach((b) => (n += Number(hit(a, b))))
      marks.forEach((m) => (n += Number(hit(a, m))))
    })
    return { tags: tags.length, overlaps: n }
  }, scope)
}

test('labels on the globe and in the city never cover a marker or each other', async ({ page: p }) => {
  test.setTimeout(90000)
  await p.goto('/')
  await expect(p.locator('.pin').first()).toBeVisible()
  // the globe names the city under the pointer or in focus: name each in turn and look for any overlap
  await expect.poll(async () => p.locator('.globe-layer [data-mark]').count(), { timeout: 20000 }).toBeGreaterThan(3)
  for (const name of ['Seattle', 'San Francisco', 'Dallas', 'Chicago', 'New York']) {
    await p.getByRole('tab', { name }).hover()
    await p.waitForTimeout(300)
    const o = await labelOverlaps(p, '.globe-layer')
    expect(o.tags).toBeGreaterThan(0)
    expect(o.overlaps).toBe(0)
  }
  // turn the globe and look again
  const globe = (await p.locator('.globe-layer > canvas').boundingBox())!
  await p.mouse.move(globe.x + globe.width * 0.7, globe.y + globe.height / 2)
  await p.mouse.down()
  await p.mouse.move(globe.x + globe.width * 0.5, globe.y + globe.height / 2, { steps: 6 })
  await p.mouse.up()
  await p.waitForTimeout(800)
  expect((await labelOverlaps(p, '.globe-layer')).overlaps).toBe(0)
  await city(p, '/?city=seattle')
  for (const mark of ['Morning', 'Noon', 'Evening']) {
    await p.getByRole('button', { name: mark, exact: true }).click()
    await p.waitForTimeout(700)
    expect((await labelOverlaps(p, '.world')).overlaps).toBe(0)
  }
})

test('opening and closing a panel moves no control', async ({ page: p }) => {
  await city(p, '/?city=seattle&panel=day')
  const boxes = () =>
    p.evaluate(() =>
      [...document.querySelectorAll('.view-controls button, .tape .play, .tape .day-step button, .strip-actions button, .rail button')].map((e) => {
        const b = e.getBoundingClientRect()
        return [Math.round(b.left), Math.round(b.top)]
      }),
    )
  const open = await boxes()
  await rail(p, 'Day').click()
  await expect(p.locator('.panel')).toHaveCount(0)
  await p.waitForTimeout(400)
  expect(await boxes()).toEqual(open)
  await rail(p, 'Money').click()
  await expect(p.locator('.panel')).toBeVisible()
  await p.waitForTimeout(400)
  expect(await boxes()).toEqual(open)
})

test('on a phone the landing scrolls by touch to an offer, and nothing is wider than the screen', async ({ browser, browserName }) => {
  // Firefox has no mobile emulation; the touch path is what WebKit (iOS Safari) and Chrome on Android take
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, ...(browserName === 'firefox' ? {} : { isMobile: true, hasTouch: true }), deviceScaleFactor: 2 })
  const p = await context.newPage()
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(ORIGIN)
  await expect(p.locator('h1')).toBeVisible()
  expect(await p.evaluate(() => Math.max(document.documentElement.scrollWidth, document.querySelector('.landing')!.scrollWidth))).toBeLessThanOrEqual(390)
  for (const name of ['About the data', 'Build your profile']) {
    const b = (await p.getByRole('button', { name }).boundingBox())!
    expect(b.x).toBeGreaterThanOrEqual(0)
    expect(b.x + b.width).toBeLessThanOrEqual(390)
  }
  const offer = p.getByRole('button', { name: /Explore Software engineer at Cirrus Labs/ })
  // the foot of the landing starts below the fold: reaching it needs a scroll
  const below = p.getByRole('button', { name: 'Start over' })
  await expect(below).not.toBeInViewport({ ratio: 1 })
  // what a thumb lands on, over the globe and over the text, belongs to the scrolling landing, and nothing in
  // between refuses a vertical pan (the cause of the iOS Safari defect: the gesture went to the globe)
  const touchable = await p.evaluate(() =>
    [
      [195, 160],
      [195, 520],
      [380, 300],
    ].map(([x, y]) => {
      const landing = document.querySelector('.landing')!
      let el = document.elementFromPoint(x, y)
      if (!el || !landing.contains(el)) return 'outside the landing at ' + x + ',' + y
      for (; el && el !== landing.parentElement; el = el.parentElement) {
        const t = getComputedStyle(el).touchAction
        if (t === 'none' || t === 'pan-x' || getComputedStyle(el).pointerEvents === 'none') return 'blocked by ' + el.className + ' at ' + x + ',' + y
      }
      const cs = getComputedStyle(landing)
      return /auto|scroll/.test(cs.overflowY) && landing.scrollHeight > landing.clientHeight ? 'ok' : 'landing does not scroll'
    }),
  )
  expect(touchable).toEqual(['ok', 'ok', 'ok'])
  if (browserName === 'chromium') {
    // a real touch swipe, as Chrome on Android does it
    const cdp = await context.newCDPSession(p)
    for (let i = 0; i < 4 && (await below.boundingBox())!.y > 780; i++)
      await cdp.send('Input.synthesizeScrollGesture', { x: 195, y: 600, yDistance: -400, gestureSourceType: 'touch', speed: 1600 })
    await expect(below).toBeInViewport({ ratio: 1 })
  }
  await offer.scrollIntoViewIfNeeded()
  if (browserName === 'firefox') await offer.click()
  else await offer.tap()
  await expect(p.locator('.identity-city')).toHaveText('Seattle', { timeout: 20000 })
  await expect(p.locator('.identity')).toContainText('Software engineer')
  expect(errors).toEqual([])
  await context.close()
})
