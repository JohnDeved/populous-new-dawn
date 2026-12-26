#include "../original.h"

// 00445c20
/* Set an object's height to the ground and clear its thrown flag (flags4 0x400) */

void put_object_on_ground(T_object *object)

{
  int iVar1;

  iVar1 = calc_point_height(object->x,object->y);
  object->height = (short)iVar1;
  object->flags4 = object->flags4 & 0xfffffbff;
  return;
}
