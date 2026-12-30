#include "../original.h"

// 0043d690
/* Test whether a training building has a queue or no room */

byte building_is_full(T_building *building)

{
  if (building->queue_head == 0) {
    if ((int)building->inside < (int)(uint)building_types[building->model].slots) {
      if ((int)building->entering < (int)(uint)building_types[building->model].slots) {
        return 0;
      }
    }
  }
  return 1;
}
