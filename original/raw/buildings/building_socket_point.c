#include "../original.h"

// 00404540
/* World position of one of a building's six sockets; returns its height above ground. */

int building_socket_point(T_building *building,char socket,T_position *point)

{
  sbyte sVar1;
  T_shape_entry *psVar2;
  int iVar3;
  ushort uVar4;
  int iVar5;
  ushort uVar6;
  struct __attribute__((packed)) { undefined4 local_8; short local_4; char tail[2]; } frame_8;

  psVar2 = shapes;
  frame_8.local_8 = (int)(short)((int)((int)(short)building->angle +
                              ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9);
  sVar1 = objs0_mem[(short)building->sprite].shapes[frame_8.local_8];
  uVar4 = building->anchor_x + (ushort)shapes[sVar1].origin_x * -0x100;
  point->x = uVar4;
  uVar6 = building->anchor_y + (ushort)psVar2[sVar1].origin_y * -0x100;
  iVar5 = socket * 3;
  point->y = uVar6;
  point->x = (ushort)psVar2[sVar1].sockets[iVar5] * 0x20 + uVar4;
  point->y = (ushort)psVar2[sVar1].sockets[iVar5 + 2] * 0x20 + uVar6;
  iVar5 = (uint)psVar2[sVar1].sockets[iVar5 + 1] * 0x10;
  if (socket < '\x03') {
    smoke_socket_offset((int)(short)building->sprite,frame_8.local_8,(int)socket,(short *)&frame_8.local_8);
    point->x = point->x + (short)frame_8.local_8;
    point->y = point->y + frame_8.local_4;
    iVar5 = iVar5 + (short)PART(frame_8.local_8,2,2);
  }
  iVar3 = calc_point_height(point->x,point->y);
  point->height = (short)iVar3;
  point->height = point->height + (short)iVar5;
  return iVar5;
}
