/**
 * What the parts of the app offer each other. Types only.
 *
 * The parts never import each other. They read the game's memory and meet through these
 * types, and main.tsx hands them over.
 */
import type * as React from 'react'
import type * as THREE from 'three/webgpu'
import type { Tick } from '../bridge/clock.ts'
import type { Game, Mod, Pointed } from '../bridge/game.ts'
import type { Records } from '../bridge/names.ts'
import type { PlaceHook, Places } from '../bridge/places.ts'
import type * as Items from './interface/items.ts'
import type { Box, Item } from './interface/items.ts'
import type * as Kit from './picture/kit.ts'
import type * as Parts from './windows/parts/parts.tsx'

/** What the window of `?cheats` presses in place of the key for cheats, so it works with any keys of the player's own. */
export type CheatWindow = 'Cheats'

/** What the main loop calls. */
export interface Part {
  /** A new mission or a loaded save stands in memory. Forget everything from before. */
  mission?(): void | Promise<void>
  /**
   * A screen without a world begins, see app/flow.ts. `interface_state` says which: 7 the menus,
   * 10 the star map, 12 the credits.
   */
  screen?(): void | Promise<void>
  /** After each tick of the engine. */
  tick?(tick: Tick): void
  /** Take over the places of everything that moves with the turns, see bridge/clock.ts. */
  turn?(): void
  /** Once per picture. */
  draw?(moment: Moment): void
}

/** One picture. All parts use the same numbers, so nothing slides against anything else. */
export interface Moment {
  /** Seconds since the last picture. */
  dt: number
  /** 0 to 1 between the last two ticks. Below 0: still on the way to the first of them, see bridge/clock.ts. */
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
  /** Number of the view, see docs/original/drawing.md. */
  preset: number
  /** 0 on the ground, 1 at the world view. */
  globe: number
  shake?: { x: number; y: number; angle: number }
  /** With the free zoom of 2D-HD: how far away the eye is, and the size of the world. In camera units. */
  back?: number
  /** How far out the free zoom is: as `back`, but the same at the whole world however much a view shows. */
  far?: number
  radius?: number
  /** It looks at a point so high over the map. */
  raise?: number
}

/**
 * Where a player looks, for another window with another look: the middle of the picture, the direction, and how
 * far away he is. What does not fit there, such as a zoom between two views, comes as near as it can.
 */
export interface Look extends Pick<Camera, 'x' | 'y' | 'angle'> {
  /** -1 near, 0 the normal view, 1 the high one, 2 the whole world, and all between them. */
  zoom: number
  /** So many degrees more than usual he looks down. Only the free zoom has it. */
  tilt: number
  /** The view that he has, or that he is on his way to: 0 near, 1 normal, 2 high, 3 the world view. */
  view: number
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
  /** A match runs, and he can write to the others. */
  talks?: boolean | undefined
  /**
   * So much larger than the world is what a mission shows over it: `seen`, and more if the player uses
   * his fingers. Its layouts get a screen of their own from `enlarged` (app/screen.ts), where it is 1.
   */
  zoom: number
  /** So much smaller than at 640 x 480 the player wants the world, to see more of it. */
  seen: number
  /** From this row on the control panel goes on in a second column. 0: it has only one. */
  fold: number
  /** So much wider the control panel is drawn than in the original at 640 x 480. 1 as a rule. */
  stretch: number
  /** The same for everything on this screen. Only that of the panel has it, see `panelOf` (app/screen.ts). */
  across: number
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

/** A game beside the one that is shown, see app/match/ghost.ts. */
export interface Ghost {
  readonly game: Game
  /**
   * Goes to the same moment. `since`: so many turns after the last one of the game that is shown, or before it. Calls
   * `turned` after each turn, and gives how much of the last one is over. Nothing: he had no picture then, or it is not
   * that far yet.
   */
  show(since: number, turned: () => void): number | undefined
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
  /**
   * For the free zoom: the place of the map at this height that another camera has at a place of the screen. It
   * comes in `found`. False: only sky is there.
   */
  landAt(
    camera: Camera,
    screen: Screen,
    x: number,
    y: number,
    height: number,
    found: { x: number; y: number }
  ): boolean
  /** What is at this place of the screen, in units. */
  pick(x: number, y: number): Pointed
  /** What of the world is in view, for the sound. */
  readonly heard: Heard
  /** How far the free zoom has left the land behind, 0 to 1: nothing is heard from there. */
  readonly far: number
  /** Where the round map belongs, in units. The control panel sets it. */
  mapAt?: { x: number; y: number; width: number; height: number }
  /** The place of the map to which the player drags a selection box now. The controls set it. */
  boxEnd?: Pointed['ground'] | undefined
  /** What one player saw of the match that is shown: people are also drawn where he saw them, if that was not there. */
  ghost?: Ghost | undefined
  /** Draws over the world in every picture, once `project` knows where all is. The interface sets it. */
  over?: (card: Card, moment: Moment) => void
  /** How it looks now. */
  readonly looks: Readonly<Looks>
  /** The time of the day, only for the eye. */
  readonly sky: Sky
  /** Some of it is to look different, now or a moment later. */
  change(looks: Partial<Looks>): void
  /** Over when all that was asked for so far is seen, or has failed. */
  readonly settled: Promise<void>
  /** Whether it is over. Until then a mission would wait too. */
  readonly isSettled: boolean
  /** What `smooth` comes to here, if it is left to us. */
  readonly smooth: Exclude<Smooth, 'automatic'>
  /** What it would come to with all else that is chosen, also before the picture has it. */
  readonly automatic: Exclude<Smooth, 'automatic'>
  /** The same for `sharpness` in this window. */
  readonly autoSharpness: number
  /** The card has too much to do: `sharpness` comes to so many steps less while it is left to us. */
  eased: number
  /** Whether it is left to us, and so `eased` changes something. */
  readonly canEase: boolean
  /** So many pixels the world has after so many steps. */
  pixelsAt(steps: number): number
  /** The time of the card, see app/picture/card.ts. */
  readonly card: CardClock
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
  /** Shaders are being built, and nothing new is drawn. The game waits for it too. */
  readonly dresses: boolean
  /** The player has chosen another look, and it takes a while. Something should cover the picture. */
  readonly changes: boolean
  renew(): void
  /** For measuring. Another one after the card was lost. */
  inside(): Inside | undefined
  /** What mods add to it. */
  readonly own: OwnPicture
}

/** Changes of the picture that are not files. Each answers with what takes it back. */
export interface OwnPicture {
  /** A tile of the models in full colour, 32 x 32. It stands for one of the 256 of the landscape. */
  tile(number: number, tile: Drawn, complain: Complain): () => void
  /** Things of your own in the world. It is called again when the graphics card was lost. */
  layer(make: (world: World) => Part, complain: Complain): () => void
  /** Another colour for all of the land, the models and so on: a shader between theirs and the screen. */
  shade(what: Shaded, shade: Shade, complain: Complain): () => void
  /** Reads a PNG. */
  read(png: Uint8Array): Promise<Drawn>
}
export type Complain = (error: unknown, name: string) => void

/**
 * What a shade can change: the ground and the sea, closed faces of models, everything half transparent
 * with people and trees, the sky, and at last the whole world without the interface.
 */
export type Shaded = 'land' | 'models' | 'sorted' | 'sky' | 'world'
/** Red, green and blue from 0 to 1, as the original's palette has them. `kit.tsl` has what to do with it. */
export type Shade = (colour: THREE.Node<'vec3'>, kit: typeof Kit) => THREE.Node<'vec3'>

/** For a layer of a mod. */
export interface World {
  /** The parts of Three.js and of TSL that are in the page, see kit.ts and tsl.ts. */
  kit: typeof Kit
  /**
   * A thing that stands in the world like a model: x to the right, y up, z away, 256 for the width of a
   * cell. `colour` is a number such as 0xff0000, or a node.
   */
  thing(shape: THREE.BufferGeometry, colour: number | THREE.Node<'vec3'>): Thing
  /** A mesh with a material of your own, or a group of them. Its `vertexNode` can use `onScreen`. */
  add(mesh: THREE.Object3D): void
  /** From a place on the map (x, y and height) to the screen, behind and in front of all else as it should. */
  onScreen(place: THREE.Node<'vec3'>): THREE.Node<'vec4'>
  /** Where an object is seen now, between its last two turns. */
  whereIs(id: number, turnPart: number): { x: number; y: number; height: number } | undefined
}
export interface Thing {
  readonly mesh: THREE.Mesh
  /** A place on the map. `angle`: 2048 around. */
  place(x: number, y: number, height: number, angle?: number): void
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
  /** The world has so many pixels for one of the window, along each side. 'auto': see `sharpnessFor`. */
  sharpness: 'auto' | number
  /** So much smaller the world is than the interface: 1 shows as much as 640 x 480, 2 as 1280 x 960. */
  seen: number
  tube: Tube
  /** Modern light on hard pixels, see app/docs/2d-hd.md. */
  hd: 'off' | HdLevel
  /** How soft the distance is, and how much bright things glow, from 0 to 2. 1 is usual. */
  hdBlur: number
  hdGlow: number
  hdWeather: Weathers
}
/** The weather of 2D-HD: one that comes and goes, always the same one, or none. */
export type Weathers = 'changing' | 'clear' | 'sun' | 'rain' | 'storm' | 'snow' | 'off'

/** The time of the day and the wind in 2D-HD. Anybody may write it, at any time. */
export interface Sky {
  /** 0 to 24. Each mission begins at an hour of its own. */
  hour: number
  /** The time goes on, and a day takes so many minutes of the game. */
  runs: boolean
  minutes: number
  /** So many times stronger than its own the wind of any weather is. */
  wind: number
}

/** How much the look 2D-HD asks of the card. */
export type HdLevel = 'low' | 'medium' | 'high'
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
   * height is seen at its sides, from above. The line between them is straight. `unitWidth`
   * and `unitHeight`: whole pixels of a unit, before they are brought to the size of the box.
   */
  sheet(
    sheet: Sheet,
    x: number,
    y: number,
    width: number,
    height: number,
    unitWidth: number,
    unitHeight: number,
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
  /** One short sentence, if the label is not enough. It can say more about the value. */
  hint?: string | ((value: T) => string)
  /** What there is to choose, or from, to and step of a slider. Neither: on and off. */
  choices?: readonly (readonly [value: T, label: string])[]
  range?: { from: number; to: number; step: number; show?(value: number): string }
  /** What a new player gets. */
  standard: T
  /** Carries it out at once, also when the page starts. */
  set(value: T): void
  /** Not here, for example on this device: then it is grey, with this reason. */
  missing?(): string | undefined
  /** It changes how the game goes, so a recorded game says when it is not the standard. */
  engine?: boolean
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

/** Milliseconds that the card takes for a picture of 2D-HD at the least and at the most, 0 if the browser does not tell. */
export interface CardClock {
  readonly least: number
  readonly most: number
  /** Around all work of the page for a picture. */
  begin(): void
  end(): void
}

/** What the performance display looks at. */
export interface Inside {
  renderer: THREE.WebGPURenderer
  /** The clock of the card. */
  timer: THREE.GPUTimer
  layers: Record<string, Part>
  /** What all layers share. With `hd` while the picture is in 2D-HD. */
  stage: object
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
  /**
   * The wheel has turned by so many units, or has made so many whole notches with this event. True: a
   * page or a list scrolls with it, so the view does not change.
   */
  wheel(by: number, notches: number): boolean
  /**
   * What the engine wants to know of it. `screen` is there if the message box or a message tab has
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
  /** Every element by its name, for mods. */
  readonly layouts: Places<Layout>
  /** Short ways to write what an element shows. */
  readonly items: typeof Items
  readonly ownRow: OwnRow
  /** A press here is on it, so it is carried out. The engine must not hear of the press then. */
  pressOwnRow(x: number, y: number): boolean
}

/**
 * A row of our own in the menu over a game: "Report a Bug". The engine does not know it, so a recorded game
 * plays the same without it.
 */
export interface OwnRow {
  /** What it does. Until then there is no such row. */
  act?: (() => void) | undefined
  /** A window of ours lies over the menu, so nothing of it is drawn. */
  covered: boolean
  /** A key goes down, by its scan code. True: it was for this row, and the engine must not hear of it. */
  takesKey(code: number): boolean
}

export interface Controls extends Part {
  /** W, A, S, D, Q and E have the original's meaning and do not move the camera. */
  originalKeys: boolean
  /** Whether the edge of the screen scrolls: always, only if the page fills the screen, or never. */
  edge: 'on' | 'full' | 'off'
  /** The views of the original, also where the player could zoom without steps, as in 2D-HD. */
  originalCamera: boolean
  /** How far the view goes while the middle button drags it, 1 as in the original. */
  dragSpeed: number
  /** Also with the free zoom the middle button moves the land, as in the original. Else it turns the view there. */
  wheelMoves: boolean
  /** How fast keys and the edge of the screen move the view, 1 as in the original. */
  moveSpeed: number
  /** How fast keys turn the view, 1 as in the original. With `turnsFaster` Shift doubles it. */
  turnSpeed: number
  turnsFaster: boolean
  /** A double click on an own person chooses all of his kind around him. */
  doubleClick: boolean
  /** The wheel of the mouse zooms. Lists and pages always hear it. */
  wheelZooms: boolean
  readonly ownKeys: OwnKeys
  /** Another window is in front: the game stands still, unless others play too. */
  readonly away: boolean
  /** The player uses his fingers. Then what he hits is larger, see `Screen.zoom`. */
  readonly fingers: boolean
  /** The player's hands on the camera, once per picture. */
  move(dt: number): void
  /**
   * Before each tick: tell the engine what is under the pointer, or under a waiting click. A recorded game
   * answers whether a turn belongs to it.
   */
  aim(): boolean | void
  /** Waiting clicks and keys. The engine calls it where the original reads its input. */
  deliver(): void
  /** Something waits that should not wait for the time of the next tick, see bridge/clock.ts. */
  readonly hurries?: boolean
  /** Once per picture in a mission, after its ticks: clicks on the world that still wait, and need no tick. */
  hear?(): void
  /** The land under the pointer now. Nothing if something of the interface is there. */
  land?(): Pointed['ground']
  /** What keys do that the original has nothing on: ours, and those of mods. Missing: no hands. */
  readonly actions?: Actions
}

/** What a key does, by name. The page Controls of the settings shows those with a label. */
export interface Actions extends Places<Action> {
  /** A key for an action: a letter, a digit or `KeyboardEvent.code`, such as `B`, `Ctrl+B` or `F6`. */
  bind(name: string, key: Bound): () => void
}
export interface Bound {
  label: string
  /** One that the game does not use, or the action has none. The player can choose another. */
  key: string
  /** Also in the menus, and while the game takes no input. */
  always?: boolean
  /**
   * It acts when the key goes down, and not in the next tick, and does not hear when it comes up. Only for what does
   * nothing in the engine.
   */
  atOnce?: boolean
  /** It also works while Shift is held, unless something else is on the key with Shift. */
  withShift?: boolean
  /** Its heading on the page Controls. Without one it stands with the other keys. */
  group?: string
  /**
   * Its moment. Anything else can be on its key, and has it at all other times. Only what has the same moment cannot.
   * While nothing else is there the key is for it alone.
   */
  when?: () => boolean
  /** In version 1.5 it acts when the key comes up. So beside something that is always there one press would do both. */
  onLetGo?: boolean
}

export interface Sound extends Part {
  /**
   * A cue of the original by its number, or one of a mod by its name. `object` is an address, flags as
   * in `play_sound`.
   */
  play(cue: number | string, object?: number, flags?: number): void
  /**
   * A sound as a file of the game, `sound/effects/N`. From a file that the browser can play, or from
   * numbers from -1 to 1, 22,050 of them in a second.
   */
  sample(content: Uint8Array | Float32Array): Promise<Uint8Array>
  /** The sample of each cue, for mods. */
  readonly cues: Places<Cue>
  /** It is also heard while another window is in front. */
  behind: boolean
  /** Also needed once where there are no pictures, or nothing new is heard. */
  draw(moment?: Moment): void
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
  set(path: string, content: Uint8Array | FileChange): () => void
}
/** Gets what a file has, or nothing if there is none, and gives what it shall have. It must not write into it. */
export type FileChange = (before: Uint8Array | undefined) => Uint8Array | undefined

/** New windows over the game. What the original has is a `Layout`. */
export interface Windows {
  /** Shows a component until the answer is called. An error takes only this window away. */
  add(name: string, content: React.ComponentType, complain?: Complain): () => void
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
  letters(font: 'small' | 'plain' | 'large'): Letters
  /** What the menus before a game are made of, for a window of this size in CSS pixels. Needs the pack `menu`. */
  menu(width: number, height: number): Promise<MenuArt>
}
export interface Letters {
  height: number
  letters: Drawn[]
}
export interface MenuArt {
  /** Rows, and the one under the pointer. */
  letters: Record<'plain' | 'lit', Letters>
  /** Of each letter, black. */
  shadows: Drawn[]
  /** It fills the window. */
  wall: Drawn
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

/** A key that goes down, or a button at the side of a mouse, see app/mouse-keys.ts. */
export type KeyPress = Pick<
  KeyboardEvent,
  'code' | 'key' | 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey'
>

export interface KeyRow {
  action: number | string
  name: string
  key: string
  /** Another one for the same. */
  second: string
  group?: string
}
/** The keys of the player's own, for the page that changes them. */
export interface OwnKeys {
  /**
   * What can have another key, with the name of its key now, or nothing. What the original has no key for has a name
   * for `action`, and maybe a heading.
   */
  list(): readonly KeyRow[]
  /** False: this key cannot be had. Who had it gets the one that is free now. */
  change(action: number | string, event: KeyPress, isSecond?: boolean): boolean
  /** The name of what has this key now, and cannot share it with this action. */
  userOf(event: KeyPress, action: number | string): string | undefined
  /** The names of all others on this key. They share it with this action. */
  othersOn(event: KeyPress, action: number | string): readonly string[]
  /** All others that listen to this key, at whatever moment. To say why it cannot be had. */
  whoHears(event: KeyPress, action: number | string): readonly string[]
  /**
   * What a key does now that goes down, or comes up. The name of one of ours, or `row` and the number of one of the
   * original. Empty: nothing, and the engine is not to have it either. Undefined: it is for the engine.
   */
  press(event: KeyPress): string | undefined
  letGo(event: KeyPress): string | undefined
  /** The same for a button that clicks, 0 to 2 as the browser counts them. Only a key file puts something there. */
  click(button: number, held: number, down: boolean): string | undefined
  /** No key comes up any more. */
  forget(): void
  /** It has no key any more, or no second one. */
  clear(action: number | string, isSecond?: boolean): void
  /** As at first. `KeySets.keep` before that keeps those of the player. */
  reset(): void
  readonly sets?: KeySets
}
/** What came of a key file. */
export interface Opened {
  /** Keys that could not be taken, in words. */
  left: readonly string[]
  /** So many stood in the wrong list, where version 1.5 does not find them. */
  wrong: number
}
/** All keys at once. */
/** What belongs to the hands of a player beside his keys. */
export interface Habits {
  /** He has the original camera. */
  camera: boolean
  /** The wheel zooms. */
  wheel: boolean
}

export interface KeySets {
  /** To choose from, and which one it is now, if any. Each also chooses between W A S D and the original keys. */
  readonly names: readonly string[]
  readonly now: string | undefined
  /**
   * The set comes before the keys of mods. Gives those that are gone. What the player has made himself is kept,
   * and with it his habits.
   */
  choose(name: string, habits?: Habits): readonly string[]
  /** So many of what he had made himself before are kept, the last ones first. */
  readonly kept: number
  /** Keeps what he has now, if he has made it himself. */
  keep(habits: Habits): void
  /** Brings one back, and keeps what he has now. `gone`: those that could not be had. */
  bringOwn(place: number, habits?: Habits): { gone: readonly string[]; habits: Habits }
  readonly isOriginal: boolean
  /** All keys as the file `key_def.json` of version 1.5. */
  save(): string
  /** Takes the keys of such a file. Nothing if it is none. */
  open(text: string, habits?: Habits): Opened | undefined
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
  /** What the player is asked. */
  readonly asks: string
  /** What was chosen and typed so far. It stays when the window closes, until it is saved. */
  readonly complaint: Complaint
  /** The game has stopped with this error, and there are these ways to go on. */
  readonly stopped?: {
    readonly error: string
    readonly ways: readonly (readonly [label: string, go: () => void])[]
  }
  /** What is in the file, in a sentence. */
  readonly content: string
  /** That mods have run, in a sentence. */
  readonly mods?: string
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
   * 1 to 8 are the player's places, 9 a quick save, 10 and 11 automatic ones, and so on up to 20. The
   * tabs that are open share those.
   */
  slot: number
  /** As the original's lists show it: places from 9 on have fixed ones. */
  name: string
  /** 0 for the star map. */
  mission: number
  /** When it was saved, in milliseconds as in `Date.now()`. */
  date: number
}

/** A game that the automatic save has kept for the page that comes after this one. */
export interface KeptGame {
  slot: number
  /** Which game it is, see `Origin` in app/saves/saves.ts. */
  campaign: string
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
  /**
   * Loads what this page has saved or loaded last, after an error. Nothing if there is none, or if the
   * error has come again since that save was loaded so.
   */
  back(): (() => void) | undefined
  /**
   * The automatic save. The game does not notice it. It never takes the place of a campaign that
   * has come further. `now`: the page may close at any moment. Over when the save is in the list.
   */
  auto(now?: boolean): Promise<void>
  /** The same, over when the browser has it. Nothing if it has no room for it, or cannot keep it. */
  keep(): Promise<KeptGame | undefined>
  /** Goes on with such a game. Over when it is there. False: it is not here any more. */
  goOn(kept: KeptGame): Promise<boolean>
  /** A save as a file to keep. */
  file(slot: number): Promise<Blob | undefined>
  /** Puts such a file into the first empty place. Without an answer it is no save or all are full. */
  add(file: Blob): Promise<number | undefined>
}

/**
 * What an element of the interface shows now. It only reads, and gives the same for the same memory.
 * It can be the very same items: who wants to change one copies it. Hooks get copies.
 * The engine knows the pointer on its own screen only. `pointer` says where it is on ours, in units,
 * once it has moved.
 */
export type Layout = (game: Game, screen: Screen, pointer?: { x: number; y: number }) => Item[]
/** What a named action does, with the key's or mouse button's state. */
export type Action = (game: Game, down: boolean) => void
/** Chooses the sample for a cue, or none. */
export type Cue = (game: Game, object: number, flags: number) => number | undefined

/** mod.json. */
export interface ModInfo {
  /** Small letters, digits and `-`. It stays the same for good. */
  id: string
  name: string
  version: string
  by?: string
  about?: string
  /** The connection that it was written for, see `GAME` in app/mods/order.ts. */
  game: number
  /** The module, `main.js` as a rule. A mod with nothing but files needs none. */
  main?: string
  /** Mods that must run before it, with their lowest versions. */
  needs?: Record<string, string>
  /** Mods that come before it if they are there. */
  after?: string[]
  /** Names of its missions by their numbers, for the button that plays them. */
  missions?: Record<string, string>
  /** All of its files. Only for a mod that is added by the address of this file. */
  files?: string[]
}

/** The list of mods, for the page of the settings. */
export interface Mods {
  readonly all: readonly ModState[]
  /** The player is in a room or a match, or the page was opened for one: none runs, and none can be added. */
  readonly rests: boolean
  on(change: () => void): () => void
  /** Fetches the list. It is empty before, because without mods nobody needs it. */
  look(): Promise<void>
  /** On or off, now and for good. */
  set(id: string, on: boolean): void
  /** From an address, a zip file, or the files of a folder. It asks the player first. */
  add(from: string | File | readonly File[]): Promise<void>
  /** Takes one that the player has added out of the browser. */
  remove(id: string): void
  play(mission: number): void
}
export interface ModState {
  info: ModInfo
  /** The player wants it. */
  on: boolean
  runs: boolean
  /** Why it does not run, or was switched off. */
  problem?: string
  /** The player has added it, so he can take it away. */
  added: boolean
  missions: Record<string, string>
}

/** Values by name, for all that JSON can hold. */
export interface Keep {
  // oxlint-disable-next-line typescript/no-explicit-any -- the mod knows what it has kept
  get(name: string): any
  set(name: string, value: unknown): void
}

/** What a mod gets. Everything it adds through this goes away with it. See app/docs/mods.md. */
export interface Api extends Pick<Mod, 'hook' | 'on'> {
  readonly info: ModInfo
  /** The engine: read, call, give orders. What is written or hooked past this object stays. */
  readonly game: Game
  /** Other numbers in a record of the memory, such as the price of a spell, until the mod goes. */
  change<T extends { readonly address: number }>(
    record: T,
    values: Partial<Omit<T, 'address'>>
  ): void

  /** Replaces, changes or adds a file of the game. */
  file(path: string, content: Uint8Array | FileChange): void
  /** A file of the mod, by its path in its folder. */
  read(path: string): Uint8Array | undefined
  /** A mission of its own. */
  level(level: Level): void
  play(mission: number): void
  /** Another shape for a model, whenever a mission loads the models. */
  model(number: number, change: (model: Model) => void): void

  /** Every element of the interface. */
  readonly layout: Access<Layout>
  /** Short ways to write what an element shows. */
  readonly items: typeof Items
  /** Replaces a picture of a file such as `hfx0-0`, or adds a file with pictures of your own. */
  pictures(file: string, pictures: Drawn[] | Record<number, Drawn>): void

  readonly action: Access<Action> & { key(name: string, key: Bound): void }

  /** What a cue plays, by its number in `sound_cues`, or by a name of your own. */
  readonly cue: Access<Cue>
  /** Makes a sound that a cue can play, and gives its number. See `Sound.sample`. A file that is missing is an error. */
  sound(content: Uint8Array | Float32Array | undefined): Promise<number>
  hear(cue: number | string, object?: number): void

  readonly picture: {
    tile(number: number, tile: Drawn): void
    layer(make: (world: World) => Part): void
    shade(what: Shaded, shade: Shade): void
    read(png: Uint8Array): Promise<Drawn>
  }

  readonly windows: Windows
  /** They stand on the page Mods if they name no other, and their names are the mod's own. */
  readonly settings: Omit<Settings, 'add'> & {
    add(setting: Omit<Setting, 'page'> & { page?: string }): () => void
  }

  /** Stays in the browser. */
  readonly kept: Keep
  /** Stays with the game that runs: it is empty in a new mission, and comes back with a saved game. */
  readonly saved: Keep
  /** Something of your own to take back at the end, such as a timer. */
  done(undo: () => void): void
}

/** A mod's way to one group of places: add one with a new name, or hook one of ours. */
export interface Access<T extends (...given: never[]) => unknown> {
  add(name: string, content: T): void
  hook(name: string, hook: PlaceHook<T>): void
}

/** A model in memory. Numbers written here are seen at once. */
export interface Model {
  readonly record: Records['model']
  /** x to the right, y up and z away of each point. */
  readonly points: Int16Array
  readonly faces: readonly Records['facs0_struct'][]
}

/** Something that stands in a mission from the start. See docs/original/missions.md. */
export interface Placed {
  /** `object.class`: 1 a person, 2 a building, 5 scenery and so on. */
  class: number
  model: number
  /** -1: nobody's. */
  tribe?: number
  /** In cells, 0 to 128. */
  x: number
  y: number
  /** 2048 around. */
  angle?: number
}
export interface Level {
  /** 100 to 255. */
  number: number
  name: string
  /** Letter of the landscape, `c` if there is none. */
  land?: string
  /** Set of models, 2 or 6. */
  models?: number
  /** How many tribes take part, with Blue. */
  tribes?: number
  /** Scripts and attributes of the computer tribes, by the number of the original's `cpscr` files. */
  scripts?: number[]
  /** What Blue knows, by number. */
  spells?: number[]
  buildings?: number[]
  /** Height of the corner of each cell: 0 and below is sea, 1,024 a high mountain. */
  height(x: number, y: number): number
  objects: Placed[]
}

/** What the host of a match has chosen. The server only passes it on, so every page checks it. */
export interface RoomOptions {
  map: number
  seed: number
  /** Code of the room for the next match. */
  next: string
}
export interface RoomSeat {
  /** From 4 on. The seat can go to another one, and this stays with him. */
  number?: number
  name: string
  ready: boolean
  /** Has left, or was away for too long. */
  out: boolean
  /** Has a line now. */
  here: boolean
  /** Those with the same number are allies. */
  team: number
  /** The seat of another player with whom he would like to change. */
  wants?: number
  /** Way to the server and back in ms, as his page has measured it. */
  trip?: number
  /** Somebody else in the waiting room has a newer game. */
  old?: true
  /** His page loads a new version, and his place waits for him. */
  updates?: true
}
/** Somebody who only watches. `who` is his number, from 4 on. That of a player is his seat. */
export interface Watcher {
  who: number
  name: string
  trip?: number
  old?: true
  updates?: true
}
/** What stands in the waiting room for somebody whose game is old. */
export interface RoomUpdate {
  title: string
  text: string
  /** In place of Start and Ready. Nothing: it is on its way. */
  button?: readonly [name: string, act: () => void]
}
/** Another place in a room. A team without anybody, such as -1, is a new one. */
export interface RoomPlace {
  seat?: number
  team?: number
  watch?: true
}
export interface NetworkMap {
  map: number
  name: string
  players: 2 | 3 | 4
}
/** A map from above. `starts`: where each seat begins, in pixels from the top left corner. */
export interface MapPicture extends Drawn {
  starts: readonly { x: number; y: number }[]
}
export interface Talk {
  text: string
  /** Number of who has said it. Nobody: news of ours. */
  from?: number
  /** `performance.now()` */
  at: number
  /** Only the own team has heard it. */
  team?: boolean
}
/** A place of the map that somebody of the own team shows. */
export interface Beacon {
  from: number
  x: number
  y: number
  /** `performance.now()` */
  at: number
}

/** The room of a match: before it, during it and after it. */
export interface Room extends Part {
  /** `enters`: no answer yet. `loads`: the match comes. `ended`: the room page after a match. */
  readonly state: 'none' | 'enters' | 'waits' | 'loads' | 'plays' | 'ended'
  /** The seat is the tribe, and its start on the map. */
  readonly seats: readonly (RoomSeat | null)[]
  /** The teams that have somebody, each as a list of its seats. */
  readonly teams: readonly (readonly number[])[]
  /** Who watches. In a match a short break of a line is none here. */
  readonly watchers: readonly Watcher[]
  /** Your number: a seat, or from 4 on you watch. The host can watch too. -1: none. */
  readonly you: number
  readonly host: number
  readonly options: RoomOptions
  readonly maps: readonly NetworkMap[]
  readonly link: string
  readonly talk: readonly Talk[]
  /** What stands in the field of the chat. An update of the page keeps it. */
  readonly draft: string
  types(text: string): void
  /** Stands until it is over: a bad line, catching up, why a room cannot be entered. */
  readonly notice: string | undefined
  /** Way to the server and back in ms. */
  readonly trip: number | undefined
  /** The files of the chosen map are here, and the picture stands. */
  readonly loaded: boolean
  /** He has come to a match that is over, and `again` leads to where its players go on. */
  readonly goesOn: boolean
  readonly result: 'won' | 'lost' | undefined
  /** This page has no part in the match, and only watches it. Not in the room before it. */
  readonly watches: boolean
  /** In place of `result` for somebody who watches: these seats have won, or nobody because all have left. */
  readonly winners: readonly number[] | undefined
  /**
   * Seats that are not out, and the one whose panel and colours he sees. `watch` takes another one, or without a seat
   * nobody's eyes: then he has no panel.
   */
  readonly living: readonly number[]
  readonly eyes: number | undefined
  watch(seat?: number): void
  /** What the match waits for, in a sentence. Nothing: the host can start. */
  readonly missing: string | undefined
  /** Others here have an older game than this page. */
  readonly isNewest: boolean
  /** Before the match: this page has an old game. */
  readonly update: RoomUpdate | undefined
  /** It is made once. The first question brings its file, and `on` tells when it is there. */
  picture(map: number): MapPicture | undefined

  create(): void
  /** A code, or a link with one. False: that is none. */
  enter(link: string): boolean
  leave(): void
  /** The next room, with the same map and places. Who has stopped watching before the end watches again. */
  again(): void
  name(name: string): void
  /**
   * Before the match, for you, or of the host for `who`. A seat that is taken: the two change when the other one
   * wants yours too, or at once if you are the host. Your own seat takes the wish back. What does not work, such as
   * a place where none is free, does nothing.
   */
  move(to: RoomPlace, who?: number): void
  /** Of a player. The host is ready when he starts. */
  ready(on: boolean): void
  choose(options: Partial<RoomOptions>): void
  /** Of the host, before the match. */
  kick(who: number): void
  start(): void
  /** False: there is no line now, and nobody has got it. */
  say(text: string, toTeam?: boolean): boolean
  /** Others who play in the own team. */
  readonly allies: readonly number[]
  /** The last ones, the newest at the end. */
  readonly beacons: readonly Beacon[]
  /** Shows the own team this place of the map. Without allies it does nothing. */
  show(x: number, y: number): void
  /** Time for the clock of the page. Without a match it stays as it is. */
  time(milliseconds: number): number
  /** After each change of what stands above. The result ends that. */
  on(change: () => void): () => void
}
