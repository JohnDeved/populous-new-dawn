#include "../original.h"

// 004a73d0
/* Turn of a log on the ground: fall, fly with a Tornado, sink on water */

void step_loose_timber(T_scenery *scenery)

{
  char cVar1;
  int iVar2;

  if ((scenery->flags4 & 0x400) == 0) {
    if ((scenery->flags2 & 4) != 0) {
      scenery->height = scenery->height + -0x50;
      iVar2 = calc_point_height(scenery->x,scenery->y);
      if (scenery->height <= (short)iVar2) {
        scenery->flags2 = scenery->flags2 & 0xfffffffb;
        scenery->height = (short)iVar2;
      }
    }
    if ((unit_type_array_scenery[scenery->model].flags & 0x800000) == 0) {
      cVar1 = terrain_supports_person(&scenery->x);
      if ((cVar1 == '\0') && ((scenery->flags2 & 0x100000) == 0)) {
        empty_unit_function(scenery);
        scenery->state = 2;
        init_object_state((T_object *)scenery);
      }
    }
  }
  else {
    if (scenery->carrier != 0) {
      cVar1 = step_tornado_carry((T_object *)scenery,scenery->carrier);
      if (cVar1 == '\0') {
        scenery->carrier = 0;
      }
    }
    step_physics((T_person *)scenery);
    if (((scenery->flags4 & 0x400) == 0) &&
       (scenery->substate = 0, (unit_type_array_scenery[scenery->model].flags & 0x800000) == 0)) {
      cVar1 = terrain_supports_person(&scenery->x);
      if ((cVar1 == '\0') && ((scenery->flags2 & 0x100000) == 0)) {
        empty_unit_function(scenery);
        scenery->state = 2;
        init_object_state((T_object *)scenery);
        return;
      }
    }
  }
  return;
}
