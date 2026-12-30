#include "../original.h"

// 00407810
/* Make a building shake for the given turns, or 16; not while it burns. */

void shake_building(T_building *building,int param_2)

{
  if (building->state != 4) {
    if ((building->building_flags & 2) == 0) {
      building->render_flags = building->render_flags & 0xffdf;
      building->building_flags = building->building_flags | 2;
      building->tilt = 0;
      building->roll = 0;
    }
    if (0 < param_2) {
      building->phase_timer = (sbyte)param_2;
      return;
    }
    building->phase_timer = 0x10;
  }
  return;
}
