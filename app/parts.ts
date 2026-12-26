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

/** What the main loop calls. */
export interface Part {
  /** A new mission or a loaded save stands in memory. Forget everything from before. */
  mission?(): void | Promise<void>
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
  /**
   * So much larger than the world is what a mission shows over it. Not 1 only if the player uses his
   * fingers. Its layouts get a screen of their own from `enlarged` (app/screen.ts), where it is 1.
   */
  zoom: number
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
  /**
   * A model for the encyclopaedia, with the next picture. It stands in the middle, two thirds
   * down. `scale` is the size of a unit of the model in pixels of the canvas.
   */
  drawModel(
    target: HTMLCanvasElement,
    model: number,
    angle: number,
    tribe: number,
    scale: number
  ): void
  /** Calls `draw` with the next picture. `target` lies over the whole window and gets its size. */
  drawOver(target: HTMLCanvasElement, draw: (card: Card, moment: Moment) => void): void
  /** For measuring. Another one after the card was lost. */
  inside(): Inside | undefined
}

/** What the graphics card can draw over the interface, from back to front. Places are units. */
export interface Card {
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
  /** A part of a picture in a box, turned to the left around its middle, 2048 for all around. */
  turned(
    number: number,
    part: Box,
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
  /** Name of the element at this place, in units. */
  at(x: number, y: number): string | undefined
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
}

export interface Controls extends Part {
  /** W, A, S, D, Q and E have the original's meaning and do not move the camera. Kept in the browser. */
  originalKeys: boolean
  /** Another window is in front: the game stands still, unless others play too. */
  readonly away: boolean
  /** The player uses his fingers. Then what he hits is larger, see `Screen.zoom`. */
  readonly fingers: boolean
  /** The player's hands on the camera, once per picture. */
  move(dt: number): void
  /** Before each tick: tell the rules what is under the pointer, or under a waiting click. */
  aim(): void
  /** Waiting clicks and keys. The rules call it where the original reads its input. */
  deliver(): void
}

export interface Sound extends Part {
  /** A cue of the original by its number. `object` is an address, flags as in `play_sound`. */
  play(cue: number, object?: number, flags?: number): void
  /** The sample of each cue, for mods. */
  readonly cues: Places<Cue>
}

export interface Files {
  /** Fetch packs of game files, such as `core`, `mission 5` or `sounds 5`. */
  load(...packs: string[]): Promise<void>
  /** A file in memory, mods first. Lower case, such as `data/hfx0-0.dat`. */
  read(path: string): Uint8Array | undefined
  set(path: string, content: Uint8Array): () => void
}

/** What an element of the interface shows now. It only reads, and gives the same for the same memory. */
export type Layout = (game: Game, screen: Screen) => Item[]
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
  react: typeof React
  three: typeof THREE
  tsl: typeof TSL
}

/** A mod's way to one group of places: add one with a new name, or hook one of ours. */
export interface Access<T extends (...given: never[]) => unknown> {
  add(name: string, content: T): void
  hook(name: string, hook: PlaceHook<T>): void
}
