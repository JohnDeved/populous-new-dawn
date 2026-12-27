#include "combat/fights.h"
#include "combat/targets.h"
#include "movement/movement.h"
#include "objects/objects.h"
#include "paths/paths.h"
#include "people/people.h"
#include "sound/sound.h"
#include "vehicles/vehicles.h"

// The original calls limit_walk_velocity, limit_push_velocity and add_velocity_to_position only in some places, and
// repeats their code in the others. A mod can hook the calls. So a call stays a call, and the rest uses the helpers here.

constexpr i32 air_friction = 2;

static void add_push(const Object &object, Position &place) {
  place.x += object.push_x;
  place.height += object.push_height;
  place.y += object.push_y;
}

static void fall_faster(Object &object) { object.push_height -= movement_of(object).sink_limit; }

static void slow_down(Object &object, i32 friction) {
  object.push_x = slowed(object.push_x, friction);
  object.push_y = slowed(object.push_y, friction);
}

static void limit_to_walking(Object &object) {
  limit_velocity(&object.push_x, movement_of(object).walk_limit, movement_of(object).climb_limit);
}

/** Up to the ground, if the object does not sink into it on purpose. */
static void lift_to_ground(const Object &object, Position &place) {
  if (!object.has(Flag2::sinks_into_ground)) place.height = larger(place.height, calc_point_height(place.x, place.y));
}

/** The last part of a push, after its velocity was added to `place`. */
static void finish_push(Object &object, Position &place) {
  fall_faster(object);
  if (!movement_of(object).has(MovementFlag::passes_obstacles)) bounce_off_obstacle(&object, &place, false);
  if (!object.has(Flag2::sinks_into_ground)) raise_vehicle_to_ground(&place);
  move_object(&object, &place);
}

// 004e9530
GAME_FUNCTION void step_push(Object *object, Position *place) {
  if (!object->has(Flag2::is_pushed)) return;
  const MovementType &movement = movement_of(*object);
  limit_velocity(&object->push_x, movement.push_limit, movement.push_height_limit);
  add_push(*object, *place);
  fall_faster(*object);
  if (!movement.has(MovementFlag::passes_obstacles)) bounce_off_obstacle(object, place, false);
  lift_to_ground(*object, *place);
  move_object(object, place);
}

/** Whether a person who slides or falls stops now: slow enough, on ground that carries him. */
static bool comes_to_rest(const Object &object, const Position &place) {
  if (!object.has(Flag4::above_ground) && !is_too_steep(object, place.point())) {
    const i32 speed = movement_of(object).speed;
    if (object.push_x * object.push_x + object.push_y * object.push_y <= speed * speed + speed / 4) return true;
  }
  // Out of a fight he may also jump to the shore
  return object.has(Flag3::leaves_fight) && has_non_land(place.point().half_cell().corner().packed(), 1);
}

/** He was thrown while he aimed at somebody. */
static void shoot_on_landing(Object &person) {
  person.clear(Flag3::shoots_on_landing);
  const Object *const target = find_living(person.as_person.target);
  if (!target || !firewarrior_can_shoot(&person, target, true) || !firewarrior_loaded(&person)) return;
  if (person.has(Flag2::state_is_locked)) return;
  person.as_person.previous_state = person.state;
  enter_state(person, PersonState::shoots);
}

// 004e9160
GAME_FUNCTION void settle_person(Object *object, const Position *place) {
  if (!comes_to_rest(*object, *place)) return;
  object->clear(Flag2::airborne);
  object->clear(Flag3::leaves_fight);
  if (object->has(Flag4::keeps_state_on_landing)) {
    if (object->kind == Kind::person) refresh_person_animation(object);
    object->clear(Flag4::keeps_state_on_landing);
    return;
  }
  if (object->has(Flag3::shoots_on_landing)) return shoot_on_landing(*object);
  if (object->kind == Kind::creature) return settle_creature(object);
  if (object->kind != Kind::person) return;

  stop_steering(*object);
  object->motion_mode = 0;
  if (object->has(Flag2::state_is_locked)) return;
  object->as_person.previous_state = object->state;
  const bool fights_to_the_end = game_state.has(GameFlag::final_battle) && object->person_model == PersonModel::shaman;
  enter_state(*object, fights_to_the_end ? PersonState::final_battle : type_of_person(*object).default_state);
}

static u16 wanted_heading(const Object &object, const Position &place) {
  if (object.has(Flag2::turns_to_angle)) return object.turn_to.x;
  if (object.turn_to.x == place.x && object.turn_to.y == place.y) return object.heading;
  return direction_to(object.position.point(), object.turn_to);
}

/** Turn by one step, and say whether that was not enough. */
static bool turn_to_goal(Object &object, const Position &place) {
  const u16 wanted = wanted_heading(object, place);
  // Creatures and wood have something else in this byte. The original reads it all the same
  const u8 turns = object.as_person.animation_turns;
  if (turns != 0) {
    // Nothing keeps this angle within 0 to 2047
    object.heading += angle_between(wanted, object.heading) / turns * shorter_turn(wanted, object.heading);
    return false;
  }
  if (object.has(Flag2::turns_at_once)) {
    object.heading = wanted;
    return false;
  }
  const i32 most = movement_of(object).turn_rate;
  const bool is_not_enough = angle_between(wanted, object.heading) > most;
  object.heading = turned(object.heading, wanted, most);
  return is_not_enough;
}

/** How far to walk in this turn. Some goals must not be passed. */
static i32 length_of_step(const Object &person) {
  if (!person.has(Flag2::stops_at_point) || person.has(Flag2::turns_to_angle)) return person.speed;
  const MapPoint here = person.position.point();
  if (!positions_overlap(&here, 56, &person.turn_to, 1024)) return person.speed;
  const Position goal{person.turn_to.x, person.turn_to.y, 0};
  const i32 left = calc_squared_distance_toroidal(&goal, &person.position);
  return left < person.speed * person.speed ? isqrt(left) : person.speed;
}

/** One step on the ground, or around what stands there. */
static void walk(Object &person, Position &place, bool still_turns) {
  const i32 length = length_of_step(person);
  if (length == 0) return;
  step_obstacle_steering(&person);
  person.push_x = person.push_y = 0;
  if (person.push_height < 0) person.push_height = 0;
  ground_velocity(&person.push_x, &place, length, i16(person.heading));
  limit_to_walking(person);
  add_push(person, place);
  place.height = calc_point_height(place.x, place.y);
  if (!person_step_collision(&person, &place)) return;
  if (still_turns) {
    place = person.position;
    place.height = calc_point_height(place.x, place.y);
  } else if (!steer_around_obstacle(&person, &place) && ground_not_walkable(&person.position, &person)) {
    person.set(Flag2::airborne);
  }
}

/** On the way down from a small step. */
static void drop(Object &object, Position &place) {
  object.set(Flag4::above_ground);
  if (!object.has(Flag2::weightless)) fall_faster(object);
  slow_down(object, air_friction);
  limit_to_walking(object);
  add_push(object, place);
  bounce_off_obstacle(&object, &place, true);
  if (place.height > calc_point_height(place.x, place.y)) return;
  object.set(Flag2::turns_now);
  object.clear(Flag4::above_ground);
}

static void step_on_foot(Object &object, Position &place) {
  if (object.counter % 4 == 0) object.set(Flag2::turns_now);
  bool still_turns = false;
  if (object.has(Flag2::turns_now) && !object.has(Flag2::steers)) {
    still_turns = turn_to_goal(object, place);
    if (!still_turns) object.clear(Flag2::turns_now);
  }
  if (!object.has(Flag2::keeps_angle))
    object.angle = object.has(Flag2::walks_backwards) ? opposite_angle(object.heading) : object.heading;

  if (calc_point_height(place.x, place.y) < place.height) return drop(object, place);
  if (object.has(Flag4::above_ground)) create_object(Kind::effect, u8(EffectModel::dust), u8(object.tribe), &place);
  object.clear(Flag4::above_ground);
  walk(object, place, still_turns);
}

static void cry_when_thrown(const Object &person) {
  // Creatures and wood have a model of their own in this byte. The original reads it all the same
  constexpr u16 own_shaman = 0x1a, other_shaman = 0x89, anybody = 0xc4;
  if (person.person_model == PersonModel::shaman)
    play_sound(&person, person.tribe == player_tribe ? own_shaman : other_shaman, 0);
  else if (person.push_height > 90) play_sound(&person, anybody, 0);
}

static void fly(Object &object, Position &place) {
  if (!object.has(Flag4::above_ground)) cry_when_thrown(object);
  object.set(Flag4::above_ground);
  if (!object.has(Flag2::weightless)) fall_faster(object);
  slow_down(object, air_friction);
  limit_walk_velocity(&object, &object.push_x);
  add_push(object, place);
  object.heading = object.angle = (object.heading + 147) & 2047;  // he whirls round
}

static void hit_ground(Object &object, const Position &place) {
  constexpr u16 shaman_sound = 0x1b, person_sound = 9;
  const bool on_water = terrain_of(cell_at(place.point().half_cell())).is(Terrain::water);
  if (object.push_height < -99 && !on_water) {
    // Creatures and wood have something else in the bytes for life and model. The original reads them all the same
    if (object.push_height < -199) damage_person(&object, i8(TribeId::nobody), fall_damage, true);
    if (object.as_person.life > 0 && object.person_model != PersonModel::wild)
      play_sound(&object, object.person_model == PersonModel::shaman ? shaman_sound : person_sound, 0);
  }
  if (object.kind == Kind::person) refresh_person_animation(&object);
  create_object(Kind::effect, u8(EffectModel::dust), u8(object.tribe), &place);
}

static i32 friction_at(const Object &object, HalfCell place) {
  const TerrainCategory &terrain = terrain_of(cell_at(place));
  const bool is_dry = !terrain.is(Terrain::water) && !terrain.is(Terrain::coast);
  return is_dry ? movement_of(object).land_friction : movement_of(object).water_friction;
}

static void add_drift(Object &object, const Position &place) {
  i16 drift[3];
  terrain_drift(&place, drift);
  object.push_x += drift[0];
  object.push_height += drift[1];
  object.push_y += drift[2];
}

static void slide_downhill(Object &object, Position &place) {
  const bool has_landed = object.has(Flag4::above_ground);
  object.clear(Flag4::above_ground);
  if (has_landed) hit_ground(object, place);
  add_drift(object, place);
  // Ground that is too steep to walk on does not stop him either
  const HalfCell cell = place.point().half_cell();
  if (is_walkable(cell)) slow_down(object, friction_at(object, cell));
  limit_walk_velocity(&object, &object.push_x);
  add_push(object, place);
  object.heading = direction_to(object.position.point(), place.point());
  object.angle = object.has(Flag2::walks_backwards) ? opposite_angle(object.heading) : object.heading;
}

static void step_airborne(Object &object, Position &place) {
  if (calc_point_height(place.x, place.y) < place.height) fly(object, place);
  else slide_downhill(object, place);
  bounce_off_obstacle(&object, &place, true);
  settle_person(&object, &place);
}

/** Only buildings with a platform hold somebody above the ground. */
static void check_support(Object &object) {
  if (object.support_height == 0) return;
  const Cell &cell = cell_at(object.position.point().half_cell());
  if (!cell.has(CellFlag::building) || type_of_building(*find(cell.building_id())).platform_height == 0)
    object.support_height = 0;
}

// 004e6d00
GAME_FUNCTION void step_physics(Object *object) {
  if (object->has(Flag2::frozen)) return;
  Position place = object->position;
  if (object->has(Flag2::is_pushed)) {
    limit_push_velocity(object, &object->push_x);
    add_push(*object, place);
    finish_push(*object, place);
  }
  if (object->has(Flag2::airborne)) step_airborne(*object, place);
  else step_on_foot(*object, place);

  lift_to_ground(*object, place);
  const bool enters_cell = move_object(object, &place);
  check_support(*object);
  if (has(LevelFlag::fog) && enters_cell && object->tribe == player_tribe) reveal_ahead(*object, *object);
  advance_route(object);
}

/** An effect flies toward its goal by itself. */
static void fly_to_goal(Object &effect, Position &place) {
  effect.push_x = effect.push_y = 0;
  if (effect.has(Flag2::weightless)) effect.push_height = 0;
  if (effect.speed >= 0) {
    u16 heading = effect.turn_to.x, pitch = effect.turn_to.y;
    if (!effect.has(Flag2::turns_to_angle)) {
      const Position goal{effect.turn_to.x, effect.turn_to.y, effect.turn_to_height};
      direction_to_3d(&heading, &pitch, &place, &goal);
    }
    const Position way = flown({}, heading, pitch, effect.speed, effect.speed);
    effect.push_x += way.x;
    effect.push_height += way.height;
    effect.push_y += way.y;
    if (!effect.has(Flag2::weightless)) fall_faster(effect);
    slow_down(effect, air_friction);
    limit_walk_velocity(&effect, &effect.push_x);
    add_push(effect, place);
  }
  effect.set(Flag4::above_ground);
  if (place.height > calc_point_height(place.x, place.y)) return;
  effect.clear(Flag4::above_ground);
  effect.push_height = 0;
}

/** Debris and rocks fall, bounce once and slide. */
static void tumble(Object &thing, Position &place) {
  if (calc_point_height(place.x, place.y) < place.height) {
    thing.set(Flag4::above_ground);
    if (!thing.has(Flag2::weightless)) fall_faster(thing);
    slow_down(thing, air_friction);
  } else {
    const i32 fall = -thing.push_height;
    if (thing.has(Flag4::above_ground) && fall > 64) thing.push_height = fall / 4;
    thing.clear(Flag4::above_ground);
    add_drift(thing, place);
    slow_down(thing, friction_at(thing, place.point().half_cell()));
  }
  limit_walk_velocity(&thing, &thing.push_x);
  add_push(thing, place);
  bounce_off_obstacle(&thing, &place, true);
  settle_person(&thing, &place);
}

// 004e7a80
GAME_FUNCTION void move_effect(Object *object) {
  if (object->has(Flag2::frozen)) return;
  Position place = object->position;
  if (object->has(Flag2::is_pushed)) {
    limit_push_velocity(object, &object->push_x);
    add_velocity_to_position(&object->push_x, &place);
    finish_push(*object, place);
  }
  if (object->has(Flag2::airborne)) tumble(*object, place);
  else fly_to_goal(*object, place);
  lift_to_ground(*object, place);
  move_object(object, &place);
}
