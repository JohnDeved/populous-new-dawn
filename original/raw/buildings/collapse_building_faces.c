#include "../original.h"

// 00407860
/* Choose model faces and turn them into flying debris */

int collapse_building_faces
              (int param_1,char param_2,char param_3,byte param_4,int param_5,char param_6,
              int param_7,int param_8,char param_9)

{
  short sVar1;
  short sVar2;
  ushort uVar3;
  bool bVar4;
  T_objs0_struct *poVar5;
  byte bVar6;
  T_object *object;
  uint uVar7;
  uint uVar8;
  int iVar9;
  int iVar10;
  short *psVar11;
  uint uVar12;
  uint uVar13;
  int iVar14;
  short *psVar15;
  T_pnts0_struct *ppVar16;
  T_facs0_struct *pfVar17;
  T_pnts_related_struct *ppVar18;
  bool bVar19;
  byte local_74;
  int local_70;
  int local_50;
  int local_4c;
  int local_48;
  short local_40;
  int local_3c;
  struct __attribute__((packed)) { T_position local_38; char gap_30[2]; int local_30; int local_2c; int local_28; T_matrix3x3 local_24; } frame_38;

  poVar5 = objs0_mem;
  if (((char)param_4 < '\0') || (param_3 == '\0')) {
    bVar4 = true;
  }
  else {
    bVar4 = false;
  }
  if ((*(byte *)(param_1 + 0x35) & 8) == 0) {
    uVar8 = (uint)*(short *)(param_1 + 0x33);
  }
  else {
    uVar8 = (uint)morph0_mem[*(char *)(param_1 + 0x3b) * 4 + 1].obj_index_2;
  }
  sVar1 = *(short *)(param_1 + 0x26);
  uVar7 = objs0_mem[uVar8].scale;
  if (sVar1 != 0) {
    set_identity_matrix(&frame_38.local_24);
    rotate_basis(&frame_38.local_24,-*(short *)(param_1 + 0x26),'\x02');
  }
  local_3c = (int)(short)poVar5[uVar8].pnts_num;
  ppVar18 = temp_pnts_related_array;
  ppVar16 = poVar5[uVar8].pnts0_ptr;
  if (0 < local_3c) {
    do {
      sVar2 = ppVar16->z;
      iVar9 = (int)((int)ppVar16->x * uVar7) >> 8;
      iVar10 = (int)((int)ppVar16->y * uVar7) >> 8;
      ppVar18->x = iVar9;
      iVar14 = (int)((int)sVar2 * uVar7) >> 8;
      ppVar18->y = iVar10;
      ppVar18->z = iVar14;
      if (sVar1 != 0) {
        ppVar18->x = (int)(frame_38.local_24.a2 * iVar14 + frame_38.local_24.a1 * iVar10 + frame_38.local_24.a0 * iVar9) >> 0xe
        ;
        ppVar18->y = (int)(frame_38.local_24.b2 * iVar14 + frame_38.local_24.b0 * iVar9 + frame_38.local_24.b1 * iVar10) >> 0xe
        ;
        ppVar18->z = (int)(frame_38.local_24.c2 * iVar14 + frame_38.local_24.c0 * iVar9 + frame_38.local_24.c1 * iVar10) >> 0xe
        ;
      }
      frame_38.local_38.x = (short)ppVar18->x * 2 + *(short *)(param_1 + 0x3d);
      frame_38.local_38.y = (short)ppVar18->z * 2 + *(short *)(param_1 + 0x3f);
      uVar3 = CONCAT11((char)(frame_38.local_38.y >> 8),(char)(frame_38.local_38.x >> 8));
      if (((*(byte *)((int)&game_state.cells[0].flags +
                     ((uVar3 & 0xfe) * 2 | uVar3 & 0xfe00) * 4 + 2) & 2) != 0) &&
         ((*(byte *)(param_1 + 0x16) & 0x10) == 0)) {
        iVar9 = calc_point_height(frame_38.local_38.x,frame_38.local_38.y);
        ppVar18->y = ppVar18->y + ((int)(short)iVar9 - (int)*(short *)(param_1 + 0x41));
      }
      ppVar18 = ppVar18 + 1;
      ppVar16 = ppVar16 + 1;
      local_3c = local_3c + -1;
    } while (local_3c != 0);
  }
  local_48 = 0;
  local_50 = 0;
  local_70 = 0;
  uVar3 = objs0_mem[*(short *)(param_1 + 0x33)].facs_num;
  pfVar17 = objs0_mem[*(short *)(param_1 + 0x33)].facs0_ptr;
  if (0 < (short)uVar3) {
    do {
      if ((0 < param_7) && (param_7 <= local_70)) {
        return local_70;
      }
      if (bVar4) {
        bVar19 = true;
        local_74 = 0;
        if (((param_3 != '\0') && ((char)*(byte *)(param_1 + 0x78) < '\x04')) &&
           ((1 << (*(byte *)(param_1 + 0x78) & 0x1f) & (uint)pfVar17->stages) == 0)) {
          bVar19 = false;
        }
      }
      else {
        bVar19 = false;
        if (param_2 == '\0') {
          switch(param_4) {
          case 0:
            bVar19 = (pfVar17->stages & 1) != 0;
            local_74 = pfVar17->stages & 0x10;
            break;
          case 1:
            bVar6 = pfVar17->stages;
            if (((bVar6 & 2) == 0) || ((bVar6 & 0x20) == 0)) {
              if (((bVar6 & 1) != 0) && ((bVar6 & 0x10) != 0)) {
                local_74 = 0;
                bVar19 = true;
              }
            }
            else {
              bVar19 = true;
              local_74 = 1;
            }
            break;
          case 2:
            bVar6 = pfVar17->stages;
            if (((bVar6 & 4) == 0) || ((bVar6 & 0x40) == 0)) {
              if (((bVar6 & 2) != 0) && ((bVar6 & 0x20) != 0)) {
                local_74 = 0;
                bVar19 = true;
              }
            }
            else {
              bVar19 = true;
              local_74 = 1;
            }
            break;
          case 3:
            bVar6 = pfVar17->stages;
            if (((bVar6 & 8) == 0) || ((bVar6 & 0x80) == 0)) {
              if (((bVar6 & 4) != 0) && ((bVar6 & 0x40) != 0)) {
                local_74 = 0;
                bVar19 = true;
              }
            }
            else {
              bVar19 = true;
              local_74 = 1;
            }
            break;
          case 4:
            bVar6 = pfVar17->stages;
            if ((bVar6 & 0xf) == 0) {
              local_74 = 0;
              bVar19 = true;
            }
            else if (((bVar6 & 8) != 0) && ((bVar6 & 0x80) != 0)) {
              local_74 = 0;
              bVar19 = true;
            }
          }
        }
        else if (param_2 == '\x01') {
          if ((char)param_4 < '\x03') {
            if ((((uint)pfVar17->stages & 1 << (param_4 + 1 & 0x1f)) != 0) &&
               (((uint)pfVar17->stages & 1 << (param_4 & 0x1f)) == 0)) {
              local_74 = 0;
              bVar19 = true;
            }
          }
          else if ((1 << (param_4 & 0x1f) & (uint)pfVar17->stages) == 0) {
            local_74 = 0;
            bVar19 = true;
          }
        }
      }
      if ((bVar19) && ((local_48 = local_48 + 1, param_8 < 0 || (param_8 < local_48)))) {
        iVar9 = 0;
        local_70 = local_70 + 1;
        frame_38.local_30 = 0;
        frame_38.local_2c = 0;
        frame_38.local_28 = 0;
        if (pfVar17->num_points != 0) {
          psVar11 = &pfVar17->point_1;
          do {
            iVar9 = iVar9 + 1;
            frame_38.local_30 = frame_38.local_30 + temp_pnts_related_array[*psVar11].x;
            frame_38.local_2c = frame_38.local_2c + temp_pnts_related_array[*psVar11].y;
            frame_38.local_28 = frame_38.local_28 + temp_pnts_related_array[*psVar11].z;
            psVar11 = psVar11 + 1;
          } while (iVar9 < (int)(uint)pfVar17->num_points);
        }
        frame_38.local_30 = frame_38.local_30 / (int)(uint)pfVar17->num_points;
        frame_38.local_2c = frame_38.local_2c / (int)(uint)pfVar17->num_points;
        frame_38.local_28 = frame_38.local_28 / (int)(uint)pfVar17->num_points;
        frame_38.local_38.x = (short)frame_38.local_30 * 2 + *(short *)(param_1 + 0x3d);
        frame_38.local_38.height = *(short *)(param_1 + 0x41) + (short)frame_38.local_2c;
        frame_38.local_38.y = (short)frame_38.local_28 * 2 + *(short *)(param_1 + 0x3f);
        object = create_object(10,7,*(byte *)(param_1 + 0x2f),&frame_38.local_38);
        if (object != (T_object *)0x0) {
          if (param_5 != 0) {
            *(undefined2 *)&object->field_0x9f = *(undefined2 *)(param_5 + 0x24);
            object->flags4 = object->flags4 | 0x400;
            object->substate = (byte)object->id & 7;
          }
          if (param_6 != '\0') {
            object->speed = 0x20;
            uVar7 = game_state.random * 0x24a1 + 0x24df;
            uVar8 = uVar7 >> 0xd;
            game_state.random = uVar8 | uVar7 * 0x80000;
            object->push_height = ((ushort)uVar8 & 0x1f) + 0x40;
            *(undefined2 *)&object->field_0x96 = 0x18;
            uVar7 = game_state.random * 0x24a1 + 0x24df;
            uVar8 = uVar7 >> 0xd;
            game_state.random = uVar8 | uVar7 * 0x80000;
            *(ushort *)&object->field_0x98 = (ushort)uVar8 & 0x15;
            uVar7 = game_state.random * 0x24a1 + 0x24df;
            uVar8 = uVar7 >> 0xd;
            game_state.random = uVar8 | uVar7 * 0x80000;
            *(ushort *)&object->field_0x9a = (ushort)uVar8 & 0xa9;
            uVar7 = game_state.random * 0x24a1 + 0x24df;
            uVar8 = uVar7 >> 0xd;
            game_state.random = uVar8 | uVar7 * 0x80000;
            *(ushort *)&object->field_0x9c = (ushort)uVar8 & 0x15;
          }
          *(short *)&object->field_0x94 = (short)(((int)pfVar17 - (int)facs0_mem) / 0x3c);
          bVar6 = local_74;
          if ((bVar4) && (param_3 != '\0')) {
            if ((char)*(byte *)(param_1 + 0x78) < '\x04') {
              bVar6 = 1 - (((uint)pfVar17->stages & 0x10 << (*(byte *)(param_1 + 0x78) & 0x1f)) == 0
                          );
              goto LAB_00407f24;
            }
          }
          else {
LAB_00407f24:
            object->field_0x9e = bVar6;
          }
          uVar7 = (uint)*(ushort *)(param_1 + 0x3d) - (uint)frame_38.local_38.x;
          uVar8 = uVar7;
          if ((int)uVar7 < 0) {
            uVar8 = -uVar7;
          }
          uVar12 = uVar7;
          if (((uVar8 & 0x8000) != 0) && (uVar12 = uVar8 - 0x10000, (int)uVar7 < 1)) {
            uVar12 = 0x10000 - uVar8;
          }
          uVar7 = (uint)*(ushort *)(param_1 + 0x3f) - (uint)frame_38.local_38.y;
          uVar8 = uVar7;
          if ((int)uVar7 < 0) {
            uVar8 = -uVar7;
          }
          uVar13 = uVar7;
          if (((uVar8 & 0x8000) != 0) && (uVar13 = uVar8 - 0x10000, (int)uVar7 < 1)) {
            uVar13 = 0x10000 - uVar8;
          }
          local_4c = 0;
          if (pfVar17->num_points != 0) {
            psVar11 = &pfVar17->point_1;
            psVar15 = (short *)&object->field_0x7a;
            do {
              local_4c = local_4c + 1;
              local_40 = (short)((int)uVar12 >> 1);
              *psVar15 = (short)temp_pnts_related_array[*psVar11].x + local_40;
              psVar15[1] = ((short)temp_pnts_related_array[*psVar11].y - frame_38.local_38.height) +
                           *(short *)(param_1 + 0x41);
              psVar15[2] = (short)temp_pnts_related_array[*psVar11].z + (short)((int)uVar13 >> 1);
              psVar11 = psVar11 + 1;
              psVar15 = psVar15 + 3;
            } while (local_4c < (int)(uint)pfVar17->num_points);
          }
          step_building_debris(object);
          if (param_9 != '\0') {
            create_object(7,3,*(byte *)(param_1 + 0x2f),(T_position *)&object->x);
          }
        }
      }
      pfVar17 = pfVar17 + 1;
      local_50 = local_50 + 1;
    } while (local_50 < (short)uVar3);
  }
  return local_70;
}
