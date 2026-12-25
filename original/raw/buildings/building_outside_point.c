#include "../original.h"

// 004044b0
/* Point just outside the door of a building. */

uint32_t building_outside_point(T_building *building,short *point)

{
  sbyte sVar1;
  T_shape_entry *psVar2;
  short sVar3;
  short sVar4;

  psVar2 = shapes;
  sVar1 = objs0_mem[(short)building->sprite].shapes
          [(short)((int)((int)(short)building->angle +
                        ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
  sVar3 = building->anchor_x + (ushort)shapes[sVar1].origin_x * -0x100;
  *point = sVar3;
  sVar4 = building->anchor_y + (ushort)psVar2[sVar1].origin_y * -0x100;
  point[1] = sVar4;
  *point = psVar2[sVar1].outside_x * 0x40 + sVar3;
  point[1] = psVar2[sVar1].outside_y * 0x40 + sVar4;
  return;
}
