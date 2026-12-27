#include "effects/effects.h"
#include "objects/objects.h"
#include "records/state.h"
#include "sound/sound.h"
#include "world/world.h"

constexpr u16 lava_sound = 0xb5;
constexpr i32 most_lava = 0x20000;
constexpr u8 hot = 160, flows = 197, still_warm = 128;  // heat, in `cliff`

enum class LavaStep : u8 { grows, cools };

static void burn(Cell &cell) {
  cell.set(CellFlag::burnt);
  cell.set(CellFlag::burnt_new);
  cell.darkness = 128;
}

static void raise(Cell &cell, i32 by) { cell.height = smaller(cell.height + by, highest_ground); }
static void warm(Cell &cell, i32 by) { cell.cliff = smaller(cell.cliff + by, 255); }

static void make_smoke(const Object &lava, HalfCell place) {
  const MapPoint middle = centre_of_cell(place);
  const Position at{middle.x, middle.y, calc_point_height(middle.x, middle.y)};
  const EffectModel model =
      next_random(game_state.random) % 2 == 0 ? EffectModel::tornado_dust : EffectModel::lava_smoke;
  Object *const smoke = create_object(Kind::effect, u8(model), u8(lava.tribe), &at);
  if (!smoke) return;
  smoke->set(Flag4::unknown_400000);
  if (smoke->effect_model == EffectModel::splash) smoke->palette = 254;
}

/** Lava runs to the lowest corner around. When that is its own one, it gets higher there. */
static void flow(LavaPart &lava, HalfCell centre, HalfCell place) {
  Cell &cell = cell_at(place);
  const int lowest = cell.object_shadow >> 4;
  raise(cell, lowest == 0 ? 10 : -2);
  burn(cell);
  lava.amount -= 8;
  queue_terrain_update(u16(place.packed()), 2, true);
  if (lowest == 0) return;

  const HalfCell next = corner_around(place, lowest);
  Cell &target = cell_at(next);
  warm(target, 32);
  raise(target, 4);
  burn(target);
  lava.amount += 24;
  queue_terrain_update(u16(next.packed()), 2, true);
  const i32 way = larger(distance_round(centre.x, next.x), distance_round(centre.y, next.y)) / 2;
  lava.radius = larger(lava.radius, way);
}

static void grow(Object &lava) {
  constexpr u8 both = new_height | heat;
  const HalfCell centre = lava.position.point().half_cell().corner();
  const u32 centre_number = u16(centre.packed());
  Cell &source = cell_at(centre);
  warm(source, 8);
  raise(source, 1);
  burn(source);
  queue_terrain_update(centre_number, 3, true);
  notify_terrain_objects(both, centre_number, 0, i8(lava.tribe));

  // It may get wider on the way. That counts from the next turn on
  const i32 radius = lava.as_lava.radius, side = 2 * radius + 1;
  for (i32 y = 0; y < side; y++) {
    for (i32 x = 0; x < side; x++) {
      const HalfCell place = centre.moved(2 * (x - radius), 2 * (y - radius));
      if (cell_at(place).cliff >= flows) {
        if (next_random(game_state.random) % 128 == 0) make_smoke(lava, place);
        flow(lava.as_lava, centre, place);
      }
      if (cell_at(place).cliff >= hot) notify_terrain_objects(both, u16(place.packed()), 0, i8(lava.tribe));
    }
  }
}

static void cool(const Object &lava) {
  const i32 radius = lava.as_lava.radius, side = 2 * radius + 1;
  const HalfCell first = lava.position.point().half_cell().corner().moved(-2 * radius, -2 * radius);
  for (i32 y = 0; y < side; y++) {
    for (i32 x = 0; x < side; x++) {
      const HalfCell place = first.moved(2 * x, 2 * y);
      Cell &cell = cell_at(place);
      if (cell.cliff < still_warm) continue;
      cell.cliff -= 8;
      queue_terrain_update(u16(place.packed()), 2, true);
    }
  }
}

static void end(Object &lava) {
  const i32 radius = lava.as_lava.radius, side = 2 * radius + 1;
  const HalfCell first = lava.position.point().half_cell().corner().moved(-2 * radius, -2 * radius);
  add_burnt_ground(BurntKind::rectangle, first.packed(), side, side);
  remove_object(&lava);
}

// 00512a60
GAME_FUNCTION void step_lava_spread(Object *object) {
  LavaPart &lava = object->as_lava;
  if (LavaStep(object->substate) == LavaStep::grows) {
    if (!object->has(Flag4::makes_sound)) play_sound(object, lava_sound, 2);
    if (--lava.turns_left < 1 || lava.amount > most_lava) {
      object->substate = u8(LavaStep::cools);
      lava.turns_left = 16;
    }
  } else {
    if (lava.turns_left == 8) stop_object_sound(lava_sound, object);
    if (--lava.turns_left < 1) return end(*object);
  }
  if (LavaStep(object->substate) == LavaStep::grows) grow(*object);
  else if (LavaStep(object->substate) == LavaStep::cools) cool(*object);
}
