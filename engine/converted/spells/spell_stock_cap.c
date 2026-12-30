#include "../original.h"

// 004c2d50
/* Most shots of a spell a tribe can store, in normal play or land shaping */

uint spell_stock_cap(int param_1)

{
  if (((byte)game_state.game_flags & 0x20) != 0) {
    return spell_table[param_1].shaping_max_stock;
  }
  return spell_table[param_1].max_stock;
}
