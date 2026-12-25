#include "../original.h"

// 00435ef0
/* Order 34: spread the selected people over all buildings of a model and its larger forms with
   orders 8 */

char order_people_to_building_kind(T_tribe *tribe,byte param_2)

{
  byte bVar1;
  sbyte sVar2;
  T_person *ppVar3;
  T_building *pbVar4;
  bool bVar5;
  short sVar6;
  uint uVar7;
  T_object *poVar8;
  uint uVar9;
  char slot;
  int iVar10;
  int iVar11;
  int *piVar12;
  T_order *poVar13;
  int iVar14;
  int *piVar15;
  char local_2b9;
  uint local_2b8;
  int local_2b4;
  int local_2b0;
  T_person *local_2ac;
  struct __attribute__((packed)) { undefined2 local_2a8[2]; int local_2a4[9]; int local_280; char gap_27a[2]; short local_27a[317]; } frame_2a8;

  iVar11 = 0;
  local_2ac = (T_person *)0x0;
  local_2b9 = '\0';
  bVar5 = false;
  piVar12 = &frame_2a8.local_280;
  for (iVar10 = 0xa0; iVar10 != 0; iVar10 = iVar10 + -1) {
    *piVar12 = 0;
    piVar12 = piVar12 + 1;
  }
  uVar9 = (uint)param_2;
  iVar10 = frame_2a8.local_280;
  if ((unit_type_array_building[uVar9].flags & 1) != 0) {
    bVar5 = true;
    for (ppVar3 = tribe->people; ppVar3 != (T_person *)0x0; ppVar3 = (T_person *)ppVar3->next_in_list) {
      if ((ppVar3->selection_flags & 0x80) != 0) {
        iVar11 = iVar11 + 1;
      }
    }
    iVar14 = 0;
    for (pbVar4 = tribe->buildings; pbVar4 != (T_building *)0x0;
        pbVar4 = (T_building *)pbVar4->next_in_list) {
      if (pbVar4->model == param_2) {
        iVar14 = iVar14 + 1;
      }
    }
    iVar10 = iVar11;
    if (1 < iVar14) {
      iVar10 = (iVar11 + -1 + iVar14) / iVar14;
    }
  }
  local_2b4 = 0;
  if (bVar5) {
    piVar12 = &frame_2a8.local_280;
    for (pbVar4 = tribe->buildings; pbVar4 != (T_building *)0x0;
        pbVar4 = (T_building *)pbVar4->next_in_list) {
      piVar15 = piVar12;
      if (pbVar4->model == param_2) {
        *piVar12 = (int)pbVar4;
        piVar15 = piVar12 + 2;
        *(short *)((int)piVar12 + 6) = (short)iVar10;
        local_2b4 = local_2b4 + 1;
      }
      piVar12 = piVar15;
    }
  }
  else {
    piVar12 = &frame_2a8.local_280;
    for (pbVar4 = tribe->buildings; pbVar4 != (T_building *)0x0;
        pbVar4 = (T_building *)pbVar4->next_in_list) {
      bVar5 = false;
      if (uVar9 != 0) {
        uVar7 = uVar9;
        do {
          if (uVar7 == pbVar4->model) {
            bVar5 = true;
            break;
          }
          uVar7 = (uint)unit_type_array_building[uVar7].next_hut;
        } while (uVar7 != 0);
      }
      piVar15 = piVar12;
      if (bVar5) {
        bVar1 = pbVar4->model;
        sVar2 = pbVar4->inside;
        local_2b8 = (uint)unit_type_array_building[bVar1].slots;
        if ((int)sVar2 < (int)local_2b8) {
          *piVar12 = (int)pbVar4;
          piVar15 = piVar12 + 2;
          local_2b4 = local_2b4 + 1;
          *(ushort *)((int)piVar12 + 6) =
               (ushort)unit_type_array_building[bVar1].slots - (short)sVar2;
        }
      }
      piVar12 = piVar15;
    }
  }
  iVar11 = (int)player_tribe;
  piVar12 = frame_2a8.local_2a4;
  for (iVar10 = 9; iVar10 != 0; iVar10 = iVar10 + -1) {
    *piVar12 = 0;
    piVar12 = piVar12 + 1;
  }
  local_2b0 = 0;
  do {
    for (ppVar3 = tribe->people; ppVar3 != (T_person *)0x0; ppVar3 = (T_person *)ppVar3->next_in_list) {
      if (((((local_2b0 == 0) && ((ppVar3->flags2 & 0x800000) == 0)) ||
           ((local_2b0 == 1 && ((ppVar3->flags2 & 0x800000) != 0)))) &&
          ((ppVar3->selection_flags & 0x80) != 0)) &&
         ((param_2 != 4 ||
          (poVar8 = building_at_person((T_object *)ppVar3,'\x04'), poVar8 == (T_object *)0x0)))) {
        piVar12 = &frame_2a8.local_280;
        piVar15 = (int *)0x0;
        local_2b8 = 0;
        if (0 < local_2b4) {
          do {
            if (local_2b4 == 0) break;
            if ((*(short *)((int)piVar12 + 6) != 0) &&
               (iVar10 = calc_distance_toroidal((short *)&ppVar3->x,(short *)(*piVar12 + 0x3d)),
               iVar10 < 0xfffffff)) {
              piVar15 = piVar12;
            }
            piVar12 = piVar12 + 2;
            local_2b8 = local_2b8 + 1;
          } while ((int)local_2b8 < local_2b4);
        }
        if (piVar15 != (int *)0x0) {
          if ((short)piVar15[1] == 0) {
            bVar5 = false;
            iVar10 = 0;
            sVar6 = 0;
            poVar13 = game_state.orders + (short)game_state.order_cursor;
            do {
              if ((undefined1 *)((int)&game_state.orders[799].b + 1) < poVar13) {
                poVar13 = game_state.orders + 1;
              }
              if (poVar13->references == 0) {
                bVar5 = true;
                break;
              }
              iVar10 = iVar10 + 1;
              poVar13 = poVar13 + 1;
            } while (iVar10 < 800);
            if (bVar5) {
              poVar13->flags = 0;
              poVar13->command = 0;
              sVar6 = (short)(((int)(poVar13 + -0xec0d2) + 4) / 10);
              game_state.order_cursor = sVar6 + 1;
              poVar13->object = 0;
              if (799 < (short)game_state.order_cursor) {
                game_state.order_cursor = 1;
              }
            }
            *(short *)(piVar15 + 1) = sVar6;
            if (sVar6 != 0) {
              frame_2a8.local_2a8[0] = *(undefined2 *)(*piVar15 + 0x24);
              fill_order((short)piVar15[1],8,(uint *)frame_2a8.local_2a8,0);
            }
            if ((short)piVar15[1] == 0) goto LAB_004362e9;
          }
          *(short *)((int)piVar15 + 6) = *(short *)((int)piVar15 + 6) + -1;
          iVar10 = 0;
          ppVar3->order_cursor = 0;
          do {
            if (ppVar3->orders[iVar10] != 0) {
              remove_person_order(ppVar3,(char)iVar10);
            }
            iVar10 = iVar10 + 1;
          } while (iVar10 < 8);
          if (ppVar3->immediate_order != 0) {
            remove_person_order(ppVar3,-1);
          }
          slot = -1;
          iVar10 = 0;
          ppVar3->flags2 = ppVar3->flags2 & 0xf7ffffff;
          ppVar3->flags4 = ppVar3->flags4 & 0xfffffdff;
          uVar9 = (uint)ppVar3->order_cursor;
          do {
            if (7 < (int)uVar9) {
              uVar9 = 0;
            }
            if (ppVar3->orders[uVar9] == 0) {
              slot = (char)uVar9;
              break;
            }
            iVar10 = iVar10 + 1;
            uVar9 = uVar9 + 1;
          } while (iVar10 < 8);
          attach_person_order(ppVar3,*(ushort *)(piVar15 + 1),slot);
          ppVar3->flags2 = ppVar3->flags2 | 0x10;
          if ((game_state.tribes + iVar11 == tribe) && (game_state.portrait_person != ppVar3->id)) {
            PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
            PART(game_state,838940,1) = 0;
            game_state.portrait_person = ppVar3->id;
          }
          if (local_2ac == (T_person *)0x0) {
            local_2ac = ppVar3;
          }
          frame_2a8.local_2a4[ppVar3->model] = frame_2a8.local_2a4[ppVar3->model] + 1;
          if (local_2b9 == '\0') {
            local_2b9 = '\x01';
          }
        }
      }
LAB_004362e9:
    }
    local_2b0 = local_2b0 + 1;
    if (1 < local_2b0) {
      if (local_2b9 != '\0') {
        play_order_replies((T_object *)local_2ac,(int)frame_2a8.local_2a4);
      }
      return local_2b9;
    }
  } while( true );
}
