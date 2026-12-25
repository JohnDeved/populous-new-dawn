#include "../original.h"

// 00419510
/* Work out won and lost again after loading a network game */

void refresh_result_flags(void)

{
  bool bVar1;
  uint uVar2;
  byte bVar3;
  byte bVar4;
  byte bVar5;
  uint *puVar6;
  int iVar7;
  int iVar8;
  int iVar9;
  int iVar10;
  int local_4;

  session_flags = session_flags & 0xf9ffffff;
  local_4 = -1;
  iVar8 = 0x89d1c8;
  iVar9 = 0;
  iVar7 = 0;
  puVar6 = &game_state.tribes[0].people_count;
  do {
    if (((*(int *)(iVar8 + 0x949) == 0) && (*(char *)(iVar8 + 0xc20) != '\0')) && (*puVar6 != 0)) {
      iVar7 = iVar7 + 1;
      local_4 = iVar9;
    }
    else if (player_tribe == iVar9) {
      uVar2 = session_flags & 8;
      session_flags = session_flags & 0xf9ffffff | 0x4000000;
      if (uVar2 != 0) {
        reveal_cells(1,0);
      }
      unlock_input(1);
    }
    puVar6 = (uint *)((int)puVar6 + 0xc65);
    iVar9 = iVar9 + 1;
    iVar8 = iVar8 + 0xc65;
  } while (puVar6 < (int *)((int)&game_state.cells[0x89].height + 1));
  if (iVar7 < 2) {
    if ((local_4 != -1) && (player_tribe == local_4)) {
      session_flags = session_flags & 0xf9ffffff;
      session_flags = session_flags | 0x2000000;
      unlock_input(1);
    }
  }
  else {
    bVar1 = true;
    iVar7 = 0;
    iVar8 = 0x89d1c8;
    do {
      if (!bVar1) break;
      if ((*(int *)(iVar8 + 0x949) == 0) && (*(char *)(iVar8 + 0xc20) != '\0')) {
        iVar9 = iVar7 + 1;
        iVar10 = iVar7 + 0x89d1c9 + iVar9 * 0xc64;
        while ((iVar9 < 4 && (bVar1))) {
          if ((*(int *)(iVar10 + 0x949) == 0) && (*(char *)(iVar10 + 0xc20) != '\0')) {
            bVar5 = (byte)iVar7;
            bVar3 = (byte)iVar9;
            if (((bVar5 == 0xff) || (bVar3 == 0xff)) || (bVar3 == bVar5)) {
              bVar4 = 1;
            }
            else {
              bVar4 = game_state.alliances[(char)bVar5] & '\x01' << (bVar3 & 0x1f);
            }
            if (bVar4 != 0) {
              if (((bVar3 == 0xff) || (bVar5 == 0xff)) || (bVar3 == bVar5)) {
                bVar5 = 1;
              }
              else {
                bVar5 = game_state.alliances[(char)bVar3] & '\x01' << (bVar5 & 0x1f);
              }
              if (bVar5 != 0) goto LAB_004196c0;
            }
            bVar1 = false;
          }
LAB_004196c0:
          iVar9 = iVar9 + 1;
          iVar10 = iVar10 + 0xc65;
        }
      }
      iVar7 = iVar7 + 1;
      iVar8 = iVar8 + 0xc65;
    } while (iVar7 < 4);
    if (bVar1) {
      iVar7 = 0;
      iVar8 = 0x89d1c8;
      do {
        if (((*(int *)(iVar8 + 0x949) == 0) && (*(char *)(iVar8 + 0xc20) != '\0')) &&
           (player_tribe == iVar7)) {
          session_flags = session_flags & 0xf9ffffff;
          session_flags = session_flags | 0x2000000;
          unlock_input(1);
        }
        iVar7 = iVar7 + 1;
        iVar8 = iVar8 + 0xc65;
      } while (iVar7 < 4);
      return;
    }
  }
  return;
}
