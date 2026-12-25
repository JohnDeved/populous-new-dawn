#include "../original.h"

// 00503550
/* WARNING: Removing unreachable block (ram,0x00503986) */
/* WARNING: Removing unreachable block (ram,0x00503990) */
/* Tip over and sink a building in water */

void step_sinking_building(T_building *param_1)

{
  char cVar1;
  char cVar2;
  byte bVar3;
  T_object *poVar4;
  byte bVar5;
  ushort uVar6;
  ushort uVar7;
  ushort uVar8;
  ushort uVar9;
  ushort uVar10;
  ushort uVar11;
  sbyte sVar12;
  ushort uVar13;
  ushort uVar14;
  short sVar15;
  uint uVar16;
  uint uVar17;
  int iVar18;
  int iVar19;
  ushort *puVar20;
  T_shape_entry *psVar21;
  uint uVar22;
  ushort *puVar23;
  int iVar24;
  int *piVar25;
  byte local_94;
  byte bStack_91;
  ushort local_90;
  undefined2 local_8e;
  undefined2 local_8c;
  undefined2 local_8a;
  ushort local_88;
  ushort local_86;
  T_position local_84;
  uint local_7c;
  byte *local_78;
  int local_74;
  undefined4 local_70;
  ushort local_6c [2];
  int local_68;
  ushort local_64;
  int local_60;
  ushort local_5c;
  int local_58;
  ushort local_54;
  int local_50;
  ushort local_4c;
  int local_48;
  ushort local_44;
  int local_40;
  ushort local_3c;
  int local_38;
  ushort local_34;
  int local_30;
  ushort local_2c;
  uint local_28;
  uint local_24;
  int local_20 [8];

  sVar12 = param_1->phase_timer + -1;
  iVar24 = 0;
  param_1->phase_timer = sVar12;
  if (sVar12 < 1) {
    guard_post_count = 0;
    for (poVar4 = secondary_objects_active; poVar4 != (T_object *)0x0; poVar4 = poVar4->next) {
      if ((poVar4->class == 10) && (poVar4->model == 0x10)) {
        guard_post_count = guard_post_count + 1;
      }
    }
    guard_post_smoke_interval = 0;
    if ((int)guard_post_count < 0x21) {
      guard_post_smoke_interval = 8;
    }
    if ((int)guard_post_count < 0x16) {
      guard_post_smoke_interval = 4;
    }
    if ((int)guard_post_count < 0xd) {
      guard_post_smoke_interval = 2;
    }
    remove_object((T_object *)param_1);
    return;
  }
  piVar25 = local_20;
  for (iVar18 = 8; iVar18 != 0; iVar18 = iVar18 + -1) {
    *piVar25 = 0;
    piVar25 = piVar25 + 1;
  }
  building_inside_point(param_1,(short *)&local_88);
  local_88 = (local_88 & 0xfe00) + 0x100;
  local_86 = (local_86 & 0xfe00) + 0x100;
  local_70 = (short *)(CONCAT31(((B3 *)((uint8_t *)&(local_70) + 1))->v,(char)(param_1->anchor_x >> 8)) & 0xfffffffe);
  local_70 = (short *)(CONCAT22(PART(local_70,2,2),
                                CONCAT11((char)(param_1->anchor_y >> 8),(undefined1)local_70)) &
                      0xfffffeff);
  psVar21 = shapes + objs0_mem[(short)param_1->sprite].shapes
                     [(short)((int)((int)(short)param_1->angle +
                                   ((int)(short)param_1->angle >> 0x1f & 0x1ffU)) >> 9)];
  PART(local_8e,0,1) = (char)local_70;
  PART(local_8e,0,1) = (char)local_8e - psVar21->origin_x;
  PART(local_8e,1,1) = (char)((uint)local_70 >> 8);
  local_8e = CONCAT11(PART(local_8e,1,1) - psVar21->origin_y,(char)local_8e);
  local_7c = (uint)psVar21->width;
  local_78 = psVar21->mask;
  local_74 = 0;
  local_8c = local_8e;
  if (psVar21->depth != 0) {
    local_24 = (uint)psVar21->depth;
    do {
      if (0 < (int)local_7c) {
        local_28 = local_7c;
        do {
          bStack_91 = (byte)(local_8c >> 8);
          bVar5 = bStack_91;
          bVar3 = (byte)local_8c;
          if ((*local_78 & 5) != 0) {
            local_74 = local_74 + 1;
            if ((*local_78 & 4) == 0) {
              iVar18 = 1;
              local_6c[0] = local_8c;
              local_70 = (short *)(((local_8c & 0xfe) * 2 | local_8c & 0xfe00) * 4 + 0x8a03e4);
            }
            else {
              iVar18 = 9;
              local_94 = bVar3 & 0xfe;
              bStack_91 = bStack_91 & 0xfe;
              cVar1 = bStack_91 + 2;
              local_8a = CONCAT11(cVar1,local_94 - 2);
              uVar13 = local_8a;
              local_6c[0] = local_8a;
              local_8a = CONCAT11(cVar1,bVar3) & 0xfffe;
              uVar14 = local_8a;
              local_64 = local_8a;
              cVar2 = local_94 + 2;
              local_8a = CONCAT11(cVar1,cVar2);
              uVar6 = local_8a;
              local_5c = local_8a;
              local_8a = CONCAT11(bVar5,cVar2) & 0xfeff;
              uVar7 = local_8a;
              local_54 = local_8a;
              cVar1 = bStack_91 - 2;
              local_8a = CONCAT11(cVar1,cVar2);
              uVar8 = local_8a;
              local_4c = local_8a;
              local_8a = CONCAT11(cVar1,bVar3) & 0xfffe;
              uVar9 = local_8a;
              local_44 = local_8a;
              local_8a = CONCAT11(cVar1,local_94 - 2);
              uVar10 = local_8a;
              local_3c = local_8a;
              local_8a = CONCAT11(bVar5,local_94 - 2) & 0xfeff;
              uVar11 = local_8a;
              local_34 = local_8a;
              local_8a = local_8c & 0xfefe;
              local_2c = local_8a;
              local_70 = (short *)(((uVar13 & 0xfe) * 2 | uVar13 & 0xfe00) * 4 + 0x8a03e4);
              local_68 = ((uVar14 & 0xfe) * 2 | uVar14 & 0xfe00) * 4 + 0x8a03e4;
              local_60 = ((uVar6 & 0xfe) * 2 | uVar6 & 0xfe00) * 4 + 0x8a03e4;
              local_58 = ((uVar7 & 0xfe) * 2 | uVar7 & 0xfe00) * 4 + 0x8a03e4;
              local_50 = ((uVar8 & 0xfe) * 2 | uVar8 & 0xfe00) * 4 + 0x8a03e4;
              local_48 = ((uVar9 & 0xfe) * 2 | uVar9 & 0xfe00) * 4 + 0x8a03e4;
              local_40 = ((uVar10 & 0xfe) * 2 | uVar10 & 0xfe00) * 4 + 0x8a03e4;
              local_38 = ((uVar11 & 0xfe) * 2 | uVar11 & 0xfe00) * 4 + 0x8a03e4;
              local_30 = ((local_8a & 0xfe) * 2 | local_8a & 0xfe00) * 4 + 0x8a03e4;
            }
            if (iVar18 != 0) {
              piVar25 = &local_70;
              do {
                if ((terrain_categories[*(byte *)(*piVar25 + 0xc) & 0xf].kind & 2) != 0) {
                  if (piVar25 == &local_70) {
                    iVar24 = iVar24 + 1;
                  }
                  local_90 = *(ushort *)(piVar25 + 1) & 0xfefe;
                  uVar22 = (uint)(ushort)(((*(ushort *)(piVar25 + 1) & 0xfe) + 1) * 0x100 - local_88
                                         );
                  uVar16 = (uint)(ushort)(((local_90 >> 8) + 1) * 0x100 - local_86);
                  if (0x7fff < uVar22) {
                    uVar22 = uVar22 - 0x10000;
                  }
                  if (0x7fff < uVar16) {
                    uVar16 = uVar16 - 0x10000;
                  }
                  uVar13 = calc_angle(uVar22,-uVar16);
                  local_20[((uVar13 & 0x7ff) + 0x80 & 0x700) >> 8] =
                       local_20[((uVar13 & 0x7ff) + 0x80 & 0x700) >> 8] + 1;
                }
                piVar25 = piVar25 + 2;
                iVar18 = iVar18 + -1;
              } while (iVar18 != 0);
            }
          }
          local_8c = CONCAT11(bVar5,bVar3 + 2);
          local_78 = local_78 + 1;
          local_28 = local_28 - 1;
        } while (local_28 != 0);
      }
      local_24 = local_24 - 1;
      local_8c = CONCAT11(PART(local_8c,1,1) + '\x02',(char)local_8e);
    } while (local_24 != 0);
  }
  iVar18 = 0;
  do {
    iVar19 = -1;
    puVar20 = local_6c + iVar18 * 2 + -2;
    puVar20[0] = 0;
    puVar20[1] = 0;
    do {
      uVar22 = iVar19 + iVar18;
      iVar19 = iVar19 + 1;
      *(int *)puVar20 = *(int *)puVar20 + local_20[uVar22 & 7];
    } while (iVar19 < 2);
    iVar18 = iVar18 + 1;
  } while (iVar18 < 8);
  uVar16 = 0;
  iVar18 = 0;
  uVar22 = (uint)local_70;
  do {
    if (iVar18 < *(int *)(local_6c + uVar16 * 2 + -2)) {
      iVar18 = *(int *)(local_6c + uVar16 * 2 + -2);
      uVar22 = uVar16;
    }
    uVar16 = uVar16 + 1;
  } while ((int)uVar16 < 8);
  if (iVar24 < local_74) {
    if ((short)param_1->annex == iVar18) {
      uVar22 = (uint)(short)param_1->smoke;
    }
    param_1->smoke = (ushort)uVar22;
    param_1->annex = (ushort)iVar18;
  }
  else {
    uVar22 = (uint)(short)param_1->smoke;
  }
  uVar16 = (uint)(ushort)param_1->tilt;
  local_70 = &param_1->roll;
  uVar17 = (uint)(ushort)*local_70;
  if (0x200 < (ushort)param_1->tilt) {
    uVar16 = 0x800 - uVar16;
  }
  if (0x200 < (ushort)*local_70) {
    uVar17 = 0x800 - uVar17;
  }
  if ((0x38 < (int)uVar16) || (0x38 < (int)uVar17)) {
    param_1->substate = 2;
  }
  if (param_1->substate == 0) {
    uVar14 = (ushort)(uVar22 << 8);
    param_1->occupants[1] = uVar14;
    uVar13 = param_1->angle;
    param_1->occupants[0] = uVar14;
    param_1->occupants[2] = 0;
    param_1->substate = 1;
    param_1->occupants[3] = 1;
    uVar13 = turn_direction(uVar14,uVar13);
    param_1->occupants[4] = 0;
    param_1->occupants[5] = uVar13;
    if ((uVar13 == 0) ||
       (sVar15 = angle_distance(param_1->occupants[1],param_1->angle), 0x3ff < sVar15)) {
      param_1->occupants[5] = (-(ushort)((param_1->counter & 1) == 0) & 0xfffe) + 1;
    }
    goto LAB_00503db9;
  }
  if (param_1->substate == 2) {
    uVar13 = param_1->occupants[2] + 2;
    param_1->occupants[2] = uVar13;
    if ((short)uVar13 < 0) {
      param_1->occupants[2] = 0;
    }
    if (0x1a < (short)param_1->occupants[2]) {
      param_1->occupants[2] = 0x1a;
    }
    local_84.height = 0;
    local_84.x = param_1->anchor_x;
    uVar13 = param_1->occupants[0];
    local_84.y = param_1->anchor_y;
    move_by_angle(&local_84,uVar13,param_1->occupants[2]);
    param_1->anchor_y = local_84.y;
    param_1->anchor_x = local_84.x;
    local_84.x = param_1->x;
    local_84.y = param_1->y;
    local_84.height = param_1->height;
    move_by_angle(&local_84,uVar13,param_1->occupants[2]);
    move_object((T_object *)param_1,&local_84);
  }
  uVar13 = (short)uVar22 << 8;
  bVar3 = param_1->counter;
  param_1->occupants[1] = uVar13;
  if ((bVar3 & 7) == 0) {
    uVar14 = param_1->occupants[3] + 2;
    param_1->occupants[3] = uVar14;
    if ((short)uVar14 < 0) {
      param_1->occupants[3] = 0;
    }
    if (0x14 < (short)param_1->occupants[3]) {
      param_1->occupants[3] = 0x14;
    }
  }
  param_1->height = param_1->height - param_1->occupants[3];
  puVar20 = param_1->occupants;
  uVar13 = turn_angle_toward(*puVar20,uVar13,5);
  *puVar20 = uVar13;
  sVar15 = turn_direction(*puVar20,param_1->angle);
  if (sVar15 < 1) {
    if (-1 < (short)param_1->occupants[5]) goto LAB_00503cd2;
    param_1->occupants[4] = param_1->occupants[4] + 2;
  }
  else if ((short)param_1->occupants[5] < 1) {
LAB_00503cd2:
    param_1->occupants[4] = param_1->occupants[4] - 6;
  }
  else {
    param_1->occupants[4] = param_1->occupants[4] + 2;
  }
  puVar20 = param_1->occupants + 4;
  puVar23 = param_1->occupants + 5;
  if (((short)*puVar20 < 1) && (*puVar23 = -*puVar23, (short)*puVar20 < 0)) {
    *puVar20 = 0;
  }
  if (0x38 < (short)*puVar20) {
    *puVar20 = 0x38;
  }
  uVar13 = *puVar20 * *puVar23 + param_1->angle;
  param_1->angle = uVar13;
  param_1->angle = uVar13 & 0x7ff;
LAB_00503db9:
  tilt_toward_sector(param_1->occupants[0],(ushort *)&param_1->tilt,(ushort *)local_70);
  return;
}
