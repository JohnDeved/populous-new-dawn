/**
 * What the parts of the app offer each other. Types only.
 *
 * The parts never import each other. They read the game's memory and meet through these
 * types, and main.tsx hands them over.
 */
import type * as React from 'react'
import type * as THREE from 'three/webgpu'
import type * as TSL from 'three/tsl'
import type { Tick } from '../game/clock.ts'
import type { Game, Mod, Pointed } from '../game/game.ts'
import type { PlaceHook, Places } from '../game/places.ts'
import type { Box, Item } from './interface/items.ts'
import type * as Parts from './windows/parts/parts.tsx'

/** What the main loop calls. */
export interface Part {
  /** A new mission or a loaded save stands in memory. Forget everything from before. */
  mission?(): void | Promise<void>
  /**
   * A screen without a world begins, see app/flow.ts. `interface_state` says which: 7 the menus,
   * 10 the star map, 12 the credits.
   */
  screen?(): void | Promise<void>
  /** After each tick of the rules. */
  tick?(tick: Tick): void
  /** Take over the places of everything that moves with the turns, see game/clock.ts. */
  turn?(): void
  /** Once per picture. */
  draw?(moment: Moment): void
}

/** One picture. All parts use the same numbers, so nothing slides against anything else. */
export interface Moment {
  /** Seconds since the last picture. */
  dt: number
  /** 0 to 1 between the last two ticks. */
  tickPart: number
  /** 0 to 1 between the last two turns. */
  turnPart: number
  camera: Camera
  screen: Screen
  /** Files are on their way: only the loading picture shows. Memory can be empty until then. */
  loads?: boolean
}

/** The camera as it is shown, with fractions. Units and names as in the record `tribe`. */
export interface Camera {
  x: number
  y: number
  /** 2048 around the world. */
  angle: number
  curvature: number
  scale: number
  pitch: number
  centreX: number
  centreY: number
  horizon: number
  /** Number of the view, see original/docs/drawing.md. */
  preset: number
  /** 0 on the ground, 1 at the world view. */
  globe: number
  shake?: { x: number; y: number; angle: number }
}

/**
 * The window. One unit is a pixel of the original at 640 x 480; everything is laid out in
 * units and multiplied by `scale` once.
 */
export interface Screen {
  /** Size in units: 640 x 480 or more. */
  width: number
  height: number
  /** Real pixels of the display per unit. Any number, not only a whole one. */
  scale: number
  /** Real pixels per CSS pixel. */
  ratio: number
  /** Width of the control panel in units, 0 if it is hidden. The world begins there. */
  panel: number
  /** The player uses his fingers. */
  fingers: boolean
  /** So large he wants what they press. Missing: 1, the usual size. */
  finger?: number
  /**
   * The button for the full screen shows, the mouse is on it, or it says how to get there. Nothing:
   * there is no way, or no need.
   */
  full?: 'button' | 'lit' | 'advice' | undefined
  /**
   * So much larger than the world is what a mission shows over it: `seen`, and more if the player uses
   * his fingers. Its layouts get a screen of their own from `enlarged` (app/screen.ts), where it is 1.
   */
  zoom: number
  /** So much smaller than at 640 x 480 the player wants the world, to see more of it. */
  seen: number
  /** From this row on the control panel goes on in a second column. 0: it has only one. */
  fold: number
  /** What a notch and round corners take from the window, in units of `enlarged`. */
  edges: Edges
  /** Rows of a page that are above and below the window, see `pageOf` (app/screen.ts). */
  above: number
  below: number
}

export interface Edges {
  left: number
  top: number
  right: number
  bottom: number
}

export interface Picture extends Part {
  /**
   * Place of a point of the map on the screen, in units, or nothing if it is behind. It comes in
   * `found`, if that is given: for loops that run per picture.
   */
  project(
    x: number,
    y: number,
    height: number,
    found?: { x: number; y: number }
  ): { x: number; y: number } | undefined
  /** What is at this place of the screen, in units. */
  pick(x: number, y: number): Pointed
  /** What of the world is in view, for the sound. */
  readonly heard: Heard
  /** Where the round map belongs, in units. The control panel sets it. */
  mapAt?: { x: number; y: number; width: number; height: number }
  /** Draws over the world in every picture, once `project` knows where all is. The interface sets it. */
  over?: (card: Card, moment: Moment) => void
  /** How it looks now. */
  readonly looks: Readonly<Looks>
  /** Some of it is to look different, now or a moment later. */
  change(looks: Partial<Looks>): void
  /** What `smooth` comes to here, if it is left to us. */
  readonly smooth: Exclude<Smooth, 'automatic'>
  /** What it would come to, whatever is chosen. */
  readonly automatic: Exclude<Smooth, 'automatic'>
  /** Whether this card can do it. */
  offers(smooth: Smooth): boolean
  /** What is chosen, in few words. */
  about(): string
  /** What is seen at a place of the window: a filter can bend the picture. Any unit, given its size. */
  through(x: number, y: number, width: number, height: number): { x: number; y: number }
  /**
   * No ground is painted over the foot of a building or a Stone Head, a mistake of the original. Exact
   * pictures keep it. Another value counts from the next turn on.
   */
  wholeFeet: boolean
  /**
   * There is a card to draw with. If it is lost, the picture tries by itself to get it back, and `renew`
   * tries it now. Nothing should happen meanwhile, because nobody sees it.
   */
  readonly works: boolean
  renew(): void
  /** For measuring. Another one after the card was lost. */
  inside(): Inside | undefined
}

/** Ways to smooth edges, with how often each looks at a pixel. */
export type Smooth = 'automatic' | 'off' | 'msaa2' | 'msaa4' | 'msaa8' | 'fxaa' | 'smaa' | 'ssaa'

/** What the player can choose for the picture. app/picture/settings.ts has names and hints. */
export interface Looks {
  /** Detail of land and water: the original's two, and finer than its files. */
  land: 'low' | 'high' | 'ultra'
  /** Detail of buildings, trees and all other models. */
  models: 'high' | 'ultra'
  /** Texels as clean squares, not blended with those beside them. */
  landPixels: boolean
  waterPixels: boolean
  modelPixels: boolean
  spritePixels: boolean
  skyPixels: boolean
  /** People and effects get smaller with the distance, as all else does. */
  byDistance: boolean
  smooth: Smooth
  /** The world has so many pixels for one of the window, along each side. */
  sharpness: number
  /** So much smaller the world is than the interface: 1 shows as much as 640 x 480, 2 as 1280 x 960. */
  seen: number
  tube: Tube
}

/** The picture of a tube, as the screens of 1998 made it. All but `kind` from 0 to 1. */
export interface Tube {
  /** A television has a coarser mask, a softer picture and rounder glass. */
  kind: 'off' | 'monitor' | 'television'
  /** Dark gaps between the 480 lines. */
  lines: number
  /** Red, green and blue strips. */
  mask: number
  /** Soft light around what is bright. */
  glow: number
  /** The glass is round, and dark in the corners. */
  curve: number
}

/** A painted picture. The graphics card keeps it, and asks for what it does not have. */
export interface Sheet {
  /** Its size, in units. x and y are where `changed` and `paint` count from. */
  readonly box: Box
  /** What looks different since the card has asked for it. */
  changed?: Box | undefined
  /** Red, green, blue and opacity of a part, row by row. */
  paint(part: Box): Uint8ClampedArray<ArrayBuffer>
}

/** What the graphics card can draw over the world, from back to front. Places are units. */
export interface Card {
  /**
   * A sheet in a box of whole, real pixels of the window. `left` and `right` say how much of its
   * height is seen at its sides, from above. The line between them is straight.
   */
  sheet(
    sheet: Sheet,
    x: number,
    y: number,
    width: number,
    height: number,
    left?: number,
    right?: number
  ): void
  /**
   * A picture of HFX in a box. With `tint`, a number of the palette, its bytes are colour and
   * opacity.
   */
  picture(
    number: number,
    x: number,
    y: number,
    width: number,
    height: number,
    opacity?: number,
    tint?: number
  ): void
  /**
   * The part of a picture that is not empty in a box, turned to the left around its middle, 2048 for
   * all around.
   */
  turned(
    number: number,
    x: number,
    y: number,
    width: number,
    height: number,
    angle: number,
    opacity?: number
  ): void
  /**
   * With a tile of the models, 256 for white. Each corner is x, y and its place on the tile, 0 to
   * 1. Light 32 is the tile's own colour. Opacity 0 shows even the empty texels.
   */
  triangle(corners: ArrayLike<number>, tile: number, light: number, opacity: number): void
}

/** One thing the player can set. Our own parts and mods add theirs with `Settings.add`. */
// oxlint-disable-next-line typescript/no-explicit-any -- a list holds settings of all kinds
export interface Setting<T extends number | string | boolean = any> {
  /** For the store: short, never changed, such as 'land detail'. */
  name: string
  /** Where it stands: a page such as 'Graphics', and a heading on it. */
  page: string
  group?: string
  label: string
  /** One short sentence, if the label is not enough. */
  hint?: string
  /** What there is to choose, or from, to and step of a slider. Neither: on and off. */
  choices?: readonly (readonly [value: T, label: string])[]
  range?: { from: number; to: number; step: number; show?(value: number): string }
  /** What a new player gets. */
  standard: T
  /** Carries it out at once, also when the page starts. */
  set(value: T): void
  /** Not here, for example on this device: then it is grey, with this reason. */
  missing?(): string | undefined
  /** It changes the rules, so a recorded game says when it is not the standard. */
  rules?: boolean
  /** Only of use while this holds, such as the strength of a filter that is on. */
  shown?(value: (name: string) => unknown): boolean
}
export interface Settings {
  add(setting: Setting): () => void
  // oxlint-disable-next-line typescript/no-explicit-any -- its type belongs to the setting
  get(name: string): any
  // oxlint-disable-next-line typescript/no-explicit-any -- its type belongs to the setting
  set(name: string, value: any): void
  /** Tells of every change. */
  on(change: (name: string) => void): () => void
  readonly all: readonly Setting[]
}

/** What the performance display looks at. */
export interface Inside {
  renderer: THREE.WebGPURenderer
  /** The clock of the card. */
  timer: THREE.GPUTimer
  layers: Record<string, Part>
}

/** The part of the world that the original would show now at 640 x 480. */
export interface Heard {
  /** Count again. The numbers stay until then. */
  look(): void
  /** Triangles of land in the near half: all, open sea, low land and high land. */
  readonly all: number
  readonly sea: number
  readonly low: number
  readonly high: number
  /** Trees, or people with a Magical Shield, near enough to be heard. */
  readonly trees: boolean
  readonly shield: boolean
  /** Ids of weak people in view, in the order of painting. */
  readonly weak: readonly number[]
  /** Is this person in view? */
  sees(id: number): boolean
}

export interface Interface extends Part {
  /** The work for a picture. The picture calls it, see `Picture.over`. */
  over(card: Card, moment: Moment): void
  /** Name of the element at this place, in units. */
  at(x: number, y: number): string | undefined
  /** The wheel has turned by so many units. True: a page scrolls with it, so the view does not change. */
  wheel(by: number): boolean
  /**
   * What the rules want to know of it. `screen` is there if the message box or a message tab has
   * another place on the original's screen. It counts more than the pointer's own place.
   */
  under(x: number, y: number): Partial<Pointed>
  /**
   * The nearest place that takes a click, not farther away than `room`, all in units. Nothing if
   * there is none.
   */
  near(x: number, y: number, room: number): { x: number; y: number } | undefined
  /**
   * The place on the original's control panel for one on ours, which can be larger and in two
   * columns. `beyond`: a drag began there and goes on beside it.
   */
  inPanel(x: number, y: number, beyond?: boolean): { x: number; y: number } | undefined
  /**
   * A page of the menus that is larger than the window moves up by so many units. False: there is no
   * such page.
   */
  movePage(way: number): boolean
  /** Where a finger points, or none. There is no arrow then, only what hangs beside it. */
  touch(at?: { x: number; y: number }): void
  /** Somebody else has the pointer, such as a recorded player. We draw it then, not the browser. */
  guide(at: { x: number; y: number } | undefined): void
  readonly art: Art
  readonly ownRow: OwnRow
  /** A press here is on it, so it is carried out. The rules must not hear of the press then. */
  pressOwnRow(x: number, y: number): boolean
}

/**
 * A row of our own in the menu over a game: "Report a Bug". The rules do not know it, so a recorded game
 * plays the same without it.
 */
export interface OwnRow {
  /** What it does. Until then there is no such row. */
  act?: (() => void) | undefined
  /** A window of ours lies over the menu, so nothing of it is drawn. */
  covered: boolean
  /** A key goes down, by its scan code. True: it was for this row, and the rules must not hear of it. */
  takesKey(code: number): boolean
}

export interface Controls extends Part {
  /** W, A, S, D, Q and E have the original's meaning and do not move the camera. */
  originalKeys: boolean
  /** Whether the edge of the screen scrolls: always, only if the page fills the screen, or never. */
  edge: 'on' | 'full' | 'off'
  readonly ownKeys: OwnKeys
  /** Another window is in front: the game stands still, unless others play too. */
  readonly away: boolean
  /** The player uses his fingers. Then what he hits is larger, see `Screen.zoom`. */
  readonly fingers: boolean
  /** The player's hands on the camera, once per picture. */
  move(dt: number): void
  /**
   * Before each tick: tell the rules what is under the pointer, or under a waiting click. A recorded game
   * answers whether a turn belongs to it.
   */
  aim(): boolean | void
  /** Waiting clicks and keys. The rules call it where the original reads its input. */
  deliver(): void
}

export interface Sound extends Part {
  /** A cue of the original by its number. `object` is an address, flags as in `play_sound`. */
  play(cue: number, object?: number, flags?: number): void
  /** The sample of each cue, for mods. */
  readonly cues: Places<Cue>
  /** It is also heard while another window is in front. */
  behind: boolean
}

export interface Files {
  /** Fetch packs of game files, such as `core`, `mission 5`, `demo 1` or `sounds c`. */
  load(...packs: string[]): Promise<void>
  /** The same, but in their order, and only while nobody waits for anything else. */
  later(...packs: string[]): Promise<void>
  /**
   * Let go of all other packs, but not of those that somebody waits for. They go the next time. Who
   * loads one again gets it from the browser's cache as a rule.
   */
  keep(...packs: string[]): Promise<void>
  /** A file in memory, mods first. Lower case, such as `data/hfx0-0.dat`. */
  read(path: string): Uint8Array | undefined
  set(path: string, content: Uint8Array): () => void
}

/** New windows over the game. What the original has is a `Layout`. */
export interface Windows {
  /** Shows a component until the answer is called. An error takes only this window away. */
  add(name: string, content: React.ComponentType): () => void
  /** React for those who bring their own code, and what app/windows offers with it. */
  react(): Promise<typeof React & WindowTools>
}

/** For components, see app/docs/settings.md. */
export interface WindowTools {
  /** Something of the game. The component is drawn anew when it is another one. */
  useGame<T>(read: (game: Game) => T): T
  /** Ready-made parts in the look of the original. */
  parts: typeof Parts
}

/** Red, green, blue and opacity of every pixel. One pixel is a unit. */
export interface Drawn {
  width: number
  height: number
  pixels: Uint8ClampedArray<ArrayBuffer>
}

/** Pictures and letters of the original for windows that are not painted. */
export interface Art {
  /** Another number: a mission or a mod has brought other colours or pictures. */
  readonly edition: string
  pictures(): Record<ArtName, Drawn>
  /** The letters of a font from the space on, and the height of a line. */
  letters(font: 'small' | 'plain' | 'large'): { height: number; letters: Drawn[] }
}
/** Buttons and the like are frames, so that they fit around everything. */
export type ArtName =
  | 'glass'
  | 'button'
  | 'button-held'
  | 'button-lit'
  | 'tab'
  | 'tab-open'
  | 'tab-lit'
  | 'bar'
  | 'knob'
  | 'knob-lit'
  | 'handle'
  | 'handle-lit'

/** The keys of the player's own, for the page that changes them. */
export interface OwnKeys {
  /** What can have another key, with the name of its key now. */
  list(): readonly { action: number; name: string; key: string }[]
  /** False: this key cannot be had. Who had it gets the one that is free now. */
  change(action: number, event: KeyboardEvent): boolean
  reset(): void
}

/** What a player says about something that is wrong. */
export interface Complaint {
  kind: string
  /** It can be seen right now. */
  visible: boolean
  words: string
}
/** What the window for reports shows and does. app/developer/report.ts makes it. */
export interface Report {
  /** What kinds there are, with their words. */
  readonly kinds: readonly (readonly [kind: string, label: string])[]
  /** What was chosen and typed so far. It stays when the window closes, until it is saved. */
  readonly complaint: Complaint
  /** The game has stopped with this error, and there are these ways to go on. */
  readonly stopped?: {
    readonly error: string
    readonly ways: readonly (readonly [label: string, go: () => void])[]
  }
  /** What is in the file, in a sentence. */
  readonly content: string
  /** Makes the file and hands it to the browser. The answer is its name. */
  save(): Promise<string>
  /** Who gets the file: opens him in Discord, or copies his number there. */
  readonly address: string
  copyId(): Promise<void>
  close(): void
}

/** What the lists of saved games show. */
export interface Save {
  /**
   * 1 to 8 are the player's places, 9 the quick save, 10 and 11 the automatic ones. Then come the same
   * three for each other tab that is open.
   */
  slot: number
  /** As the original's lists show it: places 9 to 11 have fixed ones. */
  name: string
  /** 0 for the star map. */
  mission: number
  /** When it was saved, in milliseconds as in `Date.now()`. */
  date: number
}

export interface Saves {
  /** Over when the browser has given back what it keeps. Until then the lists are empty. */
  readonly opened: Promise<void>
  /** All that can be loaded, by place. */
  list(): Save[]
  newest(): Save | undefined
  /** Save the game that runs, or the star map that is open. False if it did not work. */
  save(slot: number, name?: string): boolean
  /** Load it, in place of what is on. False if there is no such save: then nothing happens. */
  load(slot: number): boolean
  remove(slot: number): void
  /** Load what this page has saved or loaded last, after an error. False if there is nothing. */
  goBack(): boolean
  /**
   * The automatic save. The game does not notice it. It never takes the place of a campaign that
   * has come further. `now`: the page may close at any moment.
   */
  auto(now?: boolean): void
  /** A save as a file to keep. */
  file(slot: number): Promise<Blob | undefined>
  /** Puts such a file into the first empty place. Without an answer it is no save or all are full. */
  add(file: Blob): Promise<number | undefined>
}

/**
 * What an element of the interface shows now. It only reads, and gives the same for the same memory.
 * It can be the very same items: who wants to change one copies it. Hooks get copies.
 * The rules know the pointer on their own screen only. `pointer` says where it is on ours, in units,
 * once it has moved.
 */
export type Layout = (game: Game, screen: Screen, pointer?: { x: number; y: number }) => Item[]
/** What a named action does, with the key's or mouse button's state. */
export type Action = (game: Game, down: boolean) => void
/** Chooses the sample for a cue, or none. */
export type Cue = (game: Game, object: number, flags: number) => number | undefined

/** What a mod gets. Everything it adds goes away with it. */
export interface Api extends Pick<Mod, 'hook' | 'on'> {
  game: Game
  /** Replace or add a game file. */
  file(path: string, content: Uint8Array): void
  layout: Access<Layout>
  action: Access<Action>
  cue: Access<Cue>
  /** They go away with the mod. A second React in the page would break the hooks of the first. */
  windows: Windows
  settings: Settings
  three: typeof THREE
  tsl: typeof TSL
}

/** A mod's way to one group of places: add one with a new name, or hook one of ours. */
export interface Access<T extends (...given: never[]) => unknown> {
  add(name: string, content: T): void
  hook(name: string, hook: PlaceHook<T>): void
}
