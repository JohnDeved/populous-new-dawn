/** What the lists of saved games show. */
export interface Save {
  /** 1 to 8 are the player's places, 9 the quick save, 10 the automatic one. */
  slot: number
  /** As the player has typed it. The original's lists show text 1183 for place 9 instead. */
  name: string
  mission: number
  /** When it was saved, in milliseconds as in `Date.now()`. */
  date: number
}

/**
 * Saved games. The rules save and load with the original's functions `save_game` and `load_game`,
 * whoever calls them: a row of a menu, the message box, F8 and F9. This is for everything else.
 */
export interface Saves {
  /** All that can be loaded, by place. */
  list(): Save[]
  newest(): Save | undefined
  /** Save the game that runs, or the star map that is open. False if it did not work. */
  save(slot: number, name?: string): boolean
  /**
   * Fetch the files of its mission and put the game into memory. Answers with the
   * `interface_state` that goes on, 2 for a mission and 10 for the star map. Nothing if the
   * save is missing, damaged or old: then the memory is as it was.
   */
  load(slot: number): Promise<number | undefined>
  remove(slot: number): void
}
