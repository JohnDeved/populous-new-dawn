#include "../original.h"

// 004fa8f0
/* Per-turn visit of a class 6 object by state: reward, trigger, workpiece, T_reward picture, linked
   object */

void step_general_object(T_object *object)

{
  int iVar1;

  switch(object->state) {
  case 1:
    if ((object->flags2 & 4) != 0) {
      iVar1 = calc_point_height(object->x,object->y);
      object->flags4 = object->flags4 & 0xfffffbff;
      object->height = (short)iVar1;
      object->flags2 = object->flags2 & 0xfffffffb;
      return;
    }
    break;
  case 2:
    align_model_to_cell(object);
    return;
  case 3:
    if ((object->flags2 & 4) != 0) {
      iVar1 = calc_point_height(object->x,object->y);
      object->flags4 = object->flags4 & 0xfffffbff;
      object->height = (short)iVar1;
      object->flags2 = object->flags2 & 0xfffffffb;
      return;
    }
    break;
  case 4:
    deliver_reward(object);
    return;
  case 5:
    step_trigger(object);
    return;
  case 6:
    step_workpiece(object);
    return;
  case 7:
    return;
  case 8:
    step_reward_picture(object);
    return;
  case 10:
    follow_linked_object(object,&object->field_0xa4);
  }
  return;
}
