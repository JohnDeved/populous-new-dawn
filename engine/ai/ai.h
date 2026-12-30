// Computer players, and the goals of a mission.
#pragma once
#include "records/state.h"

extern "C" {
  /** Whether the current order of a person is this OrderCommand, and not cancelled. */
  i32 has_active_order(const Object *person, u32 command);
  void init_computer_tribe(Tribe *tribe);
  /** The computer task that has reserved a vehicle, and 0 for none. */
  u32 vehicle_task(const Object *vehicle);
  void check_level_objectives();
  void note_follower_tasks();
}
