/** Says what is in the report of a player about a match, for replay.ts: what happened, and what he saw of it. */
import { gameVersion } from '../../bridge/built.ts'
import type { Match } from '../../bridge/match.ts'
import type { MatchFile } from '../../bridge/match-file.ts'
import { type Correction, type Press, sizeOf, type Trouble } from '../../bridge/match-log.ts'
import { ALLOWED, mayGive } from '../../bridge/match-orders.ts'
import { sumOf } from '../../bridge/match-sum.ts'
import {
  BUILDING_IN_HAND,
  HOLDS_ORDER,
  HOLDS_PERSON,
  SELECTED,
  SPELL_IN_HAND,
} from '../../bridge/situation.ts'
import { again, booted } from '../match-play.ts'

const TRIBES = ['Blue', 'Red', 'Yellow', 'Green']
const PEOPLE = ['', 'Wildman', 'Brave', 'Warrior', 'Preacher', 'Spy', 'Firewarrior', 'Shaman']
const SPELLS =
  'Burn,Blast,Lightning,Tornado,Swarm,Invisibility,Hypnotise,Firestorm,Ghost Army,Erode,Swamp,Land Bridge,Angel of Death,Earthquake,Flatten,Volcano,Convert,Armageddon,Magical Shield,Bloodlust,Teleport'.split(
    ','
  )
const TROUBLES: Record<Trouble['what'], string> = {
  line: 'the line to the server was gone',
  waits: 'the picture stood still, because nothing came from the server',
  behind: 'the picture stood still until the match had caught up',
  hidden: 'the page was hidden',
  stood: 'the page stood still, because it or the computer was busy',
}
/** With one of these in hand a click on the world is an order. */
const WANTS_ORDER = new Set([BUILDING_IN_HAND, HOLDS_ORDER, HOLDS_PERSON, SELECTED, SPELL_IN_HAND])
/** A finger is a click if it is up again after so many milliseconds and pixels. */
const [TAP, NEAR] = [300, 12]
/** Milliseconds that nobody sees. */
const SHORT = 100
/** Place of the command in an order, and the one that puts a spell away. Nobody else has to know of that. */
const [COMMAND, PUT_AWAY] = [12, 0x6f]
/** Places on the map in a cell, and so many entries of a list are shown. */
const [CELL, SHOWN] = [512, 6]

/** Minutes and seconds of the match. */
const clock = (turn: number) => {
  const seconds = Math.floor(turn / 12)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
const inSeconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`
const cells = (far: number) => `${(far / CELL).toFixed(1)} cells`
const some = (count: number, what: string) => `${count} ${what}${count === 1 ? '' : 's'}`

/** What an order is, by its 15 bytes. */
function nameOf(packet: Readonly<Record<number, number>>): string {
  const command = packet[COMMAND]!
  if (command === 0x51) return `cast ${SPELLS[(packet[7]! >> 3) - 1] ?? 'a spell'}`
  if (command === 0x6e) return `walk and cast ${SPELLS[(packet[4]! & 0x7f) - 1] ?? 'a spell'}`
  if (command === 0x0e) return 'place a building'
  if (command === 0x62) return 'place a guard post'
  if ((command >= 0x37 && command <= 0x3e) || (command >= 0x57 && command <= 0x5e))
    return 'send people'
  if ([0x2a, 0x46, 0x47, 0x48, 0x53, 0x54, 0x55, 0x6d, 0x79, 0x7b].includes(command))
    return 'select people'
  return `order 0x${command.toString(16)}`
}

/** `more` is what report.json says. `different`: the game of this player went another way than the orders say. */
export async function tellMatch(
  file: MatchFile,
  more: { version?: string; error?: string }
): Promise<{ lines: string[]; different: boolean }> {
  const { plan, turns, orders, seen } = file
  const { seat, names = [] } = plan
  const lines: string[] = []
  const list = (title: string, all: string[], most = SHOWN) => {
    lines.push(`${title}${all.length ? ':' : ''}`)
    lines.push(...all.slice(0, most).map(one => `    ${one}`))
    if (all.length > most) lines.push(`    and ${all.length - most} more`)
  }
  const who = (of: number) => `${names[of] ?? 'somebody'} (${TRIBES[of]})`
  /** Wildmen have no tribe. */
  const whose = (of: number) =>
    of === seat ? 'his own' : TRIBES[of] === undefined ? 'a' : `${who(of)}'s`

  const players = [0, 1, 2, 3].filter(one =>
    names.length ? names[one] : !plan.empty?.includes(one)
  )
  lines.push(
    `A match on map ${plan.map}, ${clock(turns)} long: ${players.map(who).join(', ')}`,
    file.sums
      ? 'This is the file of the match server'
      : `This is the file of ${seat < 0 ? 'somebody who watched' : who(seat)}. ${file.result ? `He has ${file.result}` : 'It was not decided for him'}`
  )
  if (more.error) lines.push(`The page has stopped with: ${more.error}`)
  const own = gameVersion()
  const isOther = file.version !== own
  const bad = isOther ? '' : 'BAD '
  if (isOther)
    lines.push(
      `ANOTHER VERSION of the game made this file: ${file.version}, and here is ${own}.`,
      `    To be sure of what is below, check out commit ${more.version ?? 'of that day'} and run this again`
    )

  // Once more, with a look at what the page could not know
  const wrong = new Set<number>()
  const refused: string[] = []
  const sums = new Map(file.sums ?? seen?.sums)
  /** Clicks on his own people with nobody selected. */
  const onOwn = new Set<Press>()
  let played: Match | undefined
  again(await booted(plan.map, () => {}), file, match => {
    played = match
    const { playCertain, carryOut } = match as unknown as Record<
      string,
      (...given: never[]) => void
    >
    const game = match['game']
    match['playCertain'] = () => {
      playCertain!.call(match)
      const { certainTurn: turn } = match
      if (sums.has(turn) && sumOf(game.engine) !== sums.get(turn)) wrong.add(turn)
      for (const press of seen?.presses ?? [])
        if (press.turn === turn && !press.hand && press.person)
          if (game.object(press.person)?.tribe === seat) onOwn.add(press)
    }
    match['carryOut'] = order => {
      if (order.seat === seat && !mayGive(game, seat, order.packet))
        refused.push(`${clock(match.certainTurn)}  ${nameOf([...order.packet])}`)
      carryOut!.call(match, order as never)
    }
  })
  const first = [...wrong][0]
  // He may not have seen the last turns when he made the file
  const isSameEnd = !file.result || played!.result === file.result
  if (first !== undefined) {
    const before = [...sums.keys()].findLast(turn => turn < first) ?? 0
    const right = [...sums.keys()].find(turn => turn > first && !wrong.has(turn))
    lines.push(
      `${bad}Played again it is another game: his went another way between ${clock(before)} and ${clock(first)}` +
        ` (turns ${before} to ${first})` +
        (right ? `, and was right again at ${clock(right)}` : ', and stayed so')
    )
  } else
    lines.push(
      sums.size
        ? `Played again it is the same game, at all ${sums.size} sums that ${file.sums ? 'the pages have' : 'his page has'} sent`
        : 'Played again. The file has no sums, so nothing says whether his game was the same'
    )
  if (!isSameEnd)
    lines.push(`${bad}Played again he has not ${file.result}: ${played!.result ?? 'open'}`)
  const isAnother = first !== undefined || !isSameEnd
  if (isOther && isAnother)
    lines.push('    That says nothing, because the versions are not the same')
  const different = isAnother && !isOther
  if (!seen) {
    if (!file.sums) lines.push('It is an older file. It has only the orders, and not what he saw')
    return { lines, different }
  }

  if (seen.differs.length)
    lines.push(`The server said that games differ: ${seen.differs.map(clock).join(', ')}`)
  if (seen.from)
    lines.push(
      `What he saw is known only from ${clock(seen.from)} on: his page came to the match then, or was loaded again`
    )
  const ways = seen.ways.flatMap((way, second) =>
    way === null || 12 * second < seen.from ? [] : { way, second }
  )
  if (ways.length) {
    ways.sort((a, b) => a.way - b.way)
    const [usual, slow, worst] = [0.5, 0.95, 1].map(
      part => ways[Math.min(Math.floor(ways.length * part), ways.length - 1)]!
    ) as [Way, Way, Way]
    lines.push(
      `The way to the server and back: usually ${usual.way} ms, 1 of 20 above ${slow.way}, the longest ${worst.way} at ${clock(12 * worst.second)}`
    )
  }
  // Not before he saw anything, nor the moment in which a page finds that it is late
  const breaks = seen.troubles
    .filter(({ turn, ms = SHORT }) => turn >= seen.from && ms >= SHORT)
    .toSorted((a, b) => a.at - b.at)
  list(
    `${some(breaks.length, 'break')} of the line or the picture`,
    breaks.map(
      ({ what, turn, ms }) =>
        `${clock(turn)}  ${TROUBLES[what]}, ${ms === undefined ? 'until the report' : inSeconds(ms)}`
    ),
    2 * SHOWN
  )

  const { corrections, corrected } = seen
  const fewer = corrected > corrections.length
  lines.push(
    `The picture had guessed wrong ${some(corrected, 'time')}${fewer ? `. The ${corrections.length} largest are in the file` : ''}`,
    '    It runs some turns ahead of the server, 12 in a second. If an order of the others comes then, people have to be',
    '    somewhere else. They glide there from where he saw them. From about 5 cells on they jump'
  )
  function largest(
    about: string,
    all: Correction[],
    tell: (one: Correction) => string[],
    most: number
  ) {
    if (!all.length) return
    const few = all
      .toSorted((a, b) => sizeOf(b) - sizeOf(a))
      .slice(0, most)
      .toSorted((a, b) => a.turn - b.turn)
    list(
      `${some(all.length, 'time')} about ${about}, the largest`,
      few.map(
        one => `${clock(one.turn)}  ${tell(one).join('; ')} (${some(one.ahead, 'turn')} ahead)`
      ),
      most
    )
  }
  largest(
    'a Shaman',
    // By how far she went, and not the people around her
    corrections.flatMap(({ turn, ahead, shamans }) =>
      shamans ? [{ turn, ahead, shamans, moved: 0, jumped: 0, changed: 0 }] : []
    ),
    ({ shamans }) =>
      shamans!.map(({ seat: of, far, jumps, life: [before, after] }) => {
        if (!after) return `${whose(of)} Shaman lived on his screen, and was dead`
        if (!before) return `${whose(of)} Shaman was dead on his screen, and lived`
        if (far) return `${whose(of)} Shaman ${jumps ? 'jumped' : 'glided'} ${cells(far)}`
        return `${whose(of)} Shaman had ${after} life and not ${before}`
      }),
    2 * SHOWN
  )
  largest(
    'people',
    corrections.filter(({ most }) => most),
    ({ moved, jumped, changed, most }) => [
      `${moved} had to be elsewhere${jumped ? ` and ${jumped} of them jumped` : ''}, the farthest ${whose(most!.seat)} ${PEOPLE[most!.model]} by ${cells(most!.far)}`,
      ...(changed ? [`${changed} came or went`] : []),
    ],
    SHOWN
  )
  if (seat < 0) return { lines, different }

  const given = orders
    .filter(order => order[1] === seat)
    .map(([turn, , ...packet]) => {
      const saw = new DataView(Uint8Array.from(packet).buffer).getUint32(0, true)
      return { saw, packet, late: turn! - saw }
    })
  const late = given.filter(one => one.late > 0).toSorted((a, b) => b.late - a.late)
  list(
    `${late.length} of his ${some(given.length, 'order')} counted later than he saw them${late.length ? ', the latest' : ''}`,
    late.map(
      ({ saw, packet, late: by }) =>
        `${clock(saw)}  ${nameOf(packet)}, ${some(by, 'turn')} later (${inSeconds((by * 1000) / 12)})`
    )
  )
  const waited = seen.presses
    .flatMap(({ orders: all = [] }) => all)
    .flatMap(([saw, command, by]) => (by ? [{ saw, command, by }] : []))
    .toSorted((a, b) => b.by - a.by)
  list(
    `${some(waited.length, 'order')} of his last presses had to wait for a later turn, or the server would have got ${waited.length === 1 ? 'it' : 'them'} too late${waited.length ? '. The longest' : ''}`,
    waited.map(({ saw, command, by }) => {
      const order = given.find(one => one.saw === saw && one.packet[COMMAND] === command)
      return `${clock(saw)}  ${nameOf(order?.packet ?? { [COMMAND]: command })}, ${some(by, 'turn')} (${inSeconds((by * 1000) / 12)})`
    })
  )
  const lost = seen.lost.filter(({ packet }) => packet[COMMAND] !== PUT_AWAY)
  list(
    `${some(lost.length, 'order')} lost`,
    lost.map(
      ({ turn, sent, packet }) =>
        `${clock(turn)}  ${nameOf(packet)}, ${sent ? 'never came back from the server' : ALLOWED.has(packet[COMMAND]!) ? 'not sent, because the picture stood still' : 'not sent, because no match has it'}`
    )
  )
  if (refused.length)
    list(
      `${some(refused.length, 'order')} did nothing, because it was too far or the target was gone`,
      refused
    )

  const isTap = ({ what, ms = 0, place, to = place }: Press) =>
    what === 'left' ||
    (what === 'touch' && ms < TAP && Math.hypot(to![0] - place![0], to![1] - place![1]) < NEAR)
  const silent = seen.presses.filter(
    press =>
      !press.orders &&
      !press.onPage &&
      press.place &&
      isTap(press) &&
      (!press.heard || press.onWorld) &&
      (WANTS_ORDER.has(press.hand!) || onOwn.has(press))
  )
  const clicks = seen.presses.filter(
    ({ what, onPage }) => !onPage && (what === 'left' || what === 'touch')
  )
  list(
    `${silent.length} of his last ${some(clicks.length, 'click')}, since ${clock(seen.presses[0]?.turn ?? turns)}, with something in hand but no order`,
    silent
      .map(press => {
        const { turn, at, hand, selected, locked, heard, person } = press
        const stands = seen.troubles.find(
          one => one.what !== 'line' && at >= one.at && at <= one.at + (one.ms ?? Infinity)
        )
        const what =
          hand === SPELL_IN_HAND
            ? 'a spell in hand'
            : hand === BUILDING_IN_HAND
              ? 'a building in hand'
              : onOwn.has(press)
                ? 'nothing in hand, on one of his people'
                : `${selected} ${selected === 1 ? 'person' : 'people'} selected${person ? ', on somebody' : ''}`
        const why = stands
          ? TROUBLES[stands.what]
          : locked
            ? 'the game took no input'
            : heard
              ? 'the game got the click, but no order came of it'
              : 'the page has not given the click to the game'
        return `${clock(turn)}  ${what}: ${why}`
      })
      .toReversed()
  )
  return { lines, different }
}

interface Way {
  way: number
  second: number
}
