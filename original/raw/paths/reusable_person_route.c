#include "../original.h"

// 004ea550
/* Find an existing route to share */

undefined4 reusable_person_route(int param_1,byte *param_2,byte *param_3)

{
  short sVar1;
  short sVar2;
  undefined4 in_EAX;
  undefined2 uVar4;
  int iVar3;
  T_route *prVar5;
  int iVar6;
  int iVar7;
  short local_2;

  sVar1 = *(short *)(param_1 + 99);
  uVar4 = (undefined2)((uint)in_EAX >> 0x10);
  local_2 = 0;
  if ((sVar1 != 0) &&
     (uVar4 = (undefined2)((uint)(sVar1 * 0x1b) >> 0x10), (game_state.routes[sVar1].flags & 4) != 0)
     ) {
    local_2 = sVar1;
  }
  sVar2 = local_2;
  if (local_2 == 0) {
    iVar7 = (int)(short)PART(game_state,755256,2);
    iVar3 = (short)PART(game_state,755254,2) * 0x1b;
    uVar4 = (undefined2)((uint)iVar3 >> 0x10);
    prVar5 = game_state.routes + (short)PART(game_state,755254,2);
    while (sVar2 = local_2, iVar7 != 0) {
      if (prVar5 < game_state.routes + 1) {
        prVar5 = game_state.routes + 400;
      }
      iVar7 = iVar7 + -1;
      if ((prVar5->references != 0) && ((prVar5->flags & 4) == 0)) {
        iVar3 = ((int)(prVar5 + -0x15ecc) + 0x46) / 0x6d;
        uVar4 = (undefined2)((uint)iVar3 >> 0x10);
        sVar2 = (short)iVar3 + 1;
        iVar3 = CONCAT22(uVar4,sVar2);
        if (sVar1 != sVar2) {
          if ((((prVar5->from_x == *param_2) && (param_2[1] == prVar5->from_y)) &&
              (prVar5->to_x == *param_3)) && (prVar5->to_y == param_3[1])) break;
          if (((prVar5->to_x == *param_3) && (prVar5->to_y == param_3[1])) &&
             (((prVar5->flags & 3) == 0 && (*(short *)(param_1 + 0x9f) == 0)))) {
            iVar6 = (uint)prVar5->from_x - (uint)*param_2;
            if (iVar6 < 0) {
              iVar6 = -iVar6;
            }
            if (0x80 < iVar6) {
              iVar6 = 0x100 - iVar6;
            }
            if (iVar6 < 3) {
              iVar6 = (uint)prVar5->from_y - (uint)param_2[1];
              if (iVar6 < 0) {
                iVar6 = -iVar6;
              }
              if (0x80 < iVar6) {
                iVar6 = 0x100 - iVar6;
              }
              if (iVar6 < 3) break;
            }
          }
        }
      }
      uVar4 = (undefined2)((uint)iVar3 >> 0x10);
      prVar5 = prVar5 + -1;
    }
  }
  local_2 = sVar2;
  return CONCAT22(uVar4,local_2);
}
