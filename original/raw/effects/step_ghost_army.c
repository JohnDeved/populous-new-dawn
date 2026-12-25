#include "../original.h"

// 0050d1a0
/* Ghost Army: sparkle first; on turn 5 create ghosts, removing the farthest above 60 */

void step_ghost_army(T_object *object)

{
  byte *pbVar1;
  char cVar2;
  char cVar3;
  sbyte sVar4;
  T_person *ppVar5;
  uint uVar6;
  char cVar7;
  ushort uVar8;
  ushort uVar9;
  ushort uVar10;
  ushort uVar11;
  ushort uVar12;
  ushort uVar13;
  ushort uVar14;
  char cVar15;
  short sVar16;
  uint uVar17;
  int iVar18;
  char *pcVar19;
  T_object *poVar20;
  undefined1 uVar21;
  undefined1 uVar22;
  uint uVar23;
  char cVar24;
  int iVar25;
  int iVar26;
  int *piVar27;
  undefined2 local_9c;
  int local_94;
  int local_88;
  int local_74;
  T_position local_70;
  T_position local_68;
  T_object *local_60 [3];
  int local_54 [4];
  ushort local_44;
  int local_40;
  ushort local_3c;
  int local_38;
  ushort local_34;
  int local_30;
  ushort local_2c;
  int local_28;
  ushort local_24;
  int local_20;
  ushort local_1c;
  int local_18;
  ushort local_14;
  int local_10;
  ushort local_c;
  int local_8;
  ushort local_4;

  local_70.x = object->x;
  local_70.y = object->y;
  local_70.height = object->height;
  sVar16 = *(short *)&object->field_0x6c + 1;
  *(short *)&object->field_0x6c = sVar16;
  if (sVar16 == 1) {
    iVar25 = 9;
    PART(uVar6,0,2) = object->x;
    PART(uVar6,2,2) = object->y;
    PART(local_70,0,4) = uVar6 & 0xfe00fe00;
    do {
      iVar26 = 9;
      do {
        uVar17 = game_state.random * 0x24a1 + 0x24df;
        uVar6 = uVar17 >> 0xd;
        local_68.x = ((ushort)uVar6 & 0x1ff) + local_70.x;
        uVar17 = (uVar6 | uVar17 * 0x80000) * 0x24a1 + 0x24df;
        uVar6 = uVar17 >> 0xd;
        game_state.random = uVar6 | uVar17 * 0x80000;
        local_68.y = ((ushort)uVar6 & 0x1ff) + local_70.y;
        iVar18 = calc_point_height(local_68.x,local_68.y);
        local_68.height = (short)iVar18;
        create_object(7,3,object->tribe,&local_68);
        iVar26 = iVar26 + -1;
      } while (iVar26 != 0);
      iVar25 = iVar25 + -1;
    } while (iVar25 != 0);
  }
  if (*(short *)&object->field_0x6c == 5) {
    cVar24 = '\0';
    sVar4 = object->tribe;
    local_88 = 2;
    iVar25 = local_88;
    if (game_state.tribes[sVar4].player_type != 1) {
      local_4 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
      PART(local_9c,0,1) = (char)local_4;
      cVar7 = (char)local_9c;
      PART(local_9c,1,1) = (char)(local_4 >> 8);
      cVar15 = PART(local_9c,1,1);
      PART(local_9c,1,1) = PART(local_9c,1,1) + '\x02';
      local_9c = CONCAT11(PART(local_9c,1,1),(char)local_9c + -2);
      uVar8 = local_9c;
      local_44 = local_9c;
      local_9c = CONCAT11(PART(local_9c,1,1),cVar7);
      uVar9 = local_9c;
      local_3c = local_9c;
      cVar2 = cVar7 + '\x02';
      local_9c = CONCAT11(PART(local_9c,1,1),cVar2);
      uVar10 = local_9c;
      local_34 = local_9c;
      local_9c = CONCAT11(cVar15,cVar2);
      uVar11 = local_9c;
      local_2c = local_9c;
      cVar3 = cVar15 + -2;
      local_9c = CONCAT11(cVar3,cVar2);
      uVar12 = local_9c;
      local_24 = local_9c;
      local_9c = CONCAT11(cVar3,cVar7);
      uVar13 = local_9c;
      local_1c = local_9c;
      local_9c = CONCAT11(cVar3,cVar7 + -2);
      uVar14 = local_9c;
      local_14 = local_9c;
      local_9c = CONCAT11(cVar15,cVar7 + -2);
      local_c = local_9c;
      local_54[3] = ((uVar8 & 0xfe) * 2 | uVar8 & 0xfe00) * 4 + 0x8a03e4;
      local_40 = ((uVar9 & 0xfe) * 2 | uVar9 & 0xfe00) * 4 + 0x8a03e4;
      local_38 = ((uVar10 & 0xfe) * 2 | uVar10 & 0xfe00) * 4 + 0x8a03e4;
      local_30 = ((uVar11 & 0xfe) * 2 | uVar11 & 0xfe00) * 4 + 0x8a03e4;
      local_28 = ((uVar12 & 0xfe) * 2 | uVar12 & 0xfe00) * 4 + 0x8a03e4;
      local_20 = ((uVar13 & 0xfe) * 2 | uVar13 & 0xfe00) * 4 + 0x8a03e4;
      local_18 = ((uVar14 & 0xfe) * 2 | uVar14 & 0xfe00) * 4 + 0x8a03e4;
      local_10 = ((local_9c & 0xfe) * 2 | local_9c & 0xfe00) * 4 + 0x8a03e4;
      piVar27 = local_54 + 3;
      local_8 = ((local_4 & 0xfe) * 2 | local_4 & 0xfe00) * 4 + 0x8a03e4;
      do {
        for (poVar20 = object_by_id[*(short *)(*piVar27 + 6)]; poVar20 != (T_object *)0x0;
            poVar20 = object_by_id[poVar20->cell_next]) {
          if (((poVar20->class == 1) && (poVar20->tribe == sVar4)) &&
             (cVar24 < (char)person_types[poVar20->model].field_0x21)) {
            cVar24 = person_types[poVar20->model].field_0x21;
          }
        }
        piVar27 = piVar27 + 2;
      } while (piVar27 < &stack0x00000000);
      if (cVar24 != '\0') {
        iVar26 = 1;
        pcVar19 = &person_types[1].field_0x21;
        do {
          iVar25 = iVar26;
          if (*pcVar19 == cVar24) break;
          pcVar19 = pcVar19 + 0x32;
          iVar26 = iVar26 + 1;
          iVar25 = local_88;
        } while (pcVar19 < &person_types[8].tower_radius);
      }
    }
    local_88 = iVar25;
    switch(local_88) {
    case 2:
      local_94 = 6;
      break;
    case 3:
    case 4:
    case 5:
    case 6:
      local_94 = 3;
      break;
    case 7:
      local_94 = 1;
    }
    local_74 = local_94 + game_state.tribes[sVar4].ghost_count;
    if (0x3c < local_74) {
      local_74 = local_74 + -0x3c;
      uVar21 = (undefined1)(object->x >> 8);
      uVar22 = (undefined1)(object->y >> 8);
      if (0 < local_74) {
        do {
          local_60[0] = (T_object *)0x0;
          local_60[1] = (T_object *)0x0;
          local_60[2] = (T_object *)0x0;
          local_54[0] = 0;
          local_54[1] = 0;
          local_54[2] = 0;
          for (ppVar5 = game_state.tribes[sVar4].people; ppVar5 != (T_person *)0x0;
              ppVar5 = (T_person *)ppVar5->next_in_list) {
            if (((ppVar5->flags4 & 0x800) != 0) && (ppVar5->state != 3)) {
              if (ppVar5->model == 2) {
                iVar25 = 0;
              }
              else if (ppVar5->model == 7) {
                iVar25 = 1;
              }
              else {
                iVar25 = 2;
              }
              iVar26 = half_cell_distance_squared
                                 (CONCAT11(uVar22,uVar21) & 0xfefe,
                                  CONCAT13(uVar22,CONCAT12(uVar21,CONCAT11((char)(ppVar5->y >> 8),
                                                                           (char)(ppVar5->x >> 8))))
                                  & 0xfefefefe);
              if (local_54[iVar25] < iVar26) {
                local_54[iVar25] = iVar26;
                local_60[iVar25] = (T_object *)ppVar5;
              }
            }
          }
          if (local_60[0] == (T_object *)0x0) {
            if (local_60[1] == (T_object *)0x0) {
              if ((local_60[2] != (T_object *)0x0) && ((local_60[2]->flags2 & 0x100000) == 0)) {
                pbVar1 = &local_60[2]->state;
                local_60[2]->field_0x7d = *pbVar1;
                empty_unit_function(local_60[2]);
                *pbVar1 = 3;
                poVar20 = local_60[2];
LAB_0050d77e:
                init_object_state(poVar20);
              }
            }
            else if ((local_60[1]->flags2 & 0x100000) == 0) {
              pbVar1 = &local_60[1]->state;
              local_60[1]->field_0x7d = *pbVar1;
              empty_unit_function(local_60[1]);
              *pbVar1 = 3;
              poVar20 = local_60[1];
              goto LAB_0050d77e;
            }
          }
          else if ((local_60[0]->flags2 & 0x100000) == 0) {
            pbVar1 = &local_60[0]->state;
            local_60[0]->field_0x7d = *pbVar1;
            empty_unit_function(local_60[0]);
            *pbVar1 = 3;
            poVar20 = local_60[0];
            goto LAB_0050d77e;
          }
          local_74 = local_74 + -1;
        } while (local_74 != 0);
      }
    }
    if (0 < local_94) {
      do {
        uVar17 = game_state.random * 0x24a1 + 0x24df;
        uVar6 = uVar17 >> 0xd;
        uVar23 = (uVar6 | uVar17 * 0x80000) * 0x24a1 + 0x24df;
        uVar17 = uVar23 >> 0xd;
        game_state.random = uVar17 | uVar23 * 0x80000;
        local_70.y = ((ushort)uVar17 & 0x1ff) + object->y + -0x100;
        local_70.x = ((ushort)uVar6 & 0x1ff) + object->x + -0x100;
        poVar20 = create_object(1,(byte)local_88,object->tribe,&local_70);
        if ((poVar20 != (T_object *)0x0) &&
           (poVar20->flags4 = poVar20->flags4 | 0x800, poVar20->tribe == player_tribe)) {
          pbVar1 = (byte *)((int)&poVar20->render_flags + 1);
          *pbVar1 = *pbVar1 | 0x40;
        }
        local_94 = local_94 + -1;
      } while (local_94 != 0);
    }
    remove_object(object);
  }
  return;
}
