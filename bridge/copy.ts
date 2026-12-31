import type { Game, Image } from './game.ts'
import { PARTS } from './save.ts'

/**
 * Besides what a save keeps: keys that are down, flags of the level such as the tutorial, options and that
 * people do not fight by themselves in an Armageddon, the speed of the game, which cells wait for a change
 * of the land, and which stone of a Reincarnation rumbles: every second one does.
 */
const MORE = [
  'keys_held',
  'keys_down',
  'load_level_flags',
  'level_flags_2',
  'extra_turns',
  'is_cell_marked',
  'moved_stone_count',
] as const
const SIZES: Record<string, number> = { 'u8[256]': 256, u32: 4, i8: 1, 'u8[16384]': 16384 }

/**
 * A copy of all that belongs to the mission, as it stands in memory. Put back where the same mission
 * has begun, also in another copy of the program, the game goes on from there. It takes a twentieth of
 * a millisecond to take one again, and no new memory.
 */
export class Copy {
  readonly image: Image
  private readonly game: Game
  /** The same places in the memory of the engine. A larger memory has others. */
  private places: Uint8Array[] = []

  constructor(game: Game) {
    this.game = game
    const { globals } = game.engine.description
    const more = MORE.map(name => [globals[name]![0], SIZES[globals[name]![1]]!] as const)
    this.image = [...PARTS, ...more].map(([address, length]) => ({
      address,
      content: new Uint8Array(length),
    }))
  }

  take(): void {
    const { image } = this
    const places = this.look()
    for (let i = 0; i < image.length; i++) image[i]!.content.set(places[i]!)
  }

  /** Back into the memory. */
  put(): void {
    this.look().forEach((place, i) => place.set(this.image[i]!.content))
  }

  private look(): Uint8Array[] {
    const { bytes } = this.game.engine
    if (this.places[0]?.buffer !== bytes.buffer)
      this.places = this.image.map(({ address, content }) =>
        bytes.subarray(address, address + content.length)
      )
    return this.places
  }
}
