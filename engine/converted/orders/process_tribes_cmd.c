#include "../original.h"

// 0043e890
/* Carry out the pending order packet of each active tribe */

void process_tribes_cmd(void)

{
  int iVar1;
  T_order_packet *poVar2;
  T_tribe *tribe;

  if (((byte)demo_flags & 0x10) == 0) {
    poVar2 = game_state.order_packets;
    tribe = game_state.tribes;
    iVar1 = 4;
    do {
      if ((tribe->active != 0) && (poVar2->command != 0)) {
        process_tribe_cmd(tribe,poVar2);
      }
      poVar2 = poVar2 + 1;
      tribe = tribe + 1;
      iVar1 = iVar1 + -1;
    } while (iVar1 != 0);
  }
  return;
}
