#include "../original.h"

// 00500e20
/* Enter a state of a class 10 object (body, fight, formation and other helpers). */

void init_internal_object_state(T_object *object)

{
  int iVar1;

  switch(object->state) {
  case 1:
    return;
  case 2:
    iVar1 = calc_point_height(object->x,object->y);
    object->height = (short)iVar1;
    object->flags4 = object->flags4 & 0xfffffbff;
    return;
  case 4:
    object->substate = 0;
    object->flags2 = object->flags2 | 0x40000000;
    return;
  case 5:
    return;
  case 6:
    return;
  case 8:
    init_fight_state(object);
    return;
  case 0xc:
    step_body((T_person *)object);
  }
  return;
}
