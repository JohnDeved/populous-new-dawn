/**
 * A whole match in real pages: one browser window for each player, and between them the real server without
 * a network. The host comes through the main menu, the others by his link. Clicks through the room as players
 * do, lets each of them play as tests/match-bot.ts does, and leads all of them into the next match.
 *
 *     node tests/page/match.ts [--teams 1,1] [--map 80] [--delay 60] [--minutes 3] [--trouble reload|cut|hide]
 *                              [--seconds 10] [--lobby 1] [--watch 1] [--software]
 *
 * --teams is how many play in each team, such as 1,3. --lobby: so many watch from the room on. --delay is the way
 * to the server and back in milliseconds. --trouble happens to the last player in the middle of the match, and lasts
 * --seconds. The graphics card draws, or the times would say nothing; with --software the processor does. --watch: so
 * many come in the middle without a seat, click and press what they can, and see the match to its end. Starts its own
 * page. A picture of each player goes to work/match/.
 */
import { mkdirSync, readFileSync } from 'node:fs'
import { mock } from 'node:test'
import { parseArgs } from 'node:util'
import { gunzipSync } from 'node:zlib'
import type { BrowserContext, Page, WebSocketRoute } from 'playwright-core'
import { createServer } from 'vite'
import type { Reports } from '../../app/developer/report.ts'
import type { Flow } from '../../app/flow.ts'
import type { OwnMenuRow } from '../../app/interface/game-menu/own-row.ts'
import type { Look, Moment, Picture, Room, RoomPlace, Settings } from '../../app/parts.ts'
import { unzip } from '../../app/zip.ts'
import type { Game } from '../../bridge/game.ts'
import type { Match } from '../../bridge/match.ts'
import type { MatchFile } from '../../bridge/match-file.ts'
import {
  IMPROVED,
  MAIN_MENU,
  MENU_OPEN,
  MENUS,
  NETWORK,
  NO_PLACE,
  PAUSED,
  PLAYING,
  RUNS,
} from '../../bridge/situation.ts'
import { openBrowser } from '../../tools/browser.ts'
import { apart, jerk, type Seen } from '../match-looks.ts'
import { tellMatch } from '../original/match-report.ts'
import { shows } from './screens.ts'

/** What main.tsx puts into the page. */
declare const game: Game
declare const picture: Picture
declare const camera: { readonly look: Look }
declare const settings: Settings
declare const flow: Flow
declare const interfaces: { readonly ownRow: OwnMenuRow }
declare const reports: Reports
declare const room: Room & { readonly match: Match | undefined }
/** What `prepare` puts there. */
declare const probe: Probe

interface Probe {
  /** Milliseconds between the pictures, while the bot plays. */
  gaps: number[]
  /** Milliseconds and pictures from the button of the mouse until its order is carried out. */
  answers: [milliseconds: number, pictures: number][]
  hide(on: boolean): void
  /** Notes from now on where the camera is in each picture. */
  look(): void
  looks: Seen[]
  /** Forgets the answers until now. */
  listen(): void
  play(seed: number): Promise<void>
}

const { values } = parseArgs({
  options: {
    teams: { type: 'string', default: '1,1' },
    map: { type: 'string' },
    delay: { type: 'string', default: '60' },
    minutes: { type: 'string', default: '3' },
    trouble: { type: 'string' },
    seconds: { type: 'string', default: '10' },
    lobby: { type: 'string', default: '1' },
    watch: { type: 'string', default: '0' },
    software: { type: 'boolean', default: false },
  },
})
/** So many play in each team. */
const teams = values.teams.split(',').map(Number)
const players = teams.reduce((a, b) => a + b, 0)
const map = Number(values.map ?? { 2: 80, 3: 109 }[players] ?? 120)
const seconds = Number(values.seconds)
const [fromLobby, watching] = [Number(values.lobby), Number(values.watch)]
const { trouble } = values
/** Bytes of a sum, and of an order. */
const [SUM, ORDER] = [8, 15]
/** Rounds of clicks, and where in the panel of a window of 480 lines the tabs and the first button of each lie. */
const CLICKS = 5
const [HUTS, HUT, SPELLS, BLAST] = [
  [17, 97],
  [17, 231],
  [48, 97],
  [48, 447],
] as const
const [SHAMAN, HOLDS_BUILDING] = [7, 7]
/** Row Multiplayer of the main menu. */
const MULTIPLAYER = [320, 239] as const
const FOLDER = 'work/match'
/** What each player may have as he likes. The games have to stay equal all the same. */
const TASTES = [
  { 'stay selected': false, improved: false },
  { 'stay selected': true, improved: true },
]

// Before the server: it asks for lines of its own as soon as it is there
const { Place, answers } = await import('../../server/place.ts')
type Player = ReturnType<InstanceType<typeof Place>['join']>
// Its clock is for tests that turn it. Here time passes by itself
mock.timers.reset()

let bad = 0
function report(good: boolean, text: string, more: unknown = '') {
  if (!good) bad++
  console.log(`${good ? '    ' : 'BAD '}${text} ${more === '' ? '' : JSON.stringify(more)}`)
}

const places = new Map<string, InstanceType<typeof Place>>()
/** Of each turn the sums that the players have sent, by name. */
const sums = new Map<number, Map<string, number>>()
const seen = { orders: 0, differs: 0, refused: [] as string[] }
/** What those who watch have said besides sums. */
const spoken: unknown[] = []

/** The lines of one player. They take their time, but nothing overtakes anything. */
class Net {
  readonly name: string
  /** Until then nothing comes through, and no line is made. */
  private cut = 0
  private readonly lines = new Set<{ dead: boolean }>()
  constructor(name: string) {
    this.name = name
  }
  /** What is open now stays silent for ever, as after a change of the network. */
  break(milliseconds: number) {
    this.cut = Date.now() + milliseconds
    for (const line of this.lines) line.dead = true
  }
  join(route: WebSocketRoute) {
    if (Date.now() < this.cut) return void route.close()
    const line = { dead: false }
    this.lines.add(line)
    const oneWay = () => {
      let last = 0
      return (what: () => void) => {
        last = Math.max(last, Date.now() + Number(values.delay) / 2)
        setTimeout(() => line.dead || what(), last - Date.now())
      }
    }
    const [up, down] = [oneWay(), oneWay()]
    const { pathname, searchParams } = new URL(route.url())
    const code = pathname.split('/').at(-1)!
    let player: Player | undefined
    const bring = (data: string | Uint8Array) => {
      // On a silent line it says that there is a new one
      if (typeof data === 'string' && !line.dead) {
        const { differs, refused } = JSON.parse(data)
        if (differs !== undefined) seen.differs++
        if (refused) seen.refused.push(`${this.name}: ${refused}`)
      }
      down(() => route.send(typeof data === 'string' ? data : Buffer.from(data)))
    }
    up(() => {
      const place = places.get(code) ?? new Place()
      places.set(code, place)
      player = place.join('', Object.fromEntries(searchParams))
      const { socket } = player
      for (const news of socket.got.splice(0))
        bring(news instanceof Uint8Array ? news : JSON.stringify(news))
      socket.heard = bring
      socket.closed = () => down(() => route.close())
      if (socket.readyState !== WebSocket.OPEN) socket.closed()
    })
    route.onMessage(data =>
      up(() => {
        if (player!.socket.readyState !== WebSocket.OPEN) return
        const answer = typeof data === 'string' && answers.get(data)
        if (answer) return down(() => route.send(answer))
        if (!this.name.startsWith('player') && data.length !== SUM) spoken.push(data)
        if (typeof data === 'string') return player!.say(data)
        const bytes = new Uint8Array(data).buffer
        if (bytes.byteLength === ORDER) seen.orders++
        if (bytes.byteLength === SUM) this.count(bytes)
        player!.bytes(bytes)
      })
    )
    route.onClose(() => {
      this.lines.delete(line)
      up(() => {
        delete player!.socket.closed
        player!.gone()
      })
    })
  }
  private count(bytes: ArrayBuffer) {
    const [turn, sum] = new Uint32Array(bytes) as unknown as [number, number]
    sums.set(turn, (sums.get(turn) ?? new Map<string, number>()).set(this.name, sum))
  }
}

/** Runs in the page before anything else. */
function prepare() {
  let hidden = false
  /** The picture that is made now. */
  let [number, time] = [0, 0]
  let pressed: { at: number; picture: number } | undefined
  let [listens, notes] = [false, false]
  const held: FrameRequestCallback[] = []
  const [ask, later] = [requestAnimationFrame, setTimeout]
  // As in a hidden page: no pictures, and timers once a second at most
  globalThis.requestAnimationFrame = callback =>
    ask(now => {
      if (now !== time) number++
      time = now
      if (hidden) held.push(callback)
      else callback(now)
    })
  globalThis.setTimeout = ((what: () => void, milliseconds = 0, ...more: unknown[]) =>
    later(what, hidden ? Math.max(milliseconds, 1000) : milliseconds, ...more)) as never
  Object.defineProperties(document, {
    hidden: { get: () => hidden },
    visibilityState: { get: () => (hidden ? 'hidden' : 'visible') },
  })

  const own: Probe = {
    gaps: [],
    answers: [],
    looks: [],
    look() {
      own.looks = []
      if (notes) return
      notes = true
      const { turn, draw } = room
      let shown = 0
      Object.assign(room, {
        turn() {
          shown = room.match?.turn ?? 0
          turn!()
        },
        draw(moment: Moment) {
          draw!(moment)
          if (shown) own.looks.push({ ...camera.look, time: shown - 1 + moment.turnPart })
        },
      })
    },
    hide(on) {
      hidden = on
      document.dispatchEvent(new Event('visibilitychange'))
      for (const callback of held.splice(0)) requestAnimationFrame(callback)
    },
    listen() {
      pressed = undefined
      own.answers = []
      if (listens) return
      listens = true
      game.mod('probe').hook('process_tribe_cmd', {
        before({ args: [tribe] }) {
          if (tribe !== game.player.address) return
          if (pressed) own.answers.push([performance.now() - pressed.at, number - pressed.picture])
          pressed = undefined
        },
      })
    },
    async play(seed) {
      const { Bot } = (await import(
        '/tests/match-bot.ts' as string
      )) as typeof import('../match-bot.ts')
      const bot = new Bot(game, seed)
      const tick = game.tick.bind(game)
      game.tick = given => {
        const { match } = room
        if (!match || match.behind || match.out[match.plan.seat]) return tick(given)
        bot.point()
        tick({
          ...given,
          controls() {
            given?.controls?.()
            bot.use()
            if (given?.turn) bot.think()
            game.hurryOrder()
          },
        })
      }
      let last = performance.now()
      const next = (now: number) => {
        own.gaps.push(now - last)
        last = now
        requestAnimationFrame(next)
      }
      requestAnimationFrame(next)
    },
  }
  Object.assign(globalThis, { probe: own })

  addEventListener('pointerup', () => (pressed = { at: performance.now(), picture: number }), true)
}

mkdirSync(FOLDER, { recursive: true })
// Without watching, or a change of a file would load the page again
const vite = await createServer({
  server: { port: 0, hmr: false, watch: null },
  logLevel: 'error',
})
await vite.listen()
const root = vite.resolvedUrls!.local[0]!
const browser = await openBrowser(!values.software)

interface Seat {
  net: Net
  context: BrowserContext
  page: Page
}
/** A window with its own storage, so nobody shares his secret id. Without a link he makes the room. */
async function open(who: number, link?: string, role = 'player'): Promise<Seat> {
  const context = await browser.newContext({ viewport: { width: 640, height: 480 } })
  const net = new Net(`${role} ${who}`)
  await context.routeWebSocket(/match\.stonehead\.app/, route => net.join(route))
  await context.addInitScript(prepare)
  const page = await context.newPage()
  page.on('pageerror', error => report(false, `${net.name}: ${error.message}`))
  page.on('console', message => {
    if (message.type() === 'error') report(false, `${net.name}: ${message.text()}`)
  })
  await page.goto(link ?? root)
  if (!link) {
    // Any key ends the title page
    await shows(page, MENUS)
    await page.keyboard.press('Shift')
    await shows(page, MENUS, MAIN_MENU)
    await page.mouse.click(...MULTIPLAYER)
    await press(page, /^create/i)
  }
  await until(page, () => room.state !== 'none')
  // The match runs already
  if (role === 'watcher') return { net, context, page }
  await until(page, () => room.state === 'waits')
  await page.evaluate(
    ([name, taste]) => {
      room.name(name)
      for (const [key, value] of Object.entries(taste)) settings.set(key, value)
    },
    [net.name, TASTES[who % TASTES.length]!] as const
  )
  return { net, context, page }
}
const until = (page: Page, what: () => boolean, timeout = 60_000) =>
  page.waitForFunction(
    `'room' in globalThis && globalThis.room !== undefined && (${String(what)})()`,
    undefined,
    { timeout, polling: 50 }
  )
const leave = (page: Page) => page.evaluate(() => room.leave())
const press = (page: Page, name: RegExp) => page.getByRole('button', { name }).click()
const plays = () => room.state === 'plays' && Boolean(room.match) && room.match!.behind === 0
/** He stays a little behind the server. */
const watchesNow = () =>
  room.state === 'plays' && room.watches && room.match!.closed > 0 && room.match!.behind < 12
/** Milliseconds from now until it is so. */
async function took(page: Page, what: () => boolean) {
  const at = performance.now()
  await until(page, what)
  return Math.round(performance.now() - at)
}
const wait = (milliseconds: number) => new Promise(done => setTimeout(done, milliseconds))
/** The page stands still for so long, and gets all that is done meanwhile at once. */
async function whileItStands(page: Page, milliseconds: number, act: () => Promise<unknown>) {
  const stands = page.evaluate(length => {
    for (const at = performance.now(); performance.now() < at + length;);
  }, milliseconds)
  await wait(100)
  await act()
  await stands
}
/** Of a hundred numbers the one that only one is above. */
const most = (all: number[]) =>
  Math.round(all.toSorted((a, b) => a - b)[~~(all.length * 0.99)] ?? 0)

const seats = [await open(0)]
const host = seats[0]!.page
await until(host, () => room.options.map > 0)
const link = await host.evaluate(() => room.link)
const nth = await host.evaluate(number => room.maps.findIndex(one => one.map === number), map)
const typed = host.locator('.pop-chat input')
await typed.fill('Half a line')
await press(host, /^change$/i)
await host.locator('.pop-maps button').nth(nth).click()
await host.waitForFunction(`room.options.map === ${map}`)
report((await typed.inputValue()) === 'Half a line', 'the line of the chat waits behind the maps')
// The last line stays in sight when the window gets another size
const sizes = [{ width: 1280, height: 720 }, host.viewportSize()!]
for (let i = 0; i < 12; i++) await typed.press('Enter').then(() => typed.fill(`Line ${i}`))
await typed.fill('')
for (const size of sizes) {
  await host.setViewportSize(size)
  await wait(500)
  const hidden = await host.locator('.pop-chat .pop-list > div').evaluate(pane => {
    return Math.round(pane.scrollHeight - pane.clientHeight - pane.scrollTop)
  })
  report(Math.abs(hidden) < 2, `pixels below the chat at ${size.width} by ${size.height}:`, hidden)
}
/** A button that has just come to another place takes no click, see app/windows/match/calm.tsx. */
const CALM = 500
const box = (page: Page, team: number) => page.locator('.pop-box').nth(team)
const rowOf = (name: string) => host.locator('.pop-card', { hasText: name })
/** By the free place in the box, or on a full map by the menu at somebody's name. */
async function join(page: Page, team: number) {
  await wait(CALM)
  const hasRoom = await page.evaluate(
    number => room.seats.filter(Boolean).length < number,
    { 80: 2, 109: 3 }[map] ?? 4
  )
  if (hasRoom) return box(page, team).getByText('+ Play here').click()
  await box(page, team).locator('.pop-choices > button').first().click()
  await page.getByText(/^join /i).click()
}
/** The host moves a guest, so another button comes under his hand. A click at once does nothing, and later it does. */
async function lateHand({ page, net }: Seat) {
  const own = '.pop-box .pop-name button'
  const pressed = page.evaluate(async button => {
    await new Promise<void>(done => {
      new MutationObserver((_, watch) => {
        if (!document.querySelector(button)) return
        watch.disconnect()
        done()
      }).observe(document.body, { childList: true, subtree: true })
    })
    // The mouse of the browser driver can be too slow for this
    const given = { bubbles: true, detail: 1 }
    const found = document.querySelector(button)!
    found.dispatchEvent(new PointerEvent('pointerdown', given))
    found.dispatchEvent(new MouseEvent('click', given))
    await new Promise(done => setTimeout(done, 50))
    return !document.querySelector(button)
  }, own)
  const move = (place: RoomPlace) =>
    host.evaluate(
      ([name, to]) => room.move(to, room.watchers.find(one => one.name === name)?.who ?? 1),
      [net.name, place] as const
    )
  await move({ team: -1 })
  const early = await pressed
  report(!early, 'a button that has just come takes no click')
  // Out of the field that must not be there
  if (early) await page.keyboard.press('Enter')
  await wait(CALM)
  await page.locator(own).click()
  const later = await page.locator('.pop-box .pop-name input').count()
  await page.keyboard.press('Enter')
  report(later === 1, '  and a moment later it does')
  await move({ watch: true })
  await until(page, () => room.you > 3)
}
const lobby: Seat[] = []
while (lobby.length < fromLobby) {
  const one = await open(lobby.length, link, 'guest')
  lobby.push(one)
  const { page, net } = one
  // He has got a place, but only wants to watch
  await wait(CALM)
  await press(page, /^watch$/i)
  await until(page, () => room.you > 3)
  if (lobby.length === 1) await lateHand(one)
  // While he types his name, the host, who is alone in his team, drags him into a new one and back
  const card = rowOf(net.name)
  await wait(CALM)
  await page.locator('.pop-watcher .pop-name button').click()
  await page.keyboard.type('Sir ')
  await card.dragTo(box(host, 1))
  await until(page, () => room.you < 4)
  await page.keyboard.type(`${net.name} `)
  await card.dragTo(host.locator('.pop-watching'))
  await until(page, () => room.you > 3)
  await page.keyboard.type('the')
  await page.keyboard.press('Enter')
  await host.locator('.pop-watcher', { hasText: `Sir ${net.name} the` }).waitFor()
  // A reload leads back there
  await page.reload()
  await until(page, () => room.state === 'waits' && room.you > 3)
}
/** Each goes into his team, but the host drags the third one there. */
for (const [team, size] of teams.entries())
  for (let i = 0; i < size; i++) {
    if (team || i) seats.push(await open(seats.length, link))
    const { page, net } = seats.at(-1)!
    if (i === 1) await join(page, team)
    if (i === 2) await rowOf(net.name).dragTo(box(host, team))
    if (i) await box(host, team).getByText(net.name).waitFor()
  }
/** All see the same teams and the same people who watch. */
const placed = `JSON.stringify(room.teams.map(all => all.length)) === '${JSON.stringify(teams)}' &&
  room.watchers.length === ${fromLobby}`
/** All others are ready, and the host starts. */
async function start(name: string) {
  for (const { page } of [...seats, ...lobby]) await page.waitForFunction(placed)
  const hosts = await Promise.all(
    seats.map(({ page }) => page.evaluate(() => room.you === room.host))
  )
  for (const [who, { page }] of seats.entries()) {
    await until(page, () => room.loaded)
    if (!hosts[who]) await press(page, /^ready/i)
  }
  const { page } = seats[hosts.indexOf(true)]!
  await until(page, () => !room.missing)
  await page.screenshot({ path: `${FOLDER}/${name}.png` })
  await lobby[0]?.page.screenshot({ path: `${FOLDER}/${name}-guest.png` })
  // The last one is still writing when the match begins. None of these keys does anything there, and the report must
  // not have them
  const { page: writer } = seats.at(-1)!
  await writer.click('.pop-chat input')
  const writes = writer.keyboard.type('yyyyyyyyyyyyyyyy', { delay: 150 })
  await press(page, /^start/i)
  const starts = await Promise.all([
    ...seats.map(({ page: one }) => took(one, plays)),
    ...lobby.map(({ page: one }) => took(one, watchesNow)),
  ])
  report(true, 'milliseconds from Start to the match', starts)
  await writes
}
await start('room')
spoken.length = 0

// Real clicks, one player after the other, and not while the camera flies to the Shaman
await until(host, () => room.match!.turn > 36)
for (const { net, page } of seats) {
  const click = async ([x, y]: readonly [number, number]) => {
    await page.mouse.move(x, y)
    // The page finds out what is there
    await wait(150)
    await page.evaluate(() => probe.listen())
    await page.mouse.down()
    await wait(40)
    await page.mouse.up()
    // No multiple of a turn or a picture
    await wait(107)
    return page.evaluate(() => probe.answers)
  }
  const shaman = () =>
    page.evaluate(model => {
      let found: [number, number] = [0, 0]
      game.each(person => {
        if (person.model !== model || person.tribe !== game.globals.player_tribe) return
        const foot = picture.project(person.x, person.y, person.height)
        const unit = innerHeight / 480
        if (foot) found = [foot.x * unit, (foot.y - 8) * unit]
      }, 1)
      return found
    }, SHAMAN)
  /** Where the building in hand can stand. Some start places have only slopes in view. */
  async function free(): Promise<[number, number] | undefined> {
    for (let y = 440; y > 130; y -= 35)
      for (let x = 120; x < 630; x += 50) {
        await page.mouse.move(x, y)
        await wait(60)
        const fits = await page.evaluate(
          ([tool, bit]) =>
            game.globals.pointer_tool === tool && !(game.globals.session_flags & bit),
          [HOLDS_BUILDING, NO_PLACE] as const
        )
        if (fits) return [x, y]
      }
    return undefined
  }
  const given: Record<string, [number, number][][]> = { select: [], send: [], build: [], cast: [] }
  for (let i = 0; i < CLICKS; i++) {
    given.select!.push(await click(await shaman()))
    given.send!.push(await click([300 + 40 * i, 400]))
  }
  await click(HUTS)
  await click(HUT)
  const place = await free()
  if (place) given.build!.push(await click(place))
  await click(SPELLS)
  await click(BLAST)
  given.cast!.push(await click([420, 380]))
  for (const [what, all] of Object.entries(given)) {
    const good = all.every(one => one.length === 1 && one[0]![1] === 1)
    const milliseconds = all.map(one => one.map(([time]) => Math.round(time)))
    report(good, `${net.name}: ${what} is in the first picture, after milliseconds`, milliseconds)
  }
  // Two clicks before the page gets round to them, and his people stay selected. Last, because after that the picture is
  // late for some seconds, and an order waits for its turn
  if (await page.evaluate(() => settings.get('stay selected'))) {
    await click(await shaman())
    const { mouse } = page
    const hand = () => [300, 420].flatMap(x => [mouse.move(x, 400), mouse.down(), mouse.up()])
    await whileItStands(page, 700, () => Promise.all(hand()))
  }
}

// Whoever stops the game for all can say why
{
  const isPaused = () =>
    host.waitForFunction(bit => game.globals.session_flags & bit, PAUSED, { timeout: 5000 })
  await host.keyboard.press('p')
  await isPaused()
  await host.keyboard.press('m')
  const field = host.locator('.pop-talk input:focus')
  const opens = await field.waitFor({ timeout: 2000 }).then(
    () => true,
    () => false
  )
  report(opens, 'the chat opens while the game is paused')
  await host.keyboard.type('back in a minute')
  await host.keyboard.press('Enter')
  const { page } = seats.at(-1)!
  await page.getByText('back in a minute').waitFor({ timeout: 5000 })
  await host.keyboard.press('p')
  await host.waitForFunction(bit => !(game.globals.session_flags & bit), PAUSED, { timeout: 5000 })
}

// What a team says and shows among itself, and the others do not get
const team = teams.findIndex(size => size > 1)
if (team >= 0) {
  const from = teams.slice(0, team).reduce((sum, size) => sum + size, 0)
  const [one, two] = seats.slice(from, from + 2).map(({ page }) => page) as [Page, Page]
  const others = seats.filter((_, i) => i < from || i >= from + teams[team]!)
  await one.keyboard.press('k')
  await one.locator('.pop-chat input').waitFor({ timeout: 2000 })
  // The key that opens it is no letter of the text
  await one.keyboard.type('come here')
  await one.keyboard.press('Enter')
  await two.getByText('come here').waitFor({ timeout: 5000 })
  await one.mouse.move(420, 250)
  await wait(150)
  await one.keyboard.press('o')
  const ring = '.pop-beacon > b'
  await two.locator('.pop-beacon').waitFor({ state: 'attached', timeout: 5000 })
  const tabs = (page: Page) => page.evaluate(() => game.globals.message_count)
  report((await tabs(two)) === 1 && (await tabs(one)) === 0, 'only the ally has a tab for it')
  await one.locator(ring).waitFor({ timeout: 5000 })
  const at = (await one.locator(ring).boundingBox())!
  const foot = [at.x + at.width / 2, at.y] as const
  report(Math.hypot(foot[0] - 420, foot[1] - 250) < 12, 'the name is where he points', foot)
  for (const [i, page] of [one, two].entries())
    await page.screenshot({ path: `${FOLDER}/beacon-${i}.png` })
  const heard = await Promise.all(
    others.map(
      async ({ page }) =>
        (await page.getByText('come here').count()) + (await page.locator('.pop-beacon').count())
    )
  )
  report(
    heard.every(many => many === 0),
    'only his team reads and sees it',
    heard
  )
  await wait(10_500)
  report((await two.locator('.pop-beacon').count()) === 0, 'and it goes by itself')
  // The last ally leaves while he types: then nobody reads it
  await one.keyboard.press('k')
  await one.locator('.pop-chat input').waitFor({ timeout: 2000 })
  await one.keyboard.type('from the left')
  await one.evaluate(() => {
    Object.defineProperty(room, 'allies', { configurable: true, get: () => [] })
    room.types('')
  })
  await one.keyboard.press('Enter')
  await one.getByText('from the left').waitFor({ timeout: 5000 })
  await wait(300)
  const leaks = await Promise.all(others.map(({ page }) => page.getByText('from the left').count()))
  report(!leaks.some(Boolean), 'a line for the team stays one when nobody is left', leaks)
  // A far place has no name on other land
  const far = await one.evaluate(() => {
    const wrong: unknown[] = []
    const { camera_x, camera_y } = game.player
    for (let i = 1; i < 16; i++)
      for (let k = 0; k < 16; k++) {
        const [x, y] = [(camera_x + i * 4096) & 0xffff, (camera_y + k * 4096) & 0xffff]
        const spot = picture.project(x, y, game.engine.call('calc_point_height', x, y))
        const ground = spot && picture.pick(spot.x, spot.y).ground
        if (ground && Math.hypot(((ground.x - x) << 16) >> 16, ((ground.y - y) << 16) >> 16) > 5120)
          wrong.push([x, y])
      }
    return wrong as [number, number][]
  })
  const rings = []
  for (const [x, y] of far.slice(0, 3)) {
    await two.evaluate(([x1, y1]) => room.show(x1, y1), [x, y] as const)
    await wait(1200)
    rings.push((await one.locator(`${ring}:visible`).count()) > 0)
  }
  report(!rings.includes(true), `no name on wrong land, of ${far.length} such places`, rings)
}

for (const [who, { page }] of seats.entries())
  await page.evaluate(seed => probe.play(seed), 5 + 17 * who)
const end = Date.now() + Number(values.minutes) * 60_000
if (trouble) {
  await wait((end - Date.now()) / 2)
  const { net, page } = seats.at(-1)!
  if (trouble === 'reload') {
    const at = performance.now()
    await page.reload()
    await until(page, plays)
    report(true, 'milliseconds until he plays again', Math.round(performance.now() - at))
    await page.evaluate(() => probe.play(99))
  } else {
    if (trouble === 'cut') net.break(seconds * 1000)
    else await page.evaluate(() => probe.hide(true))
    await wait(seconds * 1000)
    const [notice, { turn, closed }] = await page.evaluate(
      () => [room.notice, { turn: room.match!.turn, closed: room.match!.closed }] as const
    )
    report(true, `${trouble} for ${seconds} s. He reads "${notice ?? ''}", turns:`, [turn, closed])
    if (trouble === 'hide') await page.evaluate(() => probe.hide(false))
    const at = performance.now()
    // What he knows of the match goes on, and nothing is missing
    while ((await page.evaluate(() => (room.notice ? 0 : room.match!.closed))) <= closed)
      if (performance.now() - at > 30_000) break
      else await wait(50)
    await until(page, plays)
    const milliseconds = Math.round(performance.now() - at)
    // The last tries come five seconds after each other
    report(milliseconds < 8000, 'milliseconds until all is as before', milliseconds)
  }
}
/** Real hands of somebody who watches: everywhere, with every key but those that lead out of the match. */
async function meddle({ net, page }: Seat) {
  await until(page, watchesNow)
  const after = await page.evaluate(() => Math.round(performance.now()))
  report(true, `${net.name}: milliseconds from the link until he watches`, after)
  const eyes = () => page.evaluate(() => [room.eyes, game.globals.player_tribe])
  const [before] = await eyes()
  const sees = `game.globals.player_tribe !== ${before} && room.eyes === game.globals.player_tribe`
  await page.keyboard.press('Tab')
  await page.waitForFunction(sees, undefined, { timeout: 5000 })
  await press(page, new RegExp(`^player ${before}`, 'i'))
  await page.waitForFunction(`!(${sees})`, undefined, { timeout: 5000 })
  await press(page, /^free$/i)
  await page.waitForFunction('!game.showsPanel && room.eyes === undefined', undefined, {
    timeout: 5000,
  })
  await page.keyboard.press('Tab')
  await page.waitForFunction('game.showsPanel', undefined, { timeout: 5000 })
  for (let i = 0; i < 60; i++) {
    await page.mouse.move(5 + ((i * 97) % 630), 30 + ((i * 61) % 445))
    const button = i % 5 === 4 ? 'right' : 'left'
    await page.mouse.down({ button })
    if (i % 3 === 0) await page.mouse.move(320, 300)
    await page.mouse.up({ button })
    // P would pause, M write, and the digits take spells
    await page.keyboard.press('pmbngchl1234567890'[i % 18]!)
    if (i % 10 === 0) await page.keyboard.press('Tab')
  }
  report(!(await page.locator('.pop-talk input').count()), '  he has no field for the chat')
}
/** With the eyes of the first player he sees what that one sees, at the same time of the match, whatever look both have. */
async function follow({ net, page }: Seat) {
  await press(page, /^player 0/i)
  const [small, large] = [host.viewportSize()!, { width: 1000, height: 600 }]
  for (const [name, his, own, size] of [
    ['same', 'off', 'off', small],
    ['large', 'off', 'high', large],
    ['far', 'high', 'off', small],
  ] as const) {
    await page.setViewportSize(size)
    for (const [one, look] of [
      [host, his],
      [page, own],
    ] as const)
      await one.evaluate(hd => settings.set('2d-hd', hd), look)
    // The old look stays until the new one is made
    await wait(500)
    for (const one of [host, page]) await one.evaluate('picture.settled')
    await wait(2000)
    for (const one of [host, page]) await one.evaluate(() => probe.look())
    // He ends where he was, but looks another way
    for (const key of ['q', 'ArrowUp', 'ArrowDown']) {
      await host.keyboard.down(key)
      await wait(700)
      await host.keyboard.up(key)
      await host.mouse.wheel(0, key === 'ArrowUp' ? -200 : 100)
      await wait(400)
    }
    // Then the world stands in the same turn for both
    await host.keyboard.press('p')
    for (const one of [host, page])
      await one.waitForFunction(bit => game.globals.session_flags & bit, PAUSED, { timeout: 5000 })
    await wait(1500)
    const looks = [host, page].map(one => one.evaluate(() => probe.looks))
    const [player, watcher] = (await Promise.all(looks)) as [Seen[], Seen[]]
    await host.screenshot({ path: `${FOLDER}/eyes-${name}-player.png` })
    await page.screenshot({ path: `${FOLDER}/eyes-${name}-watcher.png` })
    await host.keyboard.press('p')
    const { most: far, many } = apart(player, watcher)
    report(
      many > 100 && far.place < 1 && far.angle < 5 && far.zoom < (name === 'far' ? 1 : 0.2),
      `${net.name} sees what player 0 sees, ${name}. Cells, degrees and zoom between them:`,
      { ...far, many, jerks: [player, watcher].map(jerk) }
    )
  }
  for (const one of [host, page]) await one.evaluate(() => settings.set('2d-hd', 'off'))
}
const watchers: Seat[] = []
if (watching) {
  if (!trouble) await wait((end - Date.now()) / 2)
  while (watchers.length < watching) watchers.push(await open(watchers.length, link, 'watcher'))
  for (const one of watchers) await meddle(one)
  for (const one of watchers) await follow(one)
  await until(host, () => room.talk.some(({ text }) => text.endsWith('is watching')), 5000)
  report(true, 'the players read of it')
}
await wait(end - Date.now())

for (const { net, page } of seats) {
  const [gaps, state, people] = await page.evaluate(() => {
    const { match, state: at, result } = room
    const count = game.state.tribe_count
    return [
      probe.gaps,
      { at, result, turn: match?.turn, behind: match?.behind, trip: room.trip },
      Array.from({ length: count }, (_, tribe) => game.tribe(tribe).people_count),
    ] as const
  })
  await page.screenshot({ path: `${FOLDER}/${net.name.replace(' ', '-')}.png` })
  report(state.at === 'plays' && !state.behind, `${net.name}:`, { ...state, people })
  const middle = Math.round(gaps.toSorted((a, b) => a - b)[gaps.length >> 1] ?? 0)
  report(true, `  milliseconds between pictures: ${middle}, 99 of 100 below ${most(gaps)}, most`, [
    Math.round(gaps.reduce((a, b) => Math.max(a, b), 0)),
  ])
}
const whole = [...sums.values()].filter(all => all.size === players + fromLobby + watching)
const unequal = [...sums].filter(([, all]) => new Set(all.values()).size > 1).map(([turn]) => turn)
report(
  whole.length > 0 && !unequal.length,
  `${whole.length} times the sums of all, unequal`,
  unequal
)
report(!seen.differs && !seen.refused.length, `${seen.orders} orders`, seen)

if (watching + fromLobby) report(!spoken.length, 'those who watch have only sent sums', spoken)

/** With the mouse, on our row in the menu over the game. */
async function openByMouse(page: Page) {
  await page.keyboard.press('Escape')
  await page.waitForFunction(bit => (game.globals.level_flags_1 & bit) !== 0, MENU_OPEN)
  const place = await page.waitForFunction(() => {
    for (let y = 0; y < 480; y++) if (interfaces.ownRow.holds(320, y)) return y + 5
    return undefined
  })
  await page.mouse.move(320, (await place.jsonValue())!)
  await wait(150)
  await page.mouse.down()
  await page.mouse.up()
}
/** As from a quick hand, before the page has done anything. */
async function typeAhead(page: Page, letters: string) {
  const line = await page.context().newCDPSession(page)
  const keys = () =>
    [...letters].flatMap(key =>
      (['keyDown', 'keyUp'] as const).map(type =>
        line.send('Input.dispatchKeyEvent', {
          type,
          key,
          code: `Key${key.toUpperCase()}`,
          windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0),
        })
      )
    )
  await whileItStands(page, 2700, () => Promise.all(keys()))
}

/** Opens the window for a report and takes the file. */
async function reportOf({ net, page }: Seat, words = '') {
  const isOn = await page.evaluate(() => room.state === 'plays')
  if (isOn) await openByMouse(page)
  else await page.evaluate(() => reports.open())
  await page.waitForSelector('.pop-window textarea')
  await page.click('.pop-window textarea')
  await page.keyboard.type(words)
  const name = `${FOLDER}/${net.name.replace(' ', '-')}-report`
  await page.screenshot({ path: `${name}.png` })
  const download = page.waitForEvent('download')
  await press(page, /^save the report/i)
  await (await download).saveAs(`${name}.zip`)
  await page.keyboard.press('Escape')
  // The menu over the game goes too
  if (isOn) await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.querySelector('.pop-window textarea'))
  const files = await unzip(new Uint8Array(readFileSync(`${name}.zip`)))
  const packed = files.get('match.json.gz')
  const text = packed ? gunzipSync(packed).toString() : ''
  return { files, text, file: packed && (JSON.parse(text) as MatchFile) }
}

// The report of a player has the whole match in it, and what he saw of it
{
  const seat = seats.at(-1)!
  const { net, page } = seat
  await typeAhead(page, 'mzebra')
  await page.locator('.pop-talk input:focus').waitFor({ timeout: 2000 })
  await page.keyboard.type('zebra')
  await page.keyboard.press('Enter')
  await page.locator('.pop-talk input').waitFor({ state: 'detached' })
  const { files, text, file } = await reportOf(seat, 'quiz')
  report(Boolean(file) && !files.has('recording.gz'), 'the report has', [...files.keys()])
  const { from, ways, corrections, presses, sums: sent, troubles } = file!.seen!
  const told = JSON.parse(Buffer.from(files.get('report.json')!).toString())
  report(told.kind === 'match' && told.words === 'quiz', 'it is about multiplayer')
  const { lines, different } = await tellMatch(file!, told)
  report(!different && sent.length > 0, 'the match plays the same in Node', lines)
  report(
    sent.every(([turn, sum]) => sums.get(turn)?.get(net.name) === sum),
    `${corrections.length} corrections, and the sums that he has sent: ${sent.length}`
  )
  const waits = { cut: 'line', hide: 'hidden' }[trouble!]
  const broke = troubles.find(({ what }) => what === waits)
  if (waits)
    report(
      Boolean(broke) && Math.abs(broke!.ms! / 1000 - seconds) < 8,
      `the log has the ${trouble}, milliseconds`,
      broke
    )
  if (trouble === 'reload')
    report(from > 0, 'after the reload it knows what he saw from turn', from)
  else {
    const clicks = presses.filter(
      ({ place, onPage, onWorld, heard, hand }) => place && !onPage && hand && (onWorld || !heard)
    )
    const answered = clicks.filter(({ orders }) => orders)
    report(clicks.length > CLICKS && answered.length === clicks.length, 'clicks with an order', [
      answered.length,
      clicks.length,
    ])
    report(ways.length > 30, 'seconds with the way to the server', ways.length)
  }
  report(
    presses.findLast(({ what }) => what === 'left')?.onPage === true,
    'the click on our row is none in the match'
  )
  // What he has typed and what is secret stays with him
  const secret = await page.evaluate(() => [
    room.options.next,
    ...Object.entries(JSON.parse(localStorage.getItem('match')!) as Record<string, string>).flat(),
  ])
  const all = [text, ...[...files].map(([, content]) => Buffer.from(content).toString('latin1'))]
  const leaked = presses.filter(({ what }) => /^(Key[^KMO]|Enter)/.test(what))
  report(
    !leaked.length && !all.some(part => [...secret, 'zebra'].some(one => part.includes(one))),
    'nothing secret is in it, and no key of the chat',
    leaked
  )
}

// One team gives up. All read who has won, and play again in the same teams, or watch again
{
  const [losers, winners] = [seats.slice(0, teams[0]), seats.slice(teams[0])]
  if (teams.length > 2) for (const { page } of winners.splice(teams[1]!)) await leave(page)
  for (const { page } of losers) await leave(page)
  for (const { net, page } of winners) {
    await until(page, () => room.result === 'won')
    await leave(page)
    await page.getByText('You have won').waitFor({ timeout: 5000 })
    await page.screenshot({ path: `${FOLDER}/${net.name.replace(' ', '-')}-end.png` })
  }
  const names = winners.map(({ net }) => net.name)
  const words = names.length > 1 ? 'have won' : 'has won'
  const all = [...lobby, ...watchers]
  for (const { net, page } of all) {
    await until(page, () => room.state === 'ended')
    const text = await page.locator('.pop-match h1').textContent()
    report(names.every(name => text!.includes(name)) && text!.endsWith(words), net.name, text)
    await page.screenshot({ path: `${FOLDER}/${net.name.replace(' ', '-')}-end.png` })
  }
  const { file } = await reportOf(seats.at(-1)!)
  report(Boolean(file?.seen?.sums.length), 'back in the room the report still has the match')
  // Whoever has come in the middle goes, and the others are as before
  for (const { context } of watchers) await context.close()
  for (const { page } of [...seats, ...lobby]) {
    await press(page, /^play again/i)
    await until(page, () => room.state === 'waits')
  }
  await start('room-again')
  report(true, 'all are in the next match, in the same teams')
}

// Whoever leaves is in the main menu, and has his own game again
for (const { net, page } of seats) {
  await page.evaluate(() => room.state === 'plays' && room.leave())
  await until(page, () => room.state === 'ended')
  await press(page, /^leave/i)
  await press(page, /^back/i)
  await shows(page, MENUS, MAIN_MENU)
  report(page.url() === root, `${net.name} is in the main menu, address`, page.url())
  const [flags, improved, own, saves] = await page.evaluate(
    async ([screen, runs]) => {
      await flow.play(1)
      const { globals } = game
      while (globals.interface_state !== screen || globals.interface_state_3 !== runs)
        await new Promise(done => requestAnimationFrame(done))
      const { canSave } = (await import(
        '/bridge/save.ts' as string
      )) as typeof import('../../bridge/save.ts')
      return [
        globals.session_flags,
        globals.session_flags_2,
        settings.get('improved'),
        canSave(game),
      ] as const
    },
    [PLAYING, RUNS] as const
  )
  const right = !(flags & NETWORK) && Boolean(improved & IMPROVED) === own && saves
  report(right, `${net.name} plays mission 1, improved ${own}, saves ${saves}`)
}
// There is no such room, and the window says so
{
  const { page } = seats.at(-1)!
  await page.goto(`${root}?match=abcdefghjkmn`)
  await until(page, () => Boolean(room.notice))
  const says = await page
    .getByText('This game does not exist any more.')
    .waitFor({ timeout: 5000 })
    .then(
      () => true,
      () => false
    )
  report(says, 'a link to a room that is gone says so')
}
await browser.close()
await vite.close()
console.log(bad ? `BAD ${bad} times` : 'All good')
process.exit(bad ? 1 : 0)
