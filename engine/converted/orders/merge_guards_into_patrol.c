#include "../original.h"

// 0043b010
/* Turn the first run of two or more orders 11 in a queue into patrol points (order 25); nothing
   while an immediate order is set */

void merge_guards_into_patrol(int param_1)

{
  byte bVar1;
  ushort uVar2;
  bool bVar3;
  short sVar4;
  int iVar5;
  ushort *puVar6;
  int iVar7;
  int iVar8;
  undefined4 local_4;

  bVar3 = false;
  if (*(short *)(param_1 + 0x9b) == 0) {
    iVar5 = 0;
    puVar6 = (ushort *)(param_1 + 0x8b);
    do {
      if ((*puVar6 != 0) &&
         ((bVar1 = game_state.orders[*puVar6].command, bVar1 == 0xb || (bVar1 == 0x19)))) {
        bVar3 = true;
        iVar8 = iVar5;
        break;
      }
      puVar6 = puVar6 + 1;
      iVar5 = iVar5 + 1;
      iVar8 = local_4;
    } while (iVar5 < 8);
    if (bVar3) {
      while ((iVar5 < 8 &&
             (((uVar2 = *(ushort *)(param_1 + 0x8b + iVar5 * 2), iVar7 = local_4, uVar2 == 0 ||
               (bVar1 = game_state.orders[uVar2].command, iVar7 = iVar5, bVar1 == 0xb)) ||
              (bVar1 == 0x19))))) {
        iVar5 = iVar5 + 1;
        local_4 = iVar7;
      }
      if (local_4 != iVar8) {
        if (iVar8 <= (int)local_4) {
          puVar6 = (ushort *)(param_1 + 0x8b + iVar8 * 2);
          iVar5 = (local_4 - iVar8) + 1;
          do {
            uVar2 = *puVar6;
            if (uVar2 != 0) {
              if (game_state.orders[uVar2].command == 0xb) {
                game_state.orders[uVar2].command = 0x19;
                local_4 = game_state.orders[uVar2].a & 0xfffffffe;
                sVar4 = (short)local_4;
                PART(local_4,1,1) = (byte)(local_4 >> 8) & 0xfe;
                game_state.orders[uVar2].a = sVar4 << 8;
                game_state.orders[uVar2].b = (ushort)PART(local_4,1,1) << 8;
              }
            }
            puVar6 = puVar6 + 1;
            iVar5 = iVar5 + -1;
          } while (iVar5 != 0);
        }
        *(uint *)(param_1 + 0xc) = *(uint *)(param_1 + 0xc) | 0x10;
      }
    }
  }
  return;
}
