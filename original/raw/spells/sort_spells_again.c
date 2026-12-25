#include "../original.h"

// 004c2fb0
/* Ask for the spell order to be rebuilt */

void sort_spells_again(void)

{
  spell_order_dirty = 1;
  return;
}
