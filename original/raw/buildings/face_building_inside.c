#include "../original.h"

// 0040a980
/* WARNING: Removing unreachable block (ram,0x0040aa08) */
/* WARNING: Removing unreachable block (ram,0x0040aa12) */
/* Turn a person at once toward the point inside the door of a building. */

void face_building_inside(T_object *object,T_building *building)

{
  sbyte sVar1;
  ushort uVar2;
  uint uVar3;
  uint uVar4;

  sVar1 = objs0_mem[(short)building->sprite].shapes
          [(short)((int)((int)(short)building->angle +
                        ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
  uVar4 = (uint)(ushort)((((short)shapes[sVar1].inside_x + (ushort)shapes[sVar1].origin_x * -4) *
                          0x40 - object->x) + building->anchor_x);
  uVar3 = (uint)(ushort)((((short)shapes[sVar1].inside_y + (ushort)shapes[sVar1].origin_y * -4) *
                          0x40 - object->y) + building->anchor_y);
  if (0x7fff < uVar4) {
    uVar4 = uVar4 - 0x10000;
  }
  if (0x7fff < uVar3) {
    uVar3 = uVar3 - 0x10000;
  }
  uVar2 = calc_angle(uVar4,-uVar3);
  uVar2 = uVar2 & 0x7ff;
  if ((object->flags2 & 0x80) != 0) {
    object->turn_to_x = uVar2;
  }
  object->heading = uVar2;
  if ((object->flags2 & 0x8000) == 0) {
    object->angle = uVar2;
  }
  else {
    object->angle = uVar2 + 0x400 & 0x7ff;
  }
  release_route(object);
  object->turn_to_x = uVar2;
  uVar4 = object->flags2;
  object->flags2 = uVar4 | 0x80;
  object->flags2 = uVar4 | 0x1080;
  return;
}
