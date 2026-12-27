#pragma once
#include "records/objects.h"

extern "C" {
  /** Whether he may not walk into this cell with a building. */
  u8 building_blocks_person(const Object *person, const Cell *cell);
  /** Whether nobody can stand at a point. */
  u8 standing_collision(const MapPoint *point, i8 allow_coast);
  /** Whether something stops a person at a place. */
  u8 person_step_collision(const Object *person, const Position *place);
  void clear_person_orders(Object *person);
  /** Which column of the followers panel he belongs to. */
  i32 classify_follower_task(const Object *person);
  /** A shot makes the Angel angry. She goes for the shooter, unless she already hunts a Firewarrior. */
  void angel_attacked_by_firewarrior(Object *angel, const Object *shooter);
}
