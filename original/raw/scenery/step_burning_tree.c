#include "../original.h"

// 004a7bd0
/* Scenery state 5: create the flame, burn wood away, then delete or restore the object. */

void step_burning_tree(T_scenery *scenery)

{
  byte bVar1;
  char cVar2;
  short sVar3;
  int iVar4;
  T_scenery *scenery_00;

  if (scenery->substate == 0) {
    scenery->substate = 1;
    *(undefined4 *)creation_args_top = 1;
    *(undefined4 *)&creation_args_top->field_0x4 = 0;
    creation_args_top->unit_ptr = (T_object *)0x20;
    *(undefined4 *)&creation_args_top->field_0xc = 1;
    *(undefined4 *)&creation_args_top->field_0x10 = 0;
    creation_args_top = creation_args_top + 1;
    has_creation_args = 1;
    scenery_00 = (T_scenery *)create_object(5,10,0xff,(T_position *)&scenery->x);
    if (scenery_00 != (T_scenery *)0x0) {
      set_fire_lifetime(scenery_00,0x4c);
    }
  }
  else {
    sVar3 = scenery->burn_timer + -1;
    scenery->burn_timer = sVar3;
    if (sVar3 < 0) {
      if ((scenery->scenery_flags & 2) == 0) {
        delete_object(scenery);
        return;
      }
      bVar1 = unit_type_array_scenery[scenery->model].first_state;
      if ((scenery->flags2 & 0x100000) == 0) {
        empty_unit_function(scenery);
        scenery->state = bVar1;
        init_object_state((T_object *)scenery);
      }
      if ((unit_type_array_scenery[scenery->model].flags & 5) != 0) {
        take_timber((T_object *)scenery,5 - scenery->wood,-1);
        return;
      }
    }
    else {
      if (((unit_type_array_scenery[scenery->model].flags & 5) != 0) && (7 < scenery->wood)) {
        take_timber((T_object *)scenery,-4,-1);
      }
      if ((scenery->flags2 & 4) != 0) {
        scenery->flags2 = scenery->flags2 & 0xfffffffb;
        iVar4 = calc_point_height(scenery->x,scenery->y);
        scenery->height = (short)iVar4;
        scenery->flags4 = scenery->flags4 & 0xfffffbff;
        if ((unit_type_array_scenery[scenery->model].flags & 0x800000) == 0) {
          cVar2 = terrain_supports_person(&scenery->x);
          if ((cVar2 == '\0') && ((scenery->flags2 & 0x100000) == 0)) {
            empty_unit_function(scenery);
            scenery->state = 2;
            init_object_state((T_object *)scenery);
            return;
          }
        }
      }
    }
  }
  return;
}
