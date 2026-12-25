#include "../original.h"

// 00493af0
/* Advance all wood searches */

void step_timber_searches(void)

{
  int *piVar1;
  byte bVar2;
  T_object *poVar3;
  bool bVar4;
  undefined4 uVar5;
  undefined4 uVar6;
  short sVar7;
  int iVar8;
  T_object *poVar9;
  int iVar10;
  int iVar11;
  int local_4;

  uVar5 = PART(game_state,644636,4);
  if (0 < (int)PART(game_state,644600,4)) {
    PART(game_state,644628,4) = PART(game_state,644628,4) + -1;
    uVar6 = PART(game_state,644628,4);
    iVar8 = uVar5;
    if ((int)PART(game_state,644628,4) < 1) {
      iVar8 = 0;
      iVar11 = PART(game_state,644620,4);
      do {
        uVar6 = PART(game_state,644612,4);
        if (((iVar11 == 0) || (uVar6 = PART(game_state,644612,4), (int)PART(game_state,644604,4) < 1)) ||
           (iVar10 = 0, iVar8 = uVar5, uVar6 = PART(game_state,644612,4), iVar11 == 0)) break;
        do {
          if (((int)PART(game_state,644604,4) < 1) || ((int)PART(game_state,644600,4) <= iVar10)) break;
          if (0x77 < iVar8) {
            iVar8 = 0;
          }
          bVar2 = game_state.timber_searches[iVar8].flags;
          if (((bVar2 & 1) != 0) && (iVar10 = iVar10 + 1, (bVar2 & 2) != 0)) {
            iVar11 = iVar11 + -1;
            expand_timber_search(game_state.timber_searches + iVar8);
          }
          iVar8 = iVar8 + 1;
        } while (iVar11 != 0);
      } while( true );
    }
    PART(game_state,644636,4) = iVar8;
    PART(game_state,644628,4) = uVar6;
    PART(game_state,644632,4) = PART(game_state,644632,4) + -1;
    if ((int)PART(game_state,644632,4) < 1) {
      PART(game_state,644640,4) = check_timber_routes(PART(game_state,644640,4),PART(game_state,644624,4));
      PART(game_state,644632,4) = PART(game_state,644616,4);
    }
    iVar11 = 0;
    iVar8 = 0x93a7a0;
    bVar4 = false;
    while (iVar11 < (int)PART(game_state,644600,4)) {
      if ((*(byte *)(iVar8 + 3) & 1) != 0) {
        *(short *)(iVar8 + 0xc) = *(short *)(iVar8 + 0xc) + 1;
        iVar11 = iVar11 + 1;
        if (*(ushort *)(iVar8 + 0x10) != 0) {
          poVar3 = object_by_id[*(ushort *)(iVar8 + 0x10)];
          poVar9 = (T_object *)0x0;
          if (((poVar3->flags2 & 1) == 0) && (poVar3->class != 0)) {
            poVar9 = poVar3;
          }
          if (poVar9 == (T_object *)0x0) {
            *(undefined2 *)(iVar8 + 0x10) = 0;
          }
        }
        sVar7 = *(short *)(iVar8 + 0xe) + 1;
        *(short *)(iVar8 + 0xe) = sVar7;
        if (0x140 < sVar7) {
          *(byte *)(iVar8 + 3) = *(byte *)(iVar8 + 3) | 8;
          bVar4 = true;
        }
      }
      iVar8 = iVar8 + 0x18;
    }
    if (bVar4) {
      iVar8 = 0x93a7a0;
      local_4 = 0x78;
      do {
        bVar2 = *(byte *)(iVar8 + 3);
        if ((bVar2 & 8) != 0) {
          if ((bVar2 & 2) != 0) {
            *(byte *)(iVar8 + 3) = bVar2 & 0xfd;
            if (0 < (int)PART(game_state,644604,4)) {
              PART(game_state,644604,4) = PART(game_state,644604,4) + -1;
            }
            PART(game_state,644612,4) = 1;
            PART(game_state,644620,4) = 2;
            PART(game_state,644616,4) = 3;
            PART(game_state,644624,4) = 1;
            if ((int)PART(game_state,644608,4) < 1000) {
              if ((int)PART(game_state,644608,4) < 500) {
                if (299 < (int)PART(game_state,644608,4)) {
                  PART(game_state,644616,4) = 1;
                  PART(game_state,644624,4) = 1;
                }
              }
              else {
                PART(game_state,644616,4) = 1;
                PART(game_state,644624,4) = 2;
              }
            }
            else {
              PART(game_state,644624,4) = 3;
              PART(game_state,644616,4) = 1;
            }
          }
          iVar11 = *(int *)(iVar8 + 0x14);
          while (iVar11 != 0) {
            if ((*(byte *)(iVar11 + 4) & 2) == 0) {
              *(short *)(iVar8 + 10) = *(short *)(iVar8 + 10) + -1;
              PART(game_state,644608,4) = PART(game_state,644608,4) + -1;
            }
            *(byte *)(iVar11 + 4) = *(byte *)(iVar11 + 4) & 0xfe;
            piVar1 = (int *)(iVar11 + 10);
            if (*(int *)(iVar11 + 6) == 0) {
              *(int *)(iVar8 + 0x14) = *piVar1;
            }
            else {
              *(int *)(*(int *)(iVar11 + 6) + 10) = *piVar1;
            }
            if (*piVar1 != 0) {
              *(undefined4 *)(*piVar1 + 6) = *(undefined4 *)(iVar11 + 6);
            }
            *(short *)(iVar8 + 8) = *(short *)(iVar8 + 8) + -1;
            iVar11 = *piVar1;
          }
          bVar2 = *(byte *)(iVar8 + 3);
          *(byte *)(iVar8 + 3) = bVar2 & 0xfe;
          *(byte *)(iVar8 + 3) = bVar2 & 0xf6;
          PART(game_state,644600,4) = PART(game_state,644600,4) + -1;
        }
        iVar8 = iVar8 + 0x18;
        local_4 = local_4 + -1;
      } while (local_4 != 0);
    }
  }
  return;
}
