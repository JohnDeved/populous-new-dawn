#include "../original.h"

// 0041cb40
/* Order the attack again when the Shaman appears or dies (every 16 turns) or on request (every 32)
    */

void step_forced_attacks(void)

{
  uint uVar1;
  bool bVar2;
  T_tribe *tribe;
  int iVar3;

  tribe = game_state.tribes;
  iVar3 = 4;
  do {
    if (((tribe->defeat_timer == 0) && (tribe->active != 0)) &&
       (uVar1 = tribe->flags2, (uVar1 & 0x40) != 0)) {
      bVar2 = false;
      if ((((byte)game_state.turn & 0xf) == 0) &&
         ((((uVar1 & 0x80) != 0 && (game_state.tribes[player_tribe].shaman == (T_person *)0x0)) ||
          (((uVar1 & 0x80) == 0 && (game_state.tribes[player_tribe].shaman != (T_person *)0x0)))))) {
        bVar2 = true;
      }
      if ((((byte)game_state.turn & 0x1f) == 0) && ((uVar1 & 0x400) != 0)) {
        bVar2 = true;
        tribe->flags2 = uVar1 & 0xfffffbff;
      }
      if (bVar2) {
        order_forced_attack(tribe);
      }
    }
    tribe = tribe + 1;
    iVar3 = iVar3 + -1;
  } while (iVar3 != 0);
  return;
}
