#include "../original.h"

// 004b9190
/* By mode: 0 show preview, 1 clear preview, 2 place a plan, 3 remove a plan, 4 free the plan cells
    */

void apply_plan_to_ground(uint param_1,uint param_2,byte param_3,undefined4 param_4,char param_5)

{
  ushort *puVar1;
  byte *pbVar2;
  uint *puVar3;
  uint *puVar4;
  byte bVar5;
  byte bVar6;
  ushort uVar7;
  T_object *poVar8;
  bool bVar9;
  bool bVar10;
  bool bVar11;
  char cVar12;
  uint uVar13;
  uint uVar14;
  int iVar15;
  int iVar16;
  int iVar17;
  T_shape_entry *psVar18;
  byte *pbVar19;
  int iVar20;
  byte bStack_38;
  byte bStack_37;
  byte bStack_36;
  byte bStack_35;
  undefined2 uStack_34;
  undefined2 uStack_32;
  int local_30;
  T_object *local_2c;
  int local_24;
  byte bStack_1f;
  T_object *local_1c;
  struct __attribute__((packed)) { undefined4 local_18; char gap_10[4]; int local_10; int local_c; T_position local_8; char tail[2]; } frame_18;

  psVar18 = (T_shape_entry *)CONCAT22(uStack_32,uStack_34);
  bVar10 = true;
  bVar11 = true;
  iVar15 = (int)(char)(byte)param_4;
  bVar9 = false;
  frame_18.local_c = 0;
  local_24 = 0;
  puVar3 = &game_state.tribes[iVar15].flags;
  *puVar3 = *puVar3 & 0x803fffff;
  iVar20 = near_bldg_cells;
  iVar16 = near_bldg_cells + 1;
  bVar5 = game_state.tribes[iVar15].player_type;
  local_1c = (T_object *)(param_2 & 0xff);
  if (local_1c == (T_object *)0x4) {
LAB_004b9211:
    local_24 = 1;
  }
  else {
    if (local_1c == (T_object *)0xa) {
      local_24 = 1;
      frame_18.local_18 = 0;
      bVar10 = false;
      goto LAB_004b922f;
    }
    if (local_1c == (T_object *)0xb) goto LAB_004b9211;
  }
  frame_18.local_18 = (uint)param_3;
LAB_004b922f:
  bStack_38 = (byte)param_1;
  bStack_37 = (byte)(param_1 >> 8);
  iVar17 = (int)objs0_mem[unit_type_array_building[(int)local_1c].first_model].shapes[frame_18.local_18];
  switch(param_5) {
  case '\0':
  case '\x01':
    psVar18 = shapes + iVar17;
    bStack_38 = bStack_38 - psVar18->origin_x;
    bStack_37 = bStack_37 - psVar18->origin_y;
    break;
  case '\x02':
    frame_18.local_8.x = (ushort)bStack_38 << 8;
    frame_18.local_8.y = (ushort)bStack_37 << 8;
    cancel_plans_in_way(param_1,param_2,frame_18.local_18,param_4,1);
    psVar18 = shapes + iVar17;
    bStack_38 = bStack_38 - psVar18->origin_x;
    bStack_37 = bStack_37 - psVar18->origin_y;
    *(int *)creation_args_top = iVar17;
    *(uint *)&creation_args_top->field_0x4 = (uint)CONCAT11(bStack_37,bStack_38);
    creation_args_top->unit_ptr = local_1c;
    *(uint *)&creation_args_top->field_0xc = frame_18.local_18;
    *(undefined4 *)&creation_args_top->field_0x10 = 0;
    creation_args_top = creation_args_top + 1;
    has_creation_args = 1;
    local_2c = create_object(9,1,(byte)param_4,&frame_18.local_8);
    if (local_2c == (T_object *)0x0) {
      bVar9 = true;
    }
    else {
      puVar3 = &game_state.profiles[iVar15].buildings_single_use;
      *puVar3 = *puVar3 & ~(1 << ((byte)param_2 & 0x1f));
      order_selected_to_site(game_state.tribes + iVar15,'\0',local_2c,0);
      make_people_look_up(param_4,&local_2c->x,4);
    }
    break;
  case '\x03':
    local_2c = object_by_id
               [(&game_state.cells[0].building)[((param_1 & 0xfe) * 2 | param_1 & 0xfe00) * 2] &
                0x3ff];
    bStack_38 = (byte)*(undefined2 *)&local_2c->field_0x68;
    bStack_37 = (byte)((ushort)*(undefined2 *)&local_2c->field_0x68 >> 8);
    psVar18 = shapes + (byte)local_2c->field_0x9b;
    delete_object(local_2c);
    break;
  case '\x04':
    local_2c = object_by_id
               [(&game_state.cells[0].building)[((param_1 & 0xfe) * 2 | param_1 & 0xfe00) * 2] &
                0x3ff];
    bStack_38 = (byte)*(undefined2 *)&local_2c->field_0x68;
    bStack_37 = (byte)((ushort)*(undefined2 *)&local_2c->field_0x68 >> 8);
    psVar18 = shapes + (byte)local_2c->field_0x9b;
  }
  uStack_34 = SUB42(psVar18,0);
  if (!bVar9) {
    frame_18.local_10 = 0;
    bStack_35 = bStack_37;
    pbVar19 = psVar18->mask;
    frame_18.local_18 = (uint)psVar18->width;
    bVar6 = psVar18->depth;
    if (bVar6 != 0) {
      do {
        bStack_36 = bStack_38;
        for (local_30 = 0; local_30 < (int)frame_18.local_18; local_30 = local_30 + 1) {
          uVar13 = (CONCAT11(bStack_35,bStack_36) & 0xfe) * 2 |
                   CONCAT11(bStack_35,bStack_36) & 0xfe00;
          iVar17 = uVar13 * 4;
          puVar3 = &game_state.cells[0].flags + uVar13;
          if ((param_5 == '\0') || (param_5 == '\x01')) {
            if ((((int)psVar18->outside_x << 5) >> 8 == local_30) &&
               (((int)psVar18->outside_y << 5) >> 8 == frame_18.local_10)) {
              if (param_5 == '\0') {
                *puVar3 = *puVar3 | 0x800;
              }
              else {
                *puVar3 = *puVar3 & 0xfffff7ff;
              }
            }
            if (((param_5 == '\0') && ((*pbVar19 & 4) != 0)) &&
               (cVar12 = cell_has_blocking_scenery
                                   (CONCAT22(uStack_34,CONCAT11(bStack_35,bStack_36))),
               cVar12 != '\0')) {
              frame_18.local_c = 1;
              puVar4 = &game_state.tribes[iVar15].flags;
              *puVar4 = *puVar4 | 0x20000000;
            }
          }
          if ((*pbVar19 & 1) == 0) goto switchD_004b958d_default;
          switch(param_5) {
          case '\0':
            uVar14 = *puVar3;
            *puVar3 = uVar14 | 0x90;
            *puVar3 = uVar14 & 0xfffffeff | 0x90;
            if (((local_24 == 0) &&
                (local_24 = own_ground_on_ring(CONCAT22(uStack_34,CONCAT11(bStack_35,bStack_36)),
                                               iVar15,iVar16), (byte)param_2 == 0xd)) &&
               (local_24 == 0)) {
              local_24 = own_ground_on_ring(CONCAT22(uStack_34,CONCAT11(bStack_35,bStack_36)),iVar15
                                            ,iVar20 + 3);
            }
            cVar12 = building_cell_valid(game_state.tribes + iVar15,
                                         CONCAT22(uStack_34,CONCAT11(bStack_35,bStack_36)),
                                         *pbVar19 & 0xf8,(byte)param_2,0,bVar5 == 1);
            if ((cVar12 == '\0') || (cVar12 = tribe_can_build_more(param_4), cVar12 == '\0')) {
              session_flags = session_flags | 0x200000;
              *puVar3 = *puVar3 | 0x100;
            }
            if ((*(byte *)((int)&game_state.cells[0].flags + iVar17 + 1) & 1) == 0) {
              for (poVar8 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar13 * 2]];
                  poVar8 != (T_object *)0x0; poVar8 = object_by_id[poVar8->cell_next]) {
                if ((poVar8->class == 10) && (poVar8->model == 0x10)) {
                  session_flags = session_flags | 0x200000;
                  *puVar3 = *puVar3 | 0x100;
                  puVar3 = &game_state.tribes[iVar15].flags;
                  *puVar3 = *puVar3 | 0x20000000;
                  break;
                }
              }
            }
            break;
          case '\x01':
            uVar13 = *puVar3;
            uVar14 = uVar13 & 0xffffff7f;
            *puVar3 = uVar14;
            *puVar3 = uVar14 | 0x10;
            uVar13 = uVar13 & 0xfffffe7f;
            goto LAB_004b96fe;
          case '\x02':
            uVar7 = (&game_state.cells[0].building)[uVar13 * 2];
            (&game_state.cells[0].building)[uVar13 * 2] = (local_2c->id ^ uVar7) & 0x3ff ^ uVar7;
            (&game_state.cells[0].site_and_towers)[iVar17] =
                 (&game_state.cells[0].site_and_towers)[iVar17] & 0xf0 | (byte)param_4 + 1;
            *puVar3 = *puVar3 | 0x410;
            break;
          case '\x03':
            puVar1 = &game_state.cells[0].building + uVar13 * 2;
            *puVar1 = *puVar1 & 0xfc00;
            pbVar2 = &game_state.cells[0].site_and_towers + iVar17;
            *pbVar2 = *pbVar2 & 0xf0;
            goto LAB_004b96eb;
          case '\x04':
            puVar1 = &game_state.cells[0].building + uVar13 * 2;
            *puVar1 = *puVar1 & 0xfc00;
LAB_004b96eb:
            uVar13 = *puVar3;
            uVar14 = uVar13 & 0xfffffbff;
            *puVar3 = uVar14;
            *puVar3 = uVar14 | 0x10;
            uVar13 = uVar13 & 0xffffbbff;
LAB_004b96fe:
            *puVar3 = uVar13 | 0x10;
          }
switchD_004b958d_default:
          pbVar19 = pbVar19 + 1;
          bStack_36 = bStack_36 + 2;
        }
        frame_18.local_10 = frame_18.local_10 + 1;
        bStack_35 = bStack_35 + 2;
      } while (frame_18.local_10 < (int)(uint)bVar6);
    }
    if (param_5 == '\0') {
      if (bVar10) {
        bStack_1f = bStack_37 & 0xfe;
        frame_18.local_18 = CONCAT22((ushort)bStack_1f * 0x100 + psVar18->outside_y * 0x40,
                            (bStack_38 & 0xfe) * 0x100 + psVar18->outside_x * 0x40);
        cVar12 = standing_collision((ushort *)&frame_18.local_18,'\0');
        if (cVar12 != '\0') {
          bVar11 = false;
          switch(cVar12) {
          case '\x01':
            puVar3 = &game_state.tribes[iVar15].flags;
            *puVar3 = *puVar3 | 0x800000;
            break;
          case '\x02':
            puVar3 = &game_state.tribes[iVar15].flags;
            *puVar3 = *puVar3 | 0x20000000;
            break;
          case '\x03':
            puVar3 = &game_state.tribes[iVar15].flags;
            *puVar3 = *puVar3 | 0x10000000;
            break;
          case '\x04':
            puVar3 = &game_state.tribes[iVar15].flags;
            *puVar3 = *puVar3 | 0x1000000;
          }
        }
      }
      if ((((local_24 == 0) || (!bVar11)) && (frame_18.local_c = 1, local_24 == 0)) &&
         (uVar13 = game_state.tribes[iVar15].flags, (uVar13 & 0x800000) == 0)) {
        game_state.tribes[iVar15].flags = uVar13 | 0x400000;
      }
      if (frame_18.local_c != 0) {
        session_flags = session_flags | 0x200000;
        pbVar19 = psVar18->mask;
        bVar5 = psVar18->width;
        for (uVar13 = (uint)psVar18->depth; uVar13 != 0; uVar13 = uVar13 - 1) {
          bStack_36 = bStack_38;
          for (iVar20 = 0; iVar20 < (int)(uint)bVar5; iVar20 = iVar20 + 1) {
            puVar3 = &game_state.cells[0].flags +
                     ((CONCAT11(bStack_37,bStack_36) & 0xfe) * 2 |
                     CONCAT11(bStack_37,bStack_36) & 0xfe00);
            if ((*pbVar19 & 1) != 0) {
              *puVar3 = *puVar3 | 0x100;
            }
            pbVar19 = pbVar19 + 1;
            bStack_36 = bStack_36 + 2;
          }
          bStack_37 = bStack_37 + 2;
        }
      }
    }
  }
  return;
}
