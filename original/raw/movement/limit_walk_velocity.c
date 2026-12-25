#include "../original.h"

// 004e78f0
/* Clamp a velocity to the horizontal and vertical walking limits of the object's physics row */

void limit_walk_velocity(T_object *object,short *velocity)

{
  short sVar1;
  short sVar2;
  int iVar3;

  sVar1 = movement_types[object->physics].x;
  iVar3 = (int)sVar1;
  sVar2 = movement_types[object->physics].climb_limit;
  if ((int)*velocity < -iVar3) {
    *velocity = -sVar1;
  }
  if (iVar3 < *velocity) {
    *velocity = sVar1;
  }
  if ((int)velocity[2] < -iVar3) {
    velocity[2] = -sVar1;
  }
  if (iVar3 < velocity[2]) {
    velocity[2] = sVar1;
  }
  if ((int)velocity[1] < -(int)sVar2) {
    velocity[1] = -sVar2;
  }
  if ((int)sVar2 < (int)velocity[1]) {
    velocity[1] = sVar2;
  }
  return;
}
