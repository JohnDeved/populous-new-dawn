// Flames, and trees that burn.
#include "movement/movement.h"
#include "objects/objects.h"
#include "scenery/scenery.h"
#include "sound/sound.h"
#include "world/world.h"

// How long a flame takes, in turns
constexpr i32 shrinks_for = 28;
constexpr i32 most_with_growth = 37;  // a longer fire has grown long before
constexpr i32 tree_burns_for = 76;

constexpr u16 fire_sound = 6;

// 004a6b20
GAME_FUNCTION void create_scenery_fire(Object *flame) {
  const CreationArgs *const args = take_creation_args(*flame);
  const bool has_light = !args || args->values[0];
  const bool is_in_middle = !args || args->values[1];
  const i32 size = args ? args->values[2] : 16;
  const bool smokes_at_end = args && args->values[3];

  flame->tribe = TribeId::nobody;
  enter_state(*flame, SceneryState::flame);
  MapPoint place = flame->position.point();
  if (is_in_middle) {
    place = centre_of_cell(place.half_cell());
    flame->position.x = place.x;
    flame->position.y = place.y;
  }
  insert_object_in_cell(flame, &place);
  refresh_scenery_flags(u32(place.half_cell().corner().packed()));
  const SceneryType &type = type_of_scenery(*flame);
  set_scenery_model(flame, type.draw_type, type.model);
  if (has_light) add_terrain_light(flame, 3, 4, 0);

  SceneryPart &part = flame->as_scenery;
  part.draw_scale = 1;
  part.flame_size = i32(size * model_of(*flame).scale) / 16;
  part.flame_growth = part.flame_size / 10;
  flame->set(RenderFlag::own_scale);
  flame->frame = next_random(cosmetic_random) % 8;
  if (smokes_at_end) part.set(SceneryFlag::smokes_at_end);
}

// 004a8c60
GAME_FUNCTION void set_fire_lifetime(Object *flame, i32 turns) {
  SceneryPart &part = flame->as_scenery;
  part.burn_timer = turns;
  if (turns < 1 || turns > most_with_growth) return;
  const i32 turns_to_grow = turns - shrinks_for;
  if (turns_to_grow > 1) {
    part.flame_growth = part.flame_size / turns_to_grow;
    return;
  }
  part.draw_scale = part.flame_size;
  part.flame_growth = turns_to_grow < 0 ? -(part.flame_size / turns) : 0;
}

/** Count down. A flame shrinks in its last turns. */
static void burn_down(Object &flame) {
  SceneryPart &part = flame.as_scenery;
  part.set(SceneryFlag::burning);
  part.burn_timer--;
  if (part.burn_timer <= shrinks_for && part.flame_growth >= 0) part.flame_growth = part.flame_size / -shrinks_for;
  if (part.burn_timer == 0) part.flame_growth = 0;
}

static void grow(Object &flame) {
  SceneryPart &part = flame.as_scenery;
  if (part.flame_growth == 0) return;
  flame.set(RenderFlag::own_scale);
  part.draw_scale += part.flame_growth;
  if (part.flame_growth < 0) {
    part.draw_scale = larger(part.draw_scale, 1);
  } else if (part.draw_scale >= part.flame_size) {
    part.draw_scale = part.flame_size;
    part.flame_growth = 0;
  }
}

static void rise_smoke(const Object &flame) {
  Position place = flame.position;
  place.x += next_random(game_state.random) % 64 - 32;
  place.y += next_random(game_state.random) % 64 - 32;
  place.height += 110;
  Object *const smoke = create_object(Kind::effect, u8(EffectModel::dust), u8(TribeId::nobody), &place);
  if (!smoke) return;
  if (flame.as_scenery.burn_timer == 0) smoke->set(Flag4::unknown_20000);
  smoke->speed = next_random(game_state.random) % 32 + 4;
}

// 004a7170
GAME_FUNCTION void step_scenery_fire(Object *flame) {
  if (!flame->has(RenderFlag::hidden) && !flame->has(Flag4::makes_sound)) play_sound(flame, fire_sound, 0x40);
  if (flame->has(Flag2::ground_changed)) {
    place_on_ground(*flame);
    flame->clear(Flag2::ground_changed);
    const MapPoint place = flame->position.point();
    if (!terrain_supports_person(&place)) flame->as_scenery.burn_timer = 10;
  }
  if (flame->counter % 8 == 0) flame->angle = tribe_camera_heading(player_tribe, &flame->position);
  step_flame_frame(flame);
  // At 0 a flame goes on until somebody ends it
  const SceneryPart &part = flame->as_scenery;
  const bool has_end = part.burn_timer != 0;
  if (has_end) burn_down(*flame);
  grow(*flame);
  if (!part.has(SceneryFlag::building_flame)) rise_smoke(*flame);
  if (has_end && part.burn_timer == 4 && part.has(SceneryFlag::smokes_at_end))
    create_object(Kind::effect, u8(EffectModel::building_smoke), u8(flame->tribe), &flame->position);
  if (has_end && part.burn_timer == 0) remove_scenery(flame);
}

// 004a7b60
GAME_FUNCTION void ignite_scenery(Object *scenery, i8 keep, i16 turns) {
  if (scenery->kind != Kind::scenery) return;
  SceneryPart &part = scenery->as_scenery;
  if (scenery->scenery_model == SceneryModel::flame) {
    part.set(SceneryFlag::burning);
    part.burn_timer = turns;
    return;
  }
  if (!part.has(SceneryFlag::burning)) enter_state(*scenery, SceneryState::burns);
  if (turns > 0) part.burn_timer = turns;
  if (keep) part.set(SceneryFlag::stays_after_fire);
}

static void light_tree(Object &tree) {
  tree.substate = 1;
  give_creation_args(true, false, 32, true);
  Object *const flame = create_object(Kind::scenery, u8(SceneryModel::flame), u8(TribeId::nobody), &tree.position);
  if (flame) set_fire_lifetime(flame, tree_burns_for);
}

static void end_fire(Object &tree) {
  if (!tree.as_scenery.has(SceneryFlag::stays_after_fire)) return delete_object(&tree);
  const SceneryType &type = type_of_scenery(tree);
  enter_state(tree, type.first_state);
  // With so little wood it is removed all the same
  if (type.has_size()) take_wood(&tree, 5 - tree.as_scenery.wood, -1);
}

// 004a7bd0
GAME_FUNCTION void step_burning_tree(Object *tree) {
  if (tree->substate == 0) return light_tree(*tree);
  if (--tree->as_scenery.burn_timer < 0) return end_fire(*tree);
  if (type_of_scenery(*tree).has_size() && tree->as_scenery.wood > 7) take_wood(tree, -4, -1);
  if (!tree->has(Flag2::ground_changed)) return;
  tree->clear(Flag2::ground_changed);
  place_on_ground(*tree);
  sink_without_ground(*tree);
}
