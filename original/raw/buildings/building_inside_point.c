#include "../original.h"

// 00404420
/* Point just inside the door of a building. */

void building_inside_point(T_building *object,short *param_2)

{
  sbyte sVar1;
  T_shape_entry *psVar2;
  short sVar3;
  short sVar4;

  psVar2 = shapes;
  sVar1 = objs0_mem[(short)object->sprite].shapes
          [(short)((int)((int)(short)object->angle + ((int)(short)object->angle >> 0x1f & 0x1ffU))
                  >> 9)];
  sVar4 = object->anchor_x + (ushort)shapes[sVar1].origin_x * -0x100;
  *param_2 = sVar4;
  sVar3 = object->anchor_y + (ushort)psVar2[sVar1].origin_y * -0x100;
  param_2[1] = sVar3;
  *param_2 = psVar2[sVar1].inside_x * 0x40 + sVar4;
  param_2[1] = psVar2[sVar1].inside_y * 0x40 + sVar3;
  return;
}
