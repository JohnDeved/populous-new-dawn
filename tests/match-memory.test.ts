// A match goes back to its certain turn again and again. This finds what it leaves behind, by itself: everything
// in memory that is not as the certain game has left it, though neither bridge/copy.ts nor the list of the screen in
// bridge/match-memory.ts has it. One such array was missing once, and it showed only after 7,600 turns.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Match } from '../bridge/match.ts'
import { HEAP } from '../bridge/engine.ts'
import { offsets } from '../bridge/game.ts'
import { CHOSEN } from '../bridge/match-memory.ts'
import { playMatch, skip } from './match-play.ts'

/** What may stay as the shown game has left it. */
const STAYS: Record<string, string[]> = {
  'the pointer: told anew before every tick, and no turn reads it': [
    'hud_left_down',
    'hud_right_down',
    'target_cell',
    'pointer_cell_x',
    'pointer_cell_y',
    'target_cell_x',
    'target_cell_y',
    'pointer_target_flags',
    'ground_cell',
    'hovered_person',
    'hovered_model',
    'pointer_point',
    'ground_point',
    'target_point',
    'keys_up',
    'hud_button_under_pointer',
    'pointed_cell',
    'pointed_object',
    'held_input_flags',
    'pointer_x',
    'pointer_y',
    'click_x',
    'click_y',
    'let_go_x',
    'let_go_y',
    'screen_coord_3_x',
    'screen_coord_3_y',
    'mouse_pointer',
  ],
  'for the picture': [
    'current_frame_buffer',
    'frames_last_second',
    'temp_pnts_related_array',
    'object_cache_start',
    'scaling_correction',
    'sprite_reference_scale',
    'sprite_enlargement',
    'minimap_interpolation_adj_1',
    'minimap_ref_1',
    'minimap_ref_2',
    'screen_width_2',
    'screen_height_2',
    'screen_width_2_half',
    'screen_height_2_half',
    'hud_width',
  ],
  'the screen has all of its bits but those that a turn decides': ['session_flags'],
  'the screen has the bits for the click and the shake, and no turn of a match changes others': [
    'load_level_flags',
  ],
  'nothing reads it': ['all_people'],
}
const stays = new Set(Object.values(STAYS).flat())
/** Below the program's data lies the stack of the engine. */
const DATA = 0x580000

/** Writes down what has changed between two turns of the certain game. */
function watch(match: Match, found: Map<string, string>) {
  const game = match['game']
  const { description, bytes } = game.engine
  const flags = game.player.address + offsets(game, 'tribe').flags
  const globals = Object.entries(description.globals).toSorted(([, a], [, b]) => a[0] - b[0])
  const own = new Uint8Array(HEAP)
  for (const { at, content } of match['screen']['parts']) own.fill(1, at, at + content.length)
  const now = new Uint8Array(bytes.buffer, DATA, HEAP - DATA)
  const before = now.slice()
  // Four at a time, or it takes minutes
  const [nowFast, beforeFast] = [now, before].map(
    ({ buffer, byteOffset, length }) => new Int32Array(buffer, byteOffset, length / 4)
  ) as [Int32Array, Int32Array]
  const play = match['playCertain'].bind(match)
  match['playCertain'] = () => {
    for (let i = 0; match.certainTurn && i < nowFast.length; i++) {
      if (nowFast[i] === beforeFast[i]) continue
      for (let at = 4 * i; at < 4 * i + 4; at++) {
        // Of the flags of his tribe the screen has those for the click
        const bits = now[at]! ^ before[at]!
        if (own[DATA + at] || !(DATA + at === flags ? bits & ~CHOSEN : bits)) continue
        const [name, [start]] = globals.findLast(([, [address]]) => address <= DATA + at)!
        if (stays.has(name) || found.has(name)) continue
        found.set(name, `${name} + ${DATA + at - start}, turn ${match.certainTurn}`)
      }
    }
    play()
    before.set(now)
  }
}

test('a match that goes back leaves nothing behind', { skip }, async () => {
  const [whole, broken] = [new Map<string, string>(), new Map<string, string>()]
  const plan = {
    name: 'memory',
    map: 133,
    players: 2,
    seconds: 34,
    delay: [60, 25],
    jitter: 15,
    storm: true,
    armageddon: 290,
  }
  const { differs } = await playMatch(plan, match => {
    watch(match, match['seat'] ? broken : whole)
    if (!match['seat']) return
    // The other player does without one array, to show that this is found
    const { engine } = match['game']
    const at = engine.address('is_cell_marked')
    for (const copy of Object.values(match['copies'])) {
      const put = copy.put.bind(copy)
      copy.put = () => {
        const left = engine.bytes.slice(at, at + 16384)
        put()
        engine.bytes.set(left, at)
      }
    }
  })
  assert.deepEqual([...whole.values()], [])
  assert.deepEqual([...broken.keys()], ['is_cell_marked'])
  assert.ok(!differs.startsWith('player 0'))
})
