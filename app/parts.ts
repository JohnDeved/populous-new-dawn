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
import type { Item } from './interface/items.ts'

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
}

export interface Picture extends Part {
  /** Place of a point of the map on the screen, in units, or nothing if it is behind. */
  project(x: number, y: number, height: number): { x: number; y: number } | undefined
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
  /** A mouse button goes down or up. True: the click is used up. */
  press(x: number, y: number, button: number, down: boolean): boolean
}

export interface Controls extends Part {
  /** The player's hands on the camera, once per picture. */
  move(dt: number): void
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
  /** Fetch packs of game files, such as `core` or `mission 5`. */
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
