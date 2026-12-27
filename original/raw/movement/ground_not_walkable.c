#include "../original.h"

// 004e7880
/* Test whether the walk mask blocks a point, or its slope is too steep */

bool ground_not_walkable(T_position *position,T_object *object)

{
  byte bVar1;
  int iVar2;

  bVar1 = object->physics;
  if ((movement_types[bVar1].field_0x18 & 8) == 0) {
    iVar2 = (uint)*(byte *)((int)&position->y + 1) * 0x100 + (uint)*(byte *)((int)&position->x + 1);
    return (*(byte *)(game_state.walk_map_pointer + (iVar2 >> 3)) & '\x01' << ((byte)iVar2 & 7)) ==
           0;
  }
  iVar2 = terrain_triangle_height_range(position);
  return *(short *)&movement_types[bVar1].field_0x10 < iVar2;
}
