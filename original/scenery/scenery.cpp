// One turn of everything that stands around, by its state.
#include "scenery/scenery.h"

#include "buildings/buildings.h"
#include "draw/draw.h"
#include "movement/movement.h"
#include "objects/objects.h"
#include "paths/wood.h"
#include "world/world.h"

constexpr u16 portal_model = 26;
constexpr i32 start_area = 7 * cell_size;
constexpr i32 longest_life_of_log = 10800;  // turns

static void show_own_model(Object &scenery) {
  const SceneryType &type = type_of_scenery(scenery);
  set_scenery_model(&scenery, type.draw_type, type.model);
}

/** One of four models, by its place. */
static u16 model_by_place(const Object &scenery) {
  const i32 x = i16(scenery.position.x) >> 6, y = i16(scenery.position.y) >> 6;
  return ((x + y) & 3) + type_of_scenery(scenery).model;
}

static PackedCell cell_of(const Object &object) { return object.position.point().half_cell().corner().packed(); }

/** The levels note when something new stands near a start: then its ground counts as changed. */
static void note_change_at_starts(const Object &scenery) {
  const MapPoint middle = centre_of_cell(scenery.position.point().half_cell());
  for (i32 number = 0; number < max_tribes; number++) {
    const Tribe &tribe = game_state.tribes[number];
    if (tribe.active && tribe.defeat_timer == 0 && distance(i16(middle.x), i16(tribe.start.x)) < start_area &&
        distance(i16(middle.y), i16(tribe.start.y)) < start_area)
      game_state.start_ground_changed[number] = 1;
  }
}

static void init_head(Object &head) {
  init_standing_scenery(&head);
  head.set(Flag3::animates_per_turn);
  head.as_scenery.draw_stage = 4;
  head.set(Flag2::ground_changed);
  // Those of the level file are there from the beginning
  if (game_state.turn < 3) hit_around_head(&head, false);
  else enter_state(head, SceneryState::rises);
}

static void init_rolling_rock(Object &rock) {
  init_standing_scenery(&rock);
  rock.set(Flag4::can_be_pushed);
  rock.set(Flag3::measures_velocity);
  // Anywhere in its cell. The numbers are drawn, but not used up: the next one who draws gets the first of them again
  u32 random = game_state.random;
  rock.position.x = rock.position.x / cell_size * cell_size + next_random(random) % cell_size;
  rock.position.y = rock.position.y / cell_size * cell_size + next_random(random) % cell_size;
  fall_if_unsupported(&rock);
}

static void init_bridge(Object &bridge) {
  const SceneryType &type = type_of_scenery(bridge);
  bridge.tribe = TribeId::nobody;
  enter_state(bridge, type.first_state);
  const MapPoint place = bridge.position.point();
  insert_object_in_cell(&bridge, &place);
  bridge.physics = type.physics;
  show_own_model(bridge);
}

/** Nobody sees it. It waits until a tree may stand here again. */
static void init_regrowing_tree(Object &mark) {
  mark.set(RenderFlag::hidden);
  const CreationArgs *const args = take_creation_args(mark);
  mark.as_regrowing_tree.kind = args ? args->values[0] : 0;
  mark.as_regrowing_tree.model = args ? args->values[1] : 0;
  mark.as_regrowing_tree.turns_left = args ? args->values[2] : 0;
  enter_state(mark, SceneryState::regrows);
}

// 004a5ef0
GAME_FUNCTION void init_scenery(Object *scenery) {
  if (!type_of_scenery(*scenery).has(SceneryTypeFlag::ignored_near_start)) note_change_at_starts(*scenery);
  switch (scenery->scenery_model) {
    case SceneryModel::tree:
    case SceneryModel::second_tree:
    case SceneryModel::third_tree:
    case SceneryModel::fruit_tree:
    case SceneryModel::second_fruit_tree:
    case SceneryModel::third_fruit_tree:
    case SceneryModel::plant:
    case SceneryModel::second_plant:
    case SceneryModel::portal:
    case SceneryModel::island:
    case SceneryModel::top_scenery:
    case SceneryModel::low_scenery: init_standing_scenery(scenery); break;
    case SceneryModel::stone_head: init_head(*scenery); break;
    case SceneryModel::flame: create_scenery_fire(scenery); break;
    case SceneryModel::log: drop_loose_wood(scenery); break;
    case SceneryModel::reincarnation_stone: init_reincarnation_stone(scenery); break;
    case SceneryModel::rolling_rock: init_rolling_rock(*scenery); break;
    case SceneryModel::bridge: init_bridge(*scenery); break;
    case SceneryModel::regrowing_tree: init_regrowing_tree(*scenery); break;
  }
  if (type_of_scenery(*scenery).has_wood()) add_wood_to_searches(scenery);
}

// 004a6210
GAME_FUNCTION void init_scenery_state(Object *scenery) {
  SceneryPart &part = scenery->as_scenery;
  part.clear(SceneryFlag::stays_after_fire);
  part.clear(SceneryFlag::burning);
  scenery->substate = 0;
  switch (scenery->scenery_state) {
    case SceneryState::stands:
    case SceneryState::reincarnation_stone:
      show_own_model(*scenery);
      place_on_ground(*scenery);
      return;
    case SceneryState::sinks:
      place_on_ground(*scenery);
      scenery->set(Flag3::makes_splashes);
      scenery->clear(RenderFlag::stays_level);
      part.pitch = part.roll = 0;
      return;
    case SceneryState::flame:
    case SceneryState::loose:
    case SceneryState::worshipped: place_on_ground(*scenery); return;
    case SceneryState::burns:
      part.set(SceneryFlag::burning);
      part.burn_timer = 76;
      place_on_ground(*scenery);
      return;
    case SceneryState::rolls: scenery->speed = next_random(game_state.random) % 128 + 128; return;
    case SceneryState::at_sea_level:
      show_own_model(*scenery);
      scenery->position.height = 0;
      return;
    case SceneryState::regrows: return;
    case SceneryState::rises:
    case SceneryState::sinks_away: init_head_motion(scenery); return;
    case SceneryState::follows_link: init_object_link(scenery, &part.link); return;
  }
}

/** It can be seen through the fog, and so can the cells around it. */
static void reveal_place(const Object &scenery) {
  constexpr i8 around[9][2] = {{-2, 2}, {0, 2}, {2, 2}, {2, 0}, {2, -2}, {0, -2}, {-2, -2}, {-2, 0}, {0, 0}};
  const HalfCell place = scenery.position.point().half_cell().corner();
  for (const auto &offset : around) reveal_cells(2, place.moved(offset[0], offset[1]).packed());
}

// 004a67d0
GAME_FUNCTION void init_standing_scenery(Object *scenery) {
  const SceneryType &type = type_of_scenery(*scenery);
  scenery->tribe = TribeId::nobody;
  scenery->as_scenery.shown_model = type.model;
  enter_state(*scenery, type.first_state);
  const MapPoint place = centre_of_cell(scenery->position.point().half_cell());
  scenery->position.x = place.x;
  scenery->position.y = place.y;
  insert_object_in_cell(scenery, &place);
  scenery->physics = type.physics;
  show_own_model(*scenery);
  refresh_scenery_flags(u32(cell_of(*scenery)));
  if (type.has_size()) {
    scenery->as_scenery.growth = type.growth;
    take_wood(scenery, type.wood, -1);
  }
  if (type.has(SceneryTypeFlag::has_shadow)) {
    scenery->set(Flag2::has_shadow);
    refresh_scenery_shadow(scenery);
  }
  if (type.has(SceneryTypeFlag::shows_through_fog) && has(LevelFlag::fog)) reveal_place(*scenery);
  scenery->set(Flag2::ground_changed);
  scenery_ground_changed(scenery);
}

static void step_rolling_rock(Object &rock) {
  rock.set(Flag4::keeps_state_on_landing);
  move_effect(&rock);
  rock.sprite = model_by_place(rock);
  if (rock.has(Flag2::airborne) || rock.has(Flag4::above_ground)) return;
  rock.speed = rock.speed * 22 / 32;
  if (rock.speed > 2) return;
  rock.set(Flag2::ground_changed);
  enter_state(rock, SceneryState::stands);
  rock.as_scenery.burn_timer = 128;  // then it is removed
}

/**
 * Reservations of carriers. `reaction_timer` counts them. 63 turns after the last one there is room again, and
 * then they end one by one.
 */
static void step_reservations(Object &wood) {
  if (wood.reaction_duration == 0) return;
  if (wood.reaction_duration > 1) {
    wood.reaction_duration--;
    if (wood.reaction_duration == 1) wood.clear(Flag4::reserved);
  } else if (wood.reaction_timer != 0) {
    wood.reaction_timer--;
  } else {
    wood.reaction_duration = 0;
  }
}

// 004a6480
GAME_FUNCTION void step_scenery(Object *scenery) {
  const Position before = scenery->position;
  switch (scenery->scenery_state) {
    case SceneryState::stands: step_standing_scenery(scenery); break;
    case SceneryState::sinks: step_sinking_scenery(scenery); break;
    case SceneryState::flame: step_scenery_fire(scenery); break;
    case SceneryState::loose: step_loose_wood(scenery); break;
    case SceneryState::burns: step_burning_tree(scenery); break;
    case SceneryState::reincarnation_stone: step_reincarnation_stone(scenery); break;
    case SceneryState::rolls: step_rolling_rock(*scenery); break;
    case SceneryState::at_sea_level: break;
    case SceneryState::regrows: step_replant(scenery); break;
    case SceneryState::worshipped: step_worship_head(scenery); break;
    case SceneryState::rises:
    case SceneryState::sinks_away: step_head_motion(scenery); break;
    case SceneryState::follows_link: follow_linked_object(scenery, &scenery->as_scenery.link); break;
  }
  if (scenery->has(Flag3::measures_whole_turn)) {
    scenery->velocity_x = scenery->position.x - before.x;
    scenery->velocity_y = scenery->position.y - before.y;
    scenery->velocity_height = scenery->position.height - before.height;
  }
  if (type_of_scenery(*scenery).has_wood()) step_reservations(*scenery);
  if (scenery->scenery_model == SceneryModel::log && ++scenery->as_scenery.age >= longest_life_of_log)
    remove_scenery(scenery);
}

// 004a6f40
GAME_FUNCTION void step_standing_scenery(Object *scenery) {
  SceneryPart &part = scenery->as_scenery;
  if (scenery->position.height == 0) scenery->set(Flag2::ground_changed);
  scenery_ground_changed(scenery);
  const SceneryType &type = type_of_scenery(*scenery);
  if (scenery->counter % 16 == 0 && type.has_size()) {
    if (part.wood < type.wood) take_wood(scenery, part.growth, -1);
    else part.growth = type.growth;
  }
  if (part.burn_timer != 0 && --part.burn_timer == 0) remove_scenery(scenery);
}

/** The first of eight directions, from +y on clockwise, that leads into water in the next cell. -1 for none. */
static i32 water_nearby(const Object &scenery) {
  for (i32 direction = 0; direction < 8; direction++) {
    Position place = scenery.position;
    move_by_angle(&place, direction * 256, cell_size);
    if (terrain_of(cell_at(place.point().half_cell())).is(Terrain::water)) return direction;
  }
  return -1;
}

// 004a6fd0
GAME_FUNCTION void step_sinking_scenery(Object *scenery) {
  const MapPoint place = scenery->position.point();
  if (terrain_supports_person(&place)) {  // the land has come back
    scenery->set(RenderFlag::stays_level);
    scenery->clear(Flag3::makes_splashes);
    return enter_state(*scenery, SceneryState::stands);
  }
  scenery->position.height += type_of_scenery(*scenery).sink_step;
  if (scenery->position.height <= calc_point_height(place.x, place.y) + depth_of(*scenery)) remove_scenery(scenery);
  const i32 direction = water_nearby(*scenery);
  if (direction == -1) return;
  SceneryPart &part = scenery->as_scenery;
  tilt_toward_sector(direction * 256, reinterpret_cast<u16 *>(&part.pitch), reinterpret_cast<u16 *>(&part.roll));
}

static void begin_to_roll(Object &scenery) {
  scenery.set(Flag2::airborne);
  enter_state(scenery, SceneryState::rolls);
}

// 004a80b0
GAME_FUNCTION void scenery_ground_changed(Object *scenery) {
  if (!scenery->has(Flag2::ground_changed) && !scenery->has(Flag2::was_hit) && !scenery->has(Flag2::is_pushed)) return;
  const SceneryType &type = type_of_scenery(*scenery);
  if (scenery->has(Flag2::ground_changed)) {
    scenery->clear(Flag2::ground_changed);
    if (type.has(SceneryTypeFlag::may_roll) && fall_if_unsupported(scenery)) {
      begin_to_roll(*scenery);
    } else {
      if (type.has(SceneryTypeFlag::may_roll)) scenery->clear(Flag2::airborne);
      place_on_ground(*scenery);
    }
  }
  if (scenery->has(Flag2::was_hit)) {
    scenery->clear(Flag2::was_hit);
    if (type.has(SceneryTypeFlag::burns)) ignite_scenery(scenery, false, 0);
  }
  if (scenery->has(Flag2::is_pushed)) {
    scenery->clear(Flag2::is_pushed);
    begin_to_roll(*scenery);
  }
  if (!scenery->has(Flag4::above_ground)) sink_without_ground(*scenery);
}

static i32 count_heads(const Cell &cell) {
  i32 count = 0;
  for (const Object *object = first_in(cell); object; object = next_in_cell(*object))
    if (object->is(SceneryModel::stone_head)) count++;
  return count;
}

// 004a6e20
GAME_FUNCTION void remove_scenery(Object *scenery) {
  if (scenery->scenery_model == SceneryModel::stone_head && scenery->scenery_state != SceneryState::sinks_away &&
      count_heads(cell_at(scenery->position.point().half_cell())) < 2) {
    scenery->clear(Flag2::state_is_locked);
    return enter_state(*scenery, SceneryState::sinks_away);
  }
  remove_object(scenery);
  refresh_scenery_flags(u32(cell_of(*scenery)));
  if (type_of_scenery(*scenery).has(SceneryTypeFlag::has_shadow)) refresh_scenery_shadow(scenery);
}

// 004a66c0
GAME_FUNCTION void set_scenery_model(Object *scenery, u8 draw_type, u16 sprite) {
  const SceneryType &type = type_of_scenery(*scenery);
  i8 morph = -1;
  switch (scenery->scenery_model) {
    case SceneryModel::stone_head: morph = models[i16(sprite)].morph_index; break;
    case SceneryModel::portal: sprite = portal_model; break;
    case SceneryModel::top_scenery:
    case SceneryModel::low_scenery: sprite = scenery->as_scenery.shown_model; break;
    default: break;
  }
  set_object_model(&scenery->sprite, draw_type, sprite);
  if (type.has(SceneryTypeFlag::uses_first_palette)) scenery->palette = 0;
  if (type.has(SceneryTypeFlag::can_be_picked)) scenery->set(RenderFlag::can_be_picked);
  else scenery->clear(RenderFlag::can_be_picked);
  if (type.has(SceneryTypeFlag::casts_shadow)) scenery->set(RenderFlag::casts_shadow);
  if (type.has(SceneryTypeFlag::model_by_place)) scenery->sprite = model_by_place(*scenery);
  if (type.has_size()) scenery->set(RenderFlag::own_scale);
  if (morph >= 0) scenery->morph = morph;
}

// 00403c10
GAME_FUNCTION void refresh_scenery_shadow(const Object *scenery) {
  const i32 number = model_of(*scenery).shapes[0];
  const ShapeEntry &shape = shapes[number == 0 ? 1 : number];
  const HalfCell place = scenery->position.point().half_cell().corner();
  const HalfCell first = place.moved(-shape.origin_x, -shape.origin_y);
  const u8 *mask = shape.mask;
  for (i32 y = 0; y < shape.depth; y++) {
    for (i32 x = 0; x < shape.width; x++) {
      if (!(*mask++ & u8(ShapeCell::building))) continue;
      Cell &cell = cell_at(first.moved(2 * x, 2 * y));
      cell.set(CellFlag::shade_changed);
      const i32 shade = u8(calc_cell_shade(&cell));
      cell.object_shadow = (cell.object_shadow & 0xf0) | smaller(shade, 15);
    }
  }
  update_cell_shading(place.packed(), larger(shape.width / 2, shape.depth / 2));
}
