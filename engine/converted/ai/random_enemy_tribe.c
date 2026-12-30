#include "../original.h"

// 004f6040
/* Draw a random enemy tribe; the last tribe is never drawn, none is possible */

T_tribe * random_enemy_tribe(T_tribe *tribe)

{
  byte bVar1;
  uint uVar2;
  byte bVar3;
  int iVar4;
  T_tribe *ptVar5;
  T_tribe *ptVar6;

  ptVar5 = (T_tribe *)0x0;
  uVar2 = game_state.random * 0x24a1 + 0x24df;
  game_state.random = uVar2 >> 0xd | uVar2 * 0x80000;
  iVar4 = 0;
  ptVar6 = game_state.tribes;
  uVar2 = game_state.random % (game_state.tribes_in_level - 1);
  if (game_state.tribes_in_level != 0) {
    do {
      if (uVar2 == 0xffffffff) {
        return ptVar5;
      }
      if (ptVar6 != tribe) {
        bVar1 = tribe->index;
        if (((bVar1 == 0xff) || (bVar3 = (byte)iVar4, bVar3 == 0xff)) || (bVar1 == bVar3)) {
          bVar1 = 1;
        }
        else {
          bVar1 = game_state.alliances[(char)bVar1] & '\x01' << (bVar3 & 0x1f);
        }
        if (bVar1 == 0) {
          ptVar5 = ptVar6;
        }
      }
      iVar4 = iVar4 + 1;
      ptVar6 = ptVar6 + 1;
      uVar2 = uVar2 - 1;
    } while (iVar4 < (int)(uint)game_state.tribes_in_level);
  }
  return ptVar5;
}
