/**
 * Everything the rules ask the outside to show or play: name, arguments, meaning.
 *
 * The names are those of the original's functions, so original/names.json and the
 * documents explain them further. Objects, texts and points are addresses in memory.
 * Ids of texts are numbers in the language file.
 */
interface Event<Given extends string[]> {
  does: string
  given: Given
}

const event = <const Given extends string[]>(does: string, ...given: Given): Event<Given> => ({
  does,
  given,
})

export const shown = {
  // Sound and music
  play_sound: event(
    'A sound cue. Object 0: no place in the world. Flag 1: not a place, 4: ambient',
    'object',
    'cue',
    'flags'
  ),
  stop_object_sound: event('Stop a cue of an object, or of any object if it is 0', 'cue', 'object'),
  slide_voice: event(
    'Let the pitch of a voice slide; only after play_sound returned a voice',
    'voice',
    'keep'
  ),
  update_fight_sounds: event(
    'Battle noise: 0 starts the count of a turn, 1 ends it, else one fight',
    'fight'
  ),
  pause_sounds: event('The game is paused'),
  resume_sounds: event('The game goes on'),
  turn_sound_on: event('A mission starts: sound may play'),
  start_level_music: event('The music of the level begins, or goes on'),
  stop_music: event('Music off'),
  pause_music: event('Music waits'),
  resume_music: event('Music goes on'),
  stop_all_sounds: event('No sounds any more', 'at_once'),
  stop_sounds_at_once: event('Silence, music too'),
  reset_music_settings: event(
    'Earthquake and Volcano change the music: this and the next three',
    'settings'
  ),
  set_music_value: event('Second: a value', 'settings', 'value'),
  choose_music_section: event('Third: which part plays', 'settings', 'section'),
  set_effect_music: event('Fourth: do it', 'player', 'settings'),

  // Land
  rebuild_globe_tile: event('The land of a cell has changed, or its light', 'cell'),
  add_footprints: event('A person leaves a footprint', 'object'),

  // Texts
  show_status_text: event(
    'A line at the lower edge of the screen',
    'text',
    'frames',
    'tribe',
    'kind'
  ),
  show_fixed_tooltip: event(
    'A tooltip at a thing (1 head, 2 building, 3 Shaman) or cell',
    'kind',
    'cell',
    'frames'
  ),
  lay_out_message_box: event(
    'The message box has a new text: see message_box_text, message_box_mode'
  ),
  switch_tooltips_on: event('Tooltips are allowed'),
  switch_tooltips_off: event('Tooltips are forbidden'),
  toggle_encyclopaedia: event('Open or close the encyclopaedia', 'page'),
  layout_statistics: event('The statistics are open'),

  // Control panel
  reset_globe: event('The world view starts over'),
  init_hud: event('A new level: the panel starts over'),
  init_level_hud: event('The same for the mouse over it'),
  show_spells_tab: event('Open the spells tab'),
  show_buildings_tab: event('Open the buildings tab'),
  show_followers_tab: event('Open the followers tab'),
  enable_all_tabs: event('The player may open every tab'),
  disable_buildings_tab: event('The player may not open the buildings tab'),
  disable_followers_tab: event('The player may not open the followers tab'),
  choose_spells_panel: event(
    'The spells tab shows the spells for shaping land, or the normal ones',
    'shaping'
  ),
  open_panel: event('Open a panel of the control panel', 'panel'),
  close_panel: event('Close it', 'panel'),
  close_open_tab: event('Close the panel of the open tab'),
  start_reward_flight: event('A reward flies to the control panel', 'reward'),
  start_death_mana_flight: event(
    'Mana flies between tribes; one of them is the player',
    'from',
    'to'
  ),
  start_foreign_mana_flight: event('Mana flies between two other tribes', 'from', 'to'),
  start_panel_effect: event(
    'An info panel appears or vanishes',
    'effect',
    'pattern',
    'opens',
    'width',
    'height',
    'frames'
  ),
  step_panel_effect: event('One frame of that', 'effect'),

  // Screens, saves and films
  open_menu: event('Show a menu', 'menu'),
  open_pause_menu: event('Show the menu of the running game'),
  open_window: event('A screen is open', 'window'),
  open_text_prompt: event('A line to type into', 'kind', 'purpose'),
  start_rolling_demo: event('Start the demo', 'unused0', 'unused1'),
  play_video: event('Play a film', 'file', 'unused1', 'unused2', 'unused3', 'volume'),
  autosave: event('The moment for an automatic save, every turn'),
  save_game: event('Save', 'slot'),
  load_game: event('Load', 'slot'),
  write_gam0_dat_ver: event('Save the campaign', 'slot'),
  write_campaign_record: event('Save the progress of the campaign', 'slot', 'kind'),
  read_key_def: event('Read own keys', 'file'),
  move_mouse_pointer: event('Put the pointer somewhere', 'x', 'y'),
  centre_pointer: event('Put it in the middle'),
  change_screen_mode: event('Another resolution', 'width', 'height', 'bits'),
  exit_program: event('The game cannot go on', 'reason'),

  // Told by our own loop
  mission: event('A mission or a saved game stands in memory and is about to run'),
  tick: event('A tick is over, see clock.ts', 'turn'),

  // Files for the picture of a level
  load_tiled_landscape: event('Textures of the land'),
  load_topmap_landscape: event('The same, simpler'),
  load_game_sprites: event('Sprites', 'unused0', 'width', 'height'),
}

export type EventName = keyof typeof shown

type Numbers<Given extends string[]> = { [K in keyof Given]: number }

/** A listener gets the arguments in the order given above. */
export type Listener<Name extends EventName> = (
  ...given: Numbers<(typeof shown)[Name]['given']>
) => void

/**
 * Calls without a meaning here: the network, memory of the original's drawing code,
 * and functions that do nothing.
 */
export const ignored = new Set(
  `FUN_00413db0 FUN_004142c0 FUN_004143c0 FUN_00414610 FUN_00414810 FUN_00414a20 FUN_00414f20
  FUN_004154a0 FUN_00415580 FUN_00415610 FUN_00415990 FUN_004162f0 FUN_004164b0 FUN_00416550
  FUN_00458710 FUN_004a2950 FUN_004ae5b0 FUN_004c3c40 _fclose _fread _fwrite blank_screen
  clear_modifier_keys clear_panel_effects clear_resolution_related clear_tribe_session
  copy_palette_to_global d3d_palette_chanage draw_info_panel empty_42b930 free_1
  free_landscape_texture_memory free_sprite_2 load_al0 load_network_save mldplay_func_1
  no_file_message refresh_screen_layout reset_global_palettes_4a3200 set_font_polypool_mem_ptr
  set_global_resource set_global_resources update_palettes_4 update_palettes_5 update_screen_2
  update_screen_4 write_gamnt_dat_ver`.split(/\s+/)
)

type Complain = (error: unknown, name: string) => void
interface Listening {
  listener: (...given: number[]) => void
  complain: Complain
}

/** Passes the calls of the rules on to everybody who listens. */
export class Events {
  private readonly listeners = new Map<string, Set<Listening>>()
  private readonly complain: Complain

  constructor(complain: Complain) {
    this.complain = complain
  }

  /** Listen to an event. The result stops it. An error of the listener ends it too. */
  on<Name extends EventName>(
    name: Name,
    listener: Listener<Name>,
    complain = this.complain
  ): () => void {
    let all = this.listeners.get(name)
    if (!all) this.listeners.set(name, (all = new Set()))
    const listening = { listener: listener as Listening['listener'], complain }
    all.add(listening)
    return () => all.delete(listening)
  }

  /** The function that the rules call for this event. */
  source(name: string): (...given: number[]) => number {
    return (...given) => {
      this.tell(name, ...given)
      return 0
    }
  }

  tell(name: string, ...given: number[]): void {
    const all = this.listeners.get(name)
    if (!all) return
    for (const listening of all) {
      try {
        listening.listener(...given)
      } catch (error) {
        all.delete(listening)
        listening.complain(error, name)
      }
    }
  }
}
