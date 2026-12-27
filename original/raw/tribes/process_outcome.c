#include "../original.h"

// 00418e30
/* Win and defeat check, every 16 turns from turn 32 */

void process_outcome(void)

{
  int *piVar1;
  uint *puVar2;
  T_person *ppVar3;
  uint uVar4;
  bool bVar5;
  bool bVar6;
  byte bVar7;
  byte bVar8;
  int iVar9;
  int iVar10;
  int iVar11;
  byte bVar12;
  int iVar13;
  uint *puVar14;
  int iVar15;
  int local_8;
  int local_4;

  iVar13 = 0;
  if (((game_state.turn & 0xf) != 0) || (game_state.turn < 0x11)) {
    return;
  }
  iVar9 = (int)player_tribe;
  bVar6 = false;
  iVar10 = 4;
  iVar11 = 0x89d1c8;
  do {
    iVar15 = *(int *)(iVar11 + 0x949);
    if (((iVar15 != 0) && (*(char *)(iVar11 + 0xc20) != '\0')) && (iVar15 < 0x60)) {
      *(int *)(iVar11 + 0x949) = iVar15 + 0x10;
    }
    iVar11 = iVar11 + 0xc65;
    iVar10 = iVar10 + -1;
  } while (iVar10 != 0);
  if ((session_flags & 8) != 0) {
    iVar9 = 0;
    iVar10 = 0x89d1c8;
    puVar14 = &game_state.tribes[0].people_count;
    local_4 = 0;
    local_8 = -1;
    do {
      if ((*(int *)(iVar10 + 0x949) == 0) && (*(char *)(iVar10 + 0xc20) != '\0')) {
        if (*puVar14 == 0) {
          *(undefined4 *)(iVar10 + 0x949) = 1;
          if (player_tribe == iVar9) {
            begin_result_camera(iVar9);
            uVar4 = session_flags;
            session_flags = session_flags & 0xf9ffffff;
            session_flags = session_flags | 0x4000000;
            if ((uVar4 & 8) != 0) {
              reveal_cells(1,0);
            }
            unlock_input(1);
          }
          defeat_tribe(iVar9);
        }
        else {
          local_4 = local_4 + 1;
          local_8 = iVar9;
        }
      }
      puVar14 = (uint *)((int)puVar14 + 0xc65);
      iVar9 = iVar9 + 1;
      iVar10 = iVar10 + 0xc65;
    } while (puVar14 < (int *)((int)&game_state.cells[0x89].height + 1));
    if (local_4 < 2) {
      if (local_8 != -1) {
        uVar4 = game_state.tribes[local_8].flags2;
        if ((uVar4 & 1) == 0) {
          game_state.tribes[local_8].flags2 = uVar4 | 1;
          for (ppVar3 = game_state.tribes[(char)local_8].people; ppVar3 != (T_person *)0x0;
              ppVar3 = (T_person *)ppVar3->next_in_list) {
            if ((ppVar3->model != 8) && ((ppVar3->flags2 & 0x100000) == 0)) {
              ppVar3->previous_state = ppVar3->state;
              empty_unit_function(ppVar3);
              ppVar3->state = 0x29;
              init_object_state((T_object *)ppVar3);
            }
          }
        }
        if ((player_tribe == local_8) && ((session_flags & 0x6000000) == 0)) {
          session_flags = session_flags & 0xf9ffffff;
          session_flags = session_flags | 0x2000000;
          unlock_input(1);
        }
      }
    }
    else {
      iVar13 = 1;
      iVar9 = 0;
      iVar10 = 0x89d1c8;
      do {
        if (iVar13 == 0) goto LAB_0041945d;
        if ((*(int *)(iVar10 + 0x949) == 0) && (*(char *)(iVar10 + 0xc20) != '\0')) {
          iVar11 = iVar9 + 1;
          iVar15 = iVar9 + 0x89d1c9 + iVar11 * 0xc64;
          while ((iVar11 < 4 && (iVar13 != 0))) {
            if ((*(int *)(iVar15 + 0x949) == 0) && (*(char *)(iVar15 + 0xc20) != '\0')) {
              bVar12 = (byte)iVar9;
              bVar8 = (byte)iVar11;
              if (((bVar12 == 0xff) || (bVar8 == 0xff)) || (bVar12 == bVar8)) {
                bVar7 = 1;
              }
              else {
                bVar7 = game_state.alliances[(char)bVar12] & '\x01' << (bVar8 & 0x1f);
              }
              if (bVar7 != 0) {
                if (((bVar8 == 0xff) || (bVar12 == 0xff)) || (bVar12 == bVar8)) {
                  bVar8 = 1;
                }
                else {
                  bVar8 = game_state.alliances[(char)bVar8] & '\x01' << (bVar12 & 0x1f);
                }
                if (bVar8 != 0) goto LAB_00419294;
              }
              iVar13 = 0;
            }
LAB_00419294:
            iVar11 = iVar11 + 1;
            iVar15 = iVar15 + 0xc65;
          }
        }
        iVar9 = iVar9 + 1;
        iVar10 = iVar10 + 0xc65;
      } while (iVar9 < 4);
      if (iVar13 != 0) {
        iVar9 = 0;
        iVar10 = 0x89d1c8;
        do {
          if (iVar13 == 0) break;
          if ((*(int *)(iVar10 + 0x949) == 0) && (*(char *)(iVar10 + 0xc20) != '\0')) {
            if ((*(uint *)(iVar10 + 0x941) & 1) == 0) {
              *(uint *)(iVar10 + 0x941) = *(uint *)(iVar10 + 0x941) | 1;
              for (ppVar3 = game_state.tribes[(char)iVar9].people; ppVar3 != (T_person *)0x0;
                  ppVar3 = (T_person *)ppVar3->next_in_list) {
                if ((ppVar3->model != 8) && ((ppVar3->flags2 & 0x100000) == 0)) {
                  ppVar3->previous_state = ppVar3->state;
                  empty_unit_function(ppVar3);
                  ppVar3->state = 0x29;
                  init_object_state((T_object *)ppVar3);
                }
              }
            }
            if ((player_tribe == iVar9) && ((session_flags & 0x6000000) == 0)) {
              session_flags = session_flags & 0xf9ffffff;
              session_flags = session_flags | 0x2000000;
              unlock_input(1);
            }
          }
          iVar9 = iVar9 + 1;
          iVar10 = iVar10 + 0xc65;
        } while (iVar9 < 4);
      }
    }
LAB_0041945d:
    send_network_result(iVar13,local_4);
    return;
  }
  if (game_state.tribes[iVar9].defeat_timer != 0) {
    return;
  }
  iVar13 = (int)player_tribe;
  if (game_state.tribes[iVar13].people_count == 0) {
    if ((game_state.tribes[iVar13].flags & 0x20000) == 0) goto LAB_0041909d;
  }
  else if ((game_state.tribes[iVar13].flags & 0x20000) == 0) {
    iVar13 = 1;
    iVar9 = 0x89de2d;
    bVar5 = true;
    if (1 < game_state.tribe_count) {
      puVar14 = &game_state.tribes[1].people_count;
      do {
        if (*(int *)(iVar9 + 0x949) == 0) {
          if (*puVar14 == 0) {
            bVar6 = true;
            *(undefined4 *)(iVar9 + 0x949) = 1;
            defeat_tribe(iVar13);
            if (player_tribe != -1) {
              puVar2 = game_state.statistics[player_tribe] + 2;
              *puVar2 = *puVar2 + 1;
            }
          }
          else {
            bVar5 = false;
          }
        }
        puVar14 = (uint *)((int)puVar14 + 0xc65);
        iVar13 = iVar13 + 1;
        iVar9 = iVar9 + 0xc65;
      } while (iVar13 < (int)(uint)game_state.tribe_count);
    }
    if ((!bVar5) && ((game_state.tribes[player_tribe].flags & 0x40000) == 0)) {
      return;
    }
    if ((session_flags & 0x2000000) == 0) {
      for (ppVar3 = game_state.tribes[player_tribe].people; ppVar3 != (T_person *)0x0;
          ppVar3 = (T_person *)ppVar3->next_in_list) {
        if ((ppVar3->model != 8) && ((ppVar3->flags2 & 0x100000) == 0)) {
          ppVar3->previous_state = ppVar3->state;
          empty_unit_function(ppVar3);
          ppVar3->state = 0x29;
          init_object_state((T_object *)ppVar3);
        }
      }
    }
    session_flags = session_flags & 0xf9ffffff;
    session_flags = session_flags | 0x2000000;
    unlock_input(1);
    if (bVar6) {
      begin_result_camera(last_defeated_tribe);
    }
    PART(game_state.level_result,0,1) = (byte)game_state.level_result | 1;
    store_level_in_campaign(level_number + -1);
    return;
  }
  for (ppVar3 = game_state.tribes[iVar13].people; ppVar3 != (T_person *)0x0;
      ppVar3 = (T_person *)ppVar3->next_in_list) {
    uVar4 = ppVar3->flags3;
    ppVar3->flags3 = uVar4 & 0xffff7fff;
    ppVar3->flags3 = uVar4 & 0xfff77fff;
    damage_person(ppVar3,-1,(int)ppVar3->life,'\x01');
  }
LAB_0041909d:
  piVar1 = &game_state.tribes[iVar9].defeat_timer;
  *piVar1 = *piVar1 + 1;
  uVar4 = session_flags;
  session_flags = session_flags & 0xf9ffffff;
  session_flags = session_flags | 0x4000000;
  if ((uVar4 & 8) != 0) {
    reveal_cells(1,0);
  }
  unlock_input(1);
  begin_result_camera(player_tribe);
  defeat_tribe(player_tribe);
  return;
}
