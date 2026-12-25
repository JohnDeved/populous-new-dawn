#include "../original.h"

// 00409f90
/* Point where a workshop builds and launches its vehicle */

void workshop_vehicle_point(T_building *building,ushort *param_2)

{
  sbyte sVar1;
  ushort angle;
  ushort length;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  angle = frame_8.local_8.x;
  length = frame_8.local_8.x;
  switch(building->model) {
  case 0xd:
  case 0xe:
    angle = building->angle & 0x7ff;
    length = 0x200;
    break;
  case 0xf:
  case 0x10:
    angle = building->angle - 0x200 & 0x7ff;
    length = 0x500;
  }
  sVar1 = objs0_mem[(short)building->sprite].shapes
          [(short)((int)((int)(short)building->angle +
                        ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
  frame_8.local_8.y = ((short)shapes[sVar1].inside_y + (ushort)shapes[sVar1].origin_y * -4) * 0x40 +
              building->anchor_y;
  frame_8.local_8.x = ((short)shapes[sVar1].inside_x + (ushort)shapes[sVar1].origin_x * -4) * 0x40 +
              building->anchor_x;
  frame_8.local_8.height = 0;
  move_by_angle(&frame_8.local_8,angle,length);
  *param_2 = frame_8.local_8.x;
  param_2[1] = frame_8.local_8.y;
  return;
}
