#include "../original.h"

// 0040a6b0
/* WARNING: Removing unreachable block (ram,0x0040a8a4) */
/* WARNING: Removing unreachable block (ram,0x0040a8ae) */
/* Point where a Spy stands to sabotage: the marked shape cell, else the door cell. */

void building_sabotage_point(T_building *building,T_position *point)

{
  sbyte sVar1;
  ushort *puVar2;
  uint uVar3;
  ushort uVar4;
  short sVar5;
  short sVar6;
  int iVar7;
  ushort uVar8;
  short sVar9;
  char cVar10;
  uint uVar11;
  undefined4 local_328;
  struct __attribute__((packed)) { int local_324; short local_320[2]; ushort uStack_31c; ushort local_31a[397]; } frame_324;

  iVar7 = (int)objs0_mem[(short)building->sprite].shapes
               [(short)((int)((int)(short)building->angle +
                             ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
  local_328 = CONCAT31(((B3 *)((uint8_t *)&(local_328) + 1))->v,(char)(building->anchor_x >> 8)) & 0xfffffffe;
  local_328 = CONCAT22(PART(local_328,2,2),CONCAT11((char)(building->anchor_y >> 8),(char)local_328)) &
              0xfffffeff;
  PART(local_328,0,2) =
       CONCAT11(PART(local_328,1,1) - shapes[iVar7].origin_y,(char)local_328 - shapes[iVar7].origin_x);
  cVar10 = '\0';
  shape_cells(iVar7,local_328,frame_324.local_320,&frame_324.local_324);
  iVar7 = 0;
  if (0 < frame_324.local_324) {
    puVar2 = frame_324.local_31a;
    do {
      if ((*puVar2 & 0x20) != 0) {
        cVar10 = '\x01';
        break;
      }
      puVar2 = puVar2 + 4;
      iVar7 = iVar7 + 1;
    } while (iVar7 < frame_324.local_324);
  }
  if (cVar10 == '\0') {
    sVar1 = objs0_mem[(short)building->sprite].shapes
            [(short)((int)((int)(short)building->angle +
                          ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
    uVar8 = ((short)shapes[sVar1].outside_x + (ushort)shapes[sVar1].origin_x * -4) * 0x40 +
            building->anchor_x;
    uVar4 = ((short)shapes[sVar1].outside_y + (ushort)shapes[sVar1].origin_y * -4) * 0x40 +
            building->anchor_y;
  }
  else {
    local_328 = (&frame_324.uStack_31c)[iVar7 * 4] & 0xfffffffe;
    uVar4 = (ushort)local_328;
    PART(local_328,1,1) = (byte)(local_328 >> 8) & 0xfe;
    uVar8 = ((uVar4 & 0xff) + 1) * 0x100;
    uVar4 = (PART(local_328,1,1) + 1) * 0x100;
  }
  sVar9 = (uVar8 & 0xfe00) + 0x100;
  sVar5 = (uVar4 & 0xfe00) + 0x100;
  sVar1 = objs0_mem[(short)building->sprite].shapes
          [(short)((int)((int)(short)building->angle +
                        ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
  uVar11 = (uint)(ushort)((((short)shapes[sVar1].inside_x + (ushort)shapes[sVar1].origin_x * -4) *
                           0x40 - sVar9) + building->anchor_x);
  uVar3 = (uint)(ushort)((((short)shapes[sVar1].inside_y + (ushort)shapes[sVar1].origin_y * -4) *
                          0x40 - sVar5) + building->anchor_y);
  if (0x7fff < uVar11) {
    uVar11 = uVar11 - 0x10000;
  }
  if (0x7fff < uVar3) {
    uVar3 = uVar3 - 0x10000;
  }
  uVar4 = calc_angle(uVar11,-uVar3);
  sVar6 = frame_324.local_320[0];
  switch(((uVar4 & 0x7ff) + 0x100 & 0x600) >> 9) {
  case 0:
    frame_324.local_320[0] = 0x100;
    sVar6 = 0x1e0;
    break;
  case 1:
    frame_324.local_320[0] = 0x1e0;
    sVar6 = 0x100;
    break;
  case 2:
    frame_324.local_320[0] = 0x100;
    sVar6 = 0x20;
    break;
  case 3:
    frame_324.local_320[0] = 0x20;
    sVar6 = 0x100;
  }
  local_328 = CONCAT22(sVar5,sVar9) & 0xfe00fe00;
  point->x = (short)local_328 + frame_324.local_320[0];
  point->y = PART(local_328,2,2) + sVar6;
  return;
}
