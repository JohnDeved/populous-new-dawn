#include "../original.h"

// 004a8e70
/* Point one cell from the centre of a Head's cell, opposite to its angle. */

void worship_approach_point(T_object *object,T_position *point)

{
  undefined2 uVar1;
  undefined2 uVar2;

  uVar1 = object->x;
  uVar2 = object->y;
  point->x = uVar1;
  point->y = uVar2;
  point->x = (uVar1 & 0xfe00) + 0x100;
  point->y = (point->y & 0xfe00) + 0x100;
  move_by_angle(point,((short)((int)((int)(short)object->angle +
                                    ((int)(short)object->angle >> 0x1f & 0x1ffU)) >> 9) + 2U & 3) <<
                      9,0x200);
  return;
}
