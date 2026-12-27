#pragma once
#include "../records/objects.h"

extern "C" {
  /** The point before the door. */
  void building_outside_point(const Object *building, MapPoint *point);
  void building_plan_outside_point(const Object *plan, MapPoint *point);
  /** The building at a person, of this BuildingModel or of any (0). */
  Object *building_at_person(const Object *person, i8 model);
  /** What a building or plan costs in wood, and what it has. The last two answers may be left out. */
  i32 missing_wood(const Object *building, u32 *cost, i32 *delivered, i32 *carried, u8 *is_complete);
}
