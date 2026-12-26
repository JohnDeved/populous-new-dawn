#include "../original.h"

// 0040a460
/* WARNING: Removing unreachable block (ram,0x0040a63f) */
/* WARNING: Removing unreachable block (ram,0x0040a5b0) */
/* WARNING: Removing unreachable block (ram,0x0040a5ba) */
/* WARNING: Removing unreachable block (ram,0x0040a649) */
/* Point on the line through the door closest to a position, shifted a little outward. */

void building_approach_point(T_building *building,T_position *from,T_position *point)

{
  sbyte sVar1;
  bool bVar2;
  ushort uVar3;
  int iVar4;
  int iVar5;
  uint uVar6;
  uint uVar7;
  struct __attribute__((packed)) { undefined1 local_18[6]; ushort uStack_12; undefined1 local_10[6]; ushort uStack_a; T_position local_8; ushort uStack_2; } frame_18;

  sVar1 = objs0_mem[(short)building->sprite].shapes
          [(short)((int)((int)(short)building->angle +
                        ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
  PART(frame_18.local_18,2,2) =
       building->anchor_y + (ushort)shapes[sVar1].origin_y * -0x100 + shapes[sVar1].outside_y * 0x40
  ;
  PART(frame_18.local_18,0,2) =
       building->anchor_x + (ushort)shapes[sVar1].origin_x * -0x100 + shapes[sVar1].outside_x * 0x40
  ;
  sVar1 = objs0_mem[(short)building->sprite].shapes
          [(short)((int)((int)(short)building->angle +
                        ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
  frame_18.uStack_12 = building->anchor_y + (ushort)shapes[sVar1].origin_y * -0x100 +
              shapes[sVar1].inside_y * 0x40;
  PART(frame_18.local_18,4,2) =
       building->anchor_x + (ushort)shapes[sVar1].origin_x * -0x100 + shapes[sVar1].inside_x * 0x40;
  iVar4 = calc_squared_distance_toroidal(from,(T_position *)frame_18.local_18);
  iVar5 = calc_squared_distance_toroidal(from,(T_position *)(frame_18.local_18 + 4));
  if (iVar4 < iVar5) {
    PART(frame_18.local_10,0,4) = PART(frame_18.local_18,0,4);
    PART(frame_18.local_10,4,2) = PART(frame_18.local_18,4,2);
    frame_18.uStack_a = frame_18.uStack_12;
    iVar5 = iVar4;
  }
  else {
    PART(frame_18.local_10,0,2) = PART(frame_18.local_18,4,2);
    PART(frame_18.local_10,2,2) = frame_18.uStack_12;
    PART(frame_18.local_10,4,2) = PART(frame_18.local_18,0,2);
    frame_18.uStack_a = PART(frame_18.local_18,2,2);
  }
  frame_18.local_8.x = PART(frame_18.local_10,0,2);
  frame_18.local_8.y = PART(frame_18.local_10,2,2);
  uVar7 = (uint)(ushort)(PART(frame_18.local_10,4,2) - PART(frame_18.local_10,0,2));
  uVar6 = (uint)(ushort)(frame_18.uStack_a - PART(frame_18.local_10,2,2));
  if (0x7fff < uVar7) {
    uVar7 = uVar7 - 0x10000;
  }
  if (0x7fff < uVar6) {
    uVar6 = uVar6 - 0x10000;
  }
  uVar3 = calc_angle(uVar7,-uVar6);
  do {
    frame_18.local_8.height = frame_18.local_8.x;
    frame_18.uStack_2 = frame_18.local_8.y;
    move_by_angle(&frame_18.local_8,uVar3 & 0x7ff,0x40);
    iVar4 = calc_squared_distance_toroidal(from,&frame_18.local_8);
    bVar2 = iVar4 < iVar5;
    iVar5 = iVar4;
  } while (bVar2);
  uVar7 = (uint)(ushort)(PART(frame_18.local_18,0,2) - PART(frame_18.local_18,4,2));
  uVar6 = (uint)(ushort)(PART(frame_18.local_18,2,2) - frame_18.uStack_12);
  if (0x7fff < uVar7) {
    uVar7 = uVar7 - 0x10000;
  }
  if (0x7fff < uVar6) {
    uVar6 = uVar6 - 0x10000;
  }
  uVar3 = calc_angle(uVar7,-uVar6);
  move_by_angle((T_position *)&frame_18.local_8.height,uVar3 & 0x7ff,0x20);
  point->x = frame_18.local_8.height;
  point->y = frame_18.uStack_2;
  return;
}
