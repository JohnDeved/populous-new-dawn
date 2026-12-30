#include "../original.h"

// 00518480
/* State 29: put a person of a meeting on the ground and reveal a Spy. */

void initialize_ground_combat(T_object *object)

{
  uint uVar1;
  int iVar2;

  iVar2 = calc_point_height(object->x,object->y);
  object->flags4 = object->flags4 & 0xfffffbff;
  object->height = (short)iVar2;
  uVar1 = object->flags2;
  object->flags2 = uVar1 | 0x200;
  object->flags2 = uVar1 | 0x200200;
  if ((object->class == 1) && (object->model == 5)) {
    drop_spy_disguise(object);
  }
  object->substate = 0;
  object->flags2 = object->flags2 | 0x40000000;
  return;
}
