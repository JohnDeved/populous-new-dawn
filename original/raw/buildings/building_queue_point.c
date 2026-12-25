#include "../original.h"

// 00409710
/* WARNING: Removing unreachable block (ram,0x004097cb) */
/* WARNING: Removing unreachable block (ram,0x004097d5) */
/* Waiting place number n around a building */

void building_queue_point(T_building *param_1,int param_2,ushort *param_3)

{
  byte bVar1;
  byte bVar2;
  sbyte sVar3;
  sbyte sVar4;
  ushort uVar5;
  ushort uVar6;
  ushort uVar7;
  uint uVar8;
  uint uVar9;
  uint uVar10;
  int iVar11;
  uint uVar12;
  T_shape_entry *psVar13;
  uint uVar14;
  uint uVar15;
  struct __attribute__((packed)) { ushort local_2c; ushort local_2a; T_position local_28; } frame_2c;
  T_position local_20;
  uint local_18;
  uint local_14;
  uint local_e;
  uint local_8;
  int local_4;

  uVar5 = param_1->anchor_x;
  psVar13 = shapes + objs0_mem[(short)param_1->sprite].shapes
                     [(short)((int)((int)(short)param_1->angle +
                                   ((int)(short)param_1->angle >> 0x1f & 0x1ffU)) >> 9)];
  bVar1 = psVar13->origin_x;
  bVar2 = psVar13->origin_y;
  sVar3 = psVar13->inside_y;
  uVar7 = param_1->anchor_y;
  local_e = CONCAT22(PART(local_e,2,2),param_1->anchor_y + (ushort)bVar2 * -0x100);
  sVar4 = psVar13->inside_x;
  uVar6 = param_1->anchor_x;
  building_outside_point(param_1,(short *)&frame_2c.local_2c);
  uVar14 = (uint)(ushort)((((short)sVar4 + (ushort)bVar1 * -4) * 0x40 + uVar6) - frame_2c.local_2c);
  uVar8 = (uint)(ushort)((((short)sVar3 + (ushort)bVar2 * -4) * 0x40 + uVar7) - frame_2c.local_2a);
  if (0x7fff < uVar14) {
    uVar14 = uVar14 - 0x10000;
  }
  if (0x7fff < uVar8) {
    uVar8 = uVar8 - 0x10000;
  }
  uVar7 = calc_angle(uVar14,-uVar8);
  uVar8 = (uVar7 & 0x7ff) + 0x100 >> 9 & 3;
  frame_2c.local_28.x = frame_2c.local_2c;
  frame_2c.local_28.y = frame_2c.local_2a;
  uVar14 = (uVar8 - 1 & 3) << 9;
  if (param_2 == 0) goto LAB_00409ad5;
  switch(uVar8) {
  case 0:
    frame_2c.local_28.y = (frame_2c.local_2a & 0xfe00) + 0x1c0;
    frame_2c.local_28.x = ((short)((int)((int)(short)frame_2c.local_2c + ((int)(short)frame_2c.local_2c >> 0x1f & 0x3fU)) >> 6)
                  - 1U | 1) << 6;
    break;
  case 1:
    frame_2c.local_28.x = (frame_2c.local_2c & 0xfe00) + 0x1c0;
    goto LAB_004098d4;
  case 2:
    frame_2c.local_28.y = (frame_2c.local_2a & 0xfe00) + 0x40;
    frame_2c.local_28.x = ((short)((int)((int)(short)frame_2c.local_2c + ((int)(short)frame_2c.local_2c >> 0x1f & 0x3fU)) >> 6)
                  - 1U | 1) << 6;
    break;
  case 3:
    frame_2c.local_28.x = (frame_2c.local_2c & 0xfe00) + 0x40;
LAB_004098d4:
    frame_2c.local_28.y = ((short)((int)((int)(short)frame_2c.local_2a + ((int)(short)frame_2c.local_2a >> 0x1f & 0x3fU)) >> 6)
                  - 1U | 1) << 6;
  }
  frame_2c.local_28.height = 0;
  if (0 < param_2) {
    local_4 = param_2;
    local_14 = (uint)(ushort)(uVar5 + (ushort)bVar1 * -0x100);
    local_8 = local_e & 0xffff;
    do {
      uVar15 = uVar14 + 0x200 & 0x7ff;
      local_20.x = frame_2c.local_28.x;
      local_20.y = frame_2c.local_28.y;
      local_20.height = frame_2c.local_28.height;
      move_by_angle(&local_20,(ushort)uVar15,0x80);
      uVar9 = local_14 - local_20.x;
      uVar8 = uVar9;
      if ((int)uVar9 < 0) {
        uVar8 = -uVar9;
      }
      uVar10 = uVar9;
      if (((uVar8 & 0x8000) != 0) && (uVar10 = uVar8 - 0x10000, (int)uVar9 < 1)) {
        uVar10 = 0x10000 - uVar8;
      }
      uVar9 = local_8 - local_20.y;
      uVar8 = uVar9;
      if ((int)uVar9 < 0) {
        uVar8 = -uVar9;
      }
      uVar12 = uVar9;
      if (((uVar8 & 0x8000) != 0) && (uVar12 = uVar8 - 0x10000, (int)uVar9 < 1)) {
        uVar12 = 0x10000 - uVar8;
      }
      if ((int)uVar10 < 0) {
        uVar10 = -uVar10;
      }
      if ((int)uVar12 < 0) {
        uVar12 = -uVar12;
      }
      local_18 = (int)(uVar10 + ((int)uVar10 >> 0x1f & 0x1ffU)) >> 9;
      if ((psVar13->mask
           [local_18 + (uint)psVar13->width * ((int)(uVar12 + ((int)uVar12 >> 0x1f & 0x1ffU)) >> 9)]
          & 1) == 0) {
        uVar14 = uVar15;
      }
      local_20.x = frame_2c.local_28.x;
      local_20.y = frame_2c.local_28.y;
      local_20.height = frame_2c.local_28.height;
      move_by_angle(&local_20,(ushort)uVar14,0x80);
      uVar9 = local_14 - local_20.x;
      local_18 = local_18 & 0xffffff00;
      uVar8 = uVar9;
      if ((int)uVar9 < 0) {
        uVar8 = -uVar9;
      }
      uVar15 = uVar9;
      if (((uVar8 & 0x8000) != 0) && (uVar15 = uVar8 - 0x10000, (int)uVar9 < 1)) {
        uVar15 = 0x10000 - uVar8;
      }
      iVar11 = wrapped_coordinate_difference(local_e,CONCAT22(local_20.height,local_20.y));
      if ((int)uVar15 < 0) {
        uVar15 = -uVar15;
      }
      if (iVar11 < 0) {
        iVar11 = -iVar11;
      }
      if ((psVar13->mask
           [((int)(uVar15 + ((int)uVar15 >> 0x1f & 0x1ffU)) >> 9) +
            (uint)psVar13->width * ((int)(iVar11 + (iVar11 >> 0x1f & 0x1ffU)) >> 9)] & 4) != 0) {
        local_18 = CONCAT31(((B3 *)((uint8_t *)&(local_18) + 1))->v,1);
      }
      if ((char)local_18 == '\0') {
        uVar14 = uVar14 - 0x200 & 0x7ff;
      }
      move_by_angle(&frame_2c.local_28,(ushort)uVar14,0x80);
      local_4 = local_4 + -1;
    } while (local_4 != 0);
  }
LAB_00409ad5:
  *param_3 = frame_2c.local_28.x;
  param_3[1] = frame_2c.local_28.y;
  return;
}
