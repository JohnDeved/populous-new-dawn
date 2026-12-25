#include "../original.h"

// 004f6800
/* Same tribe, wild, or allied */

byte is_ally(T_tribe *tribe,byte param_2)

{
  byte bVar1;

  bVar1 = tribe->index;
  if ((bVar1 != 0xff) && (param_2 != 0xff)) {
    if (bVar1 != param_2) {
      return game_state.alliances[(char)bVar1] & '\x01' << (param_2 & 0x1f);
    }
    return 1;
  }
  return 1;
}
