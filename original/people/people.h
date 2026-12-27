#pragma once
#include "records/objects.h"

extern "C" {
  /** Whether he may not walk into this cell with a building. */
  u8 building_blocks_person(const Object *person, const Cell *cell);
  /** Why nobody can stand in the cell of a point, an Obstacle, or 0. */
  u8 standing_collision(const MapPoint *point, i8 allow_coast);
  /** What stops a person at a place, an Obstacle, or 0. */
  u8 person_step_collision(const Object *person, const Position *place);
  void clear_person_orders(Object *person);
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

  /** What stops a vehicle on the way to a place, or none. */
  u8 balloon_step_blocked(const Object *balloon, const Position *place);
  i8 boat_step_blocked(const Object *boat, const Position *place);
}
