#pragma once
#include "objects/objects.h"
#include "records/state.h"

/** How somebody is in a building. */
enum class Occupancy : i8 { hidden, outside, in_sight = 3, in_tower };

extern "C" {
  /** Whether he may not walk into this cell with a building. */
  u8 building_blocks_person(const Object *person, const Cell *cell);
  /** Why nobody can stand in the cell of a point, an Obstacle, or 0. */
  u8 standing_collision(const MapPoint *point, i8 allow_coast);
  /** What stops a person at a place, an Obstacle, or 0. */
  u8 person_step_collision(const Object *person, const Position *place);
  void clear_person_orders(Object *person);
  /** Put a person into a building, or back on the ground where he is. */
  void set_person_occupancy(Object *person, Occupancy how);
  /** Which column of the followers panel he belongs to. */
  i32 classify_follower_task(const Object *person);
  /** A shot makes the Angel angry. She goes for the shooter, unless she already hunts a Firewarrior. */
  void angel_attacked_by_firewarrior(Object *angel, const Object *shooter);
  void init_person(Object *person);
  void init_person_state(Object *person);
  void step_person(Object *person);
  void remove_person(Object *person);
  void step_marching_formation(Object *formation);
  void init_creature(Object *creature);
  u32 init_creature_state(Object *creature);
  void step_creature(Object *creature);
  void remove_creature(Object *creature);
  void settle_creature(Object *creature);

  /** A Shield keeps it off, unless `ignores_shield` is set. */
  void damage_person(Object *person, i8 attacker, i32 damage, i8 ignores_shield);
  void note_attacker_tribe(Object *person, i8 attacker);
  /** Where he rests when he has nothing to do: the middle of this cell. */
  void set_person_anchor(Object *person, const MapPoint *point);
  /** Who has had nothing to do for long looks for some work near him. */
  void find_idle_work(Object *person);
  /** Where a convert walks to. False if he is near enough to his tribe. */
  bool find_home_for_convert(Object *person, MapPoint *home);
  /** Whether people may rest in a cell: open land without a boat. */
  u8 resting_cell_available(const Cell *cell);
  /** Finds him a free place near his anchor, and keeps it for him. False if there is none. */
  u8 find_resting_slot(Object *person);
  void set_person_animation(Object *person, i16 number);
  /** The animation that fits his state, speed and load. */
  void refresh_person_animation(Object *person);
  void person_vehicle_event(Object *person, i8 leaves);
  /** Whether he prays at a Stone Head, not only walks there. */
  u32 is_worshipping(const Object *person);
  u8 has_sermon_order(const Object *person);
  /** The tribe that a Spy looks like. */
  u32 copied_tribe(const Object *spy);
  void drop_spy_disguise(Object *spy);
  void draw_walk_speed(Object *person);
  void leave_marching_formation(Object *person);
  /** Whether he is on his way to somebody whom he has chosen to attack. That one counts him. */
  u32 has_attack_reservation(const Object *person);
  // health.cpp

  /** Whether somebody on the ground is on water that cannot carry him. */
  u8 person_is_drowning(const Object *person);
  /** Let him drown, die or burn when it is time for that, and heal every eighth turn. */
  void update_person_health(Object *person);

  /** Draw a speed and show the animation of walking. */
  void start_walking(Object *person);
  void stop_person_movement(Object *person);
  /** Put down the wood that he carries, a log for each 100. `at_person` moves each to exactly where he stands. */
  void drop_carried_wood(Object *person, i8 at_person);

  /** What stops a vehicle on the way to a place, or none. */
  u8 balloon_step_blocked(const Object *balloon, const Position *place);
  i8 boat_step_blocked(const Object *boat, const Position *place);
}

#ifdef __wasm__
/** Ours: each mission counts its turns from 0 again. */
void forget_full_cells();
#endif

/** What draw_walk_speed does, for where the original does not call it. */
inline void draw_speed(Object &person) {
  const i32 lowest = movement_of(person).speed;
  const u32 range = lowest >> 2;
  person.speed = lowest + next_random(game_state.random) % (range ? range : 1);
  if (person.has(Flag3::bloodlust)) person.speed *= 2;
}

/** enter_state for a person: he remembers the state he had. */
inline void change_state(Object &person, PersonState state) {
  if (person.has(Flag2::state_is_locked)) return;
  person.as_person.previous_state = person.state;
  enter_state(person, state);
}

/** What he does after an interruption. In the final battle the Shaman has a state of her own. */
inline PersonState state_after_interruption(const Object &person) {
  if (game_state.has(GameFlag::final_battle) && person.person_model == PersonModel::shaman)
    return PersonState::final_battle;
  return type_of_person(person).default_state;
}
