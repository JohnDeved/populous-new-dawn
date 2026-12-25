/** What the info panels show: people, wood, bars and buttons, out of the records of the rules. */
import type { Game } from '../../../game/game.ts'
import type { Records } from '../../../game/names.ts'
import type { colour } from '../looks.ts'
import { rowOf } from '../panel/parts.ts'

export type Thing = Records['object']
export type Helper = Records['panel_helper']

/** `object.class` */
export const [PERSON, BUILDING, VEHICLE, SCENERY, EFFECT, PLAN, HELPER] = [1, 2, 4, 5, 7, 9, 10]
/** `panel_helper.kind`: the kinds that differ from others of their class. */
const [WORSHIP, TRAINING, WORKSHOP, OTHER_BUILDING, ATTACKED] = [3, 5, 6, 7, 11]
const [VAULT, PRISON] = [13, 14]
/** `panel_helper.bars` */
const [GROWTH, BIRTHS] = [1, 2]
/** `building.model` */
const [VAULT_MODEL, PRISON_MODEL] = [0x12, 0x13]
/** `building.building_flags`: a person pays for his training, and the building is taken down. */
const [TRAINS, GOES] = [0x80, 0x8000]
/** `object.flags3`: bars and missing wood blink. */
const BLINKS = 0x1000
/** `trigger.flags`: it can be used, and only by the Shaman. So are some kinds. */
const [READY, FOR_SHAMAN] = [1, 0x10]
const SHAMAN_KINDS = [3, 4, 5]
/** `vehicle.navigation_flags`: people can get out here. */
const CAN_LEAVE = 0x100000
/** `load_level_flags`: nothing may be taken down. */
const KEEP_BUILDINGS = 0x4000000
/** Where a swamp counts whom it has swallowed. The record `effect` has no name for it. */
const SWALLOWED = 0x70
/** The picture of a person without orders. */
const IDLE = 39
/** A person has so many orders at most. */
export const ORDERS = 8

/** Texts that explain a part of a panel. */
export const TEXT = {
  orders: 0x354,
  health: 0x355,
  wood: 0x356,
  planWood: 0x357,
  planPeople: 0x358,
  inside: 0x359,
  guard: 0x35a,
  worshippers: 0x35b,
  takeDown: 0x35c,
  leave: 0x35d,
  births: 0x35e,
  training: 0x35f,
  growth: 0x361,
  worship: 0x362,
  rests: 0x363,
}

interface Bar {
  value: number
  most: number
  ink: Parameters<typeof colour>[1]
  text: number
}

/** What a panel has to show. */
export interface Content {
  bars: Bar[]
  /** Mana that a training costs, and how much has come. */
  cost: number
  paid: number
  /** Pictures of what a person does and will do. */
  orders: number[]
  places: number
  taken: number
  wood: number
  woodThere: number
  /** It can be taken down, and it is. */
  button: boolean
  goes: boolean
  /** People can leave it, and there is land for them. */
  leave: boolean
  canLeave: boolean
  blinks: boolean
  /** Only the Shaman can take the places. */
  forShaman: boolean
  /** Nobody can pray here for some time. */
  rests: boolean
}

const logs = (wood: number) => Math.trunc(wood / 100)

export function contentOf(game: Game, object: Thing, helper: Helper): Content {
  const { rules, globals } = game
  const { address } = object
  const content: Content = {
    bars: [],
    cost: 0,
    paid: 0,
    orders: [],
    places: 0,
    taken: 0,
    wood: 0,
    woodThere: 0,
    button: false,
    goes: false,
    leave: false,
    canLeave: false,
    blinks: false,
    forShaman: false,
    rests: false,
  }
  const blinks = (object.flags3 & BLINKS) !== 0
  switch (object.class) {
    case PERSON: {
      const person = game.view('person', address)
      content.orders = ordersOf(game, person)
      const { life: value, max_life: most } = person
      content.bars.push({ value, most, ink: 'white', text: TEXT.health })
      break
    }
    case PLAN: {
      const plan = game.view('building_plan', address)
      const type = buildingType(game, plan.building_model)
      const building = game.object(plan.building, 'building')
      content.button = plan.building !== 0
      content.goes = plan.building !== 0 && Boolean(building!.building_flags & GOES)
      content.taken = plan.worker_count
      content.places = type.builders_maximum
      content.woodThere = logs(plan.timber)
      content.wood = logs(type.wood_cost)
      content.blinks = blinks
      break
    }
    case VEHICLE: {
      const vehicle = game.view('vehicle', address)
      content.taken = vehicle.passenger_count
      content.places = vehicleType(game, vehicle.model).seats
      content.leave = true
      content.canLeave = content.taken > 0 && Boolean(vehicle.navigation_flags & CAN_LEAVE)
      break
    }
    case EFFECT:
      content.taken = rules.data.getInt16(address + SWALLOWED, true)
      content.places = globals.swamp_people
      break
    case HELPER:
      content.taken = Number(helper.guard !== 0)
      content.places = 1
      break
    case SCENERY:
      if (helper.kind === WORSHIP) prayers(game, object, content)
      else content.wood = content.woodThere = logs(helper.wood)
      break
    case BUILDING:
      buildingContent(game, game.view('building', address), helper, content)
  }
  if (globals.load_level_flags & KEEP_BUILDINGS) content.button = content.goes = false
  content.bars = content.bars.filter(({ most }) => most)
  return content
}

const buildingType = (game: Game, model: number) =>
  rowOf(game, game.globals.unit_type_array_building, 'unit_type_building', model)
const vehicleType = (game: Game, model: number) =>
  rowOf(game, game.globals.unit_type_array_vehicle, 'unit_type_vehicle', model)

function buildingContent(
  game: Game,
  building: Records['building'],
  { kind, bars }: Helper,
  content: Content
): void {
  const { globals, rules } = game
  const type = buildingType(game, building.model)
  const goes = (building.building_flags & GOES) !== 0
  const own = building.tribe === globals.player_tribe
  const blinks = (building.flags3 & BLINKS) !== 0
  if (kind === VAULT) return prayers(game, game.view('object', building.address), content)
  if (kind === ATTACKED) {
    content.taken = 1
    content.places = 1
    return
  }
  if (![TRAINING, WORKSHOP, OTHER_BUILDING, PRISON].includes(kind)) return
  content.taken = building.inside
  content.places = type.slots
  if (kind === PRISON) return
  content.button = kind !== OTHER_BUILDING || own
  content.goes = goes && content.button
  if (kind === TRAINING && building.building_flags & TRAINS) {
    content.cost = building.training_cost << 12
    content.paid = building.stored_mana << 12
    content.blinks = blinks
  }
  if (kind === WORKSHOP) {
    content.woodThere = logs(building.progress)
    content.wood = logs(vehicleType(game, type.product).wood)
  }
  if (kind !== OTHER_BUILDING) return
  if (bars & BIRTHS) {
    const most = rules.call('birth_work_needed', building.tribe, building.model)
    content.bars.push({ value: building.progress, most, ink: 'green', text: TEXT.births })
  }
  if (bars & GROWTH) {
    const { growth: value } = building
    content.bars.push({ value, most: type.growth_needed, ink: 'red', text: TEXT.growth })
    content.blinks = blinks
  }
}

/** A Stone Head or a Vault: who prays, and how far they are. */
function prayers(game: Game, object: Thing, content: Content): void {
  const { rules, globals } = game
  const address = rules.call('vault_trigger', object.address)
  if (!address) return
  const trigger = game.view('trigger', address)
  const { wanted_people: people, restart_delay: delay, restart_timer: left } = trigger
  content.taken = rules.data.getInt16(trigger.people_by_tribe + 2 * globals.player_tribe, true)
  content.places = people
  content.rests = !(trigger.flags & READY)
  content.forShaman = Boolean(trigger.flags & FOR_SHAMAN) || SHAMAN_KINDS.includes(trigger.kind)
  if (content.rests) {
    const value = left && delay - left
    content.bars.push({ value, most: delay, ink: 'red', text: TEXT.rests })
  } else {
    const most = trigger.work_needed * people * people
    content.bars.push({ value: trigger.work, most, ink: 'red', text: TEXT.worship })
  }
}

/** Pictures of the orders of a person. */
function ordersOf({ rules }: Game, person: Records['person']): number[] {
  if (!person.order_state) return [IDLE]
  return rules.borrow(5 * ORDERS, at => {
    const icons = at + ORDERS
    const count = rules.call('person_order_icons', person.address, at, icons)
    return Array.from({ length: count }, (_, i) => rules.data.getUint32(icons + 4 * i, true))
  })
}

/** Gives one after the other who stands on the places, with the number of his entry. */
export function* standing(
  game: Game,
  object: Thing,
  helper: Helper
): Generator<{ person: Records['person'] | undefined; entry: number } | undefined> {
  const { rules, globals, player } = game
  const { address, model } = object
  const list = (places: number, count: number) =>
    Array.from({ length: count }, (_, i) => rules.data.getUint16(places + 2 * i, true))
  let ids: number[] = []
  switch (object.class) {
    case BUILDING: {
      if (model === VAULT_MODEL || model === PRISON_MODEL) {
        const shaman = player.shaman ? game.view('person', player.shaman) : undefined
        // In a Vault she studies
        const there =
          model === PRISON_MODEL || (shaman?.state === 10 && shaman.order_state === 0x21)
        for (let entry = 0; ; entry++) yield { person: there ? shaman : undefined, entry }
      }
      const { attacker } = helper
      if (
        object.tribe !== globals.player_tribe &&
        rules.call('find_building_attacker', address, globals.player_tribe)
      ) {
        for (;;) yield { person: game.object(attacker, 'person'), entry: attacker }
      }
      ids = list(game.view('building', address).occupants, 6)
      break
    }
    case VEHICLE:
      ids = list(game.view('vehicle', address).seats, 5)
      break
    case PLAN:
      ids = list(game.view('building_plan', address).builders, 20)
      break
    case HELPER:
      yield { person: game.object(helper.guard, 'person'), entry: helper.guard }
      return
    case SCENERY:
      for (let entry = 0; ; entry++) {
        const found = rules.borrow(4, at => {
          rules.data.setInt32(at, entry, true)
          const person = rules.call('next_worshipper', address, at, globals.player_tribe)
          entry = rules.data.getInt32(at, true)
          return person
        })
        yield { person: found ? game.view('person', found) : undefined, entry }
      }
  }
  for (const [entry, id] of ids.entries())
    if (id) yield { person: game.object(id, 'person'), entry }
}
