#include "../original.h"

// 004c3200
/* Spells marked network-only (Ghost Army) can charge in a network game and nowhere else */

void set_network_spells(void)

{
  short *psVar1;

  spell_order_dirty = 1;
  psVar1 = &spell_table[0].network_only;
  do {
    if (*psVar1 != 0) {
      ((T_spell_type *)(psVar1 + -1))->kind = (short)((session_flags & 8) >> 3);
    }
    psVar1 = psVar1 + 0x1f;
  } while (psVar1 < &spell_table[0x15].network_only);
  return;
}
