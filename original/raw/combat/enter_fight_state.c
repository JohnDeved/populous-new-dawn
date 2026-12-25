#include "../original.h"

// 005184e0
/* Person state 25: on the ground, Spy revealed; a ghost is deleted */

void enter_fight_state(T_object *object)

{
  uint uVar1;
  int iVar2;

  lose_invisibility(object);
  if ((object->flags4 & 0x800) != 0) {
    delete_object(object);
    mark_ghost_fought();
    return;
  }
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
