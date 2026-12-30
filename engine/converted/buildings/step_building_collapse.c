#include "../original.h"

// 00406f40
/* Building state 3: throw everyone out, then break into debris or start sinking. */

void step_building_collapse(T_building *object)

{
  sbyte sVar1;
  T_object *poVar2;

  sVar1 = object->collapse_timer + -1;
  object->collapse_timer = sVar1;
  if (sVar1 == 1) {
    sVar1 = object->inside;
    while (sVar1 != 0) {
      leave_building_slot((T_object *)object,0);
      sVar1 = object->inside;
    }
  }
  if (object->collapse_timer < 1) {
    if (object->substate == 1) {
      collapse_building_faces(object,0,1,0xffffffff,0,0,0xffffffff,0xffffffff,0);
      poVar2 = create_object(7,1,object->tribe,(T_position *)&object->x);
      if (poVar2 != (T_object *)0x0) {
        set_blast_parameters(poVar2,3,2,5,0x62,0x8c,1,0);
      }
    }
    else if (object->substate == 2) {
      *(T_building **)creation_args_top = object;
      *(undefined4 *)&creation_args_top->field_0x4 = 0;
      creation_args_top->unit_ptr = (T_object *)0x0;
      *(undefined4 *)&creation_args_top->field_0xc = 0;
      *(undefined4 *)&creation_args_top->field_0x10 = 0;
      creation_args_top = creation_args_top + 1;
      has_creation_args = 1;
      create_object(10,0x13,object->tribe,(T_position *)&object->x);
    }
    if ((object->flags3 & 0x40) == 0) {
      release_building(object);
      if (object->attacker != 0xff) {
        add_tribe_statistic(object->attacker,4,1);
      }
    }
    remove_object((T_object *)object);
  }
  return;
}
