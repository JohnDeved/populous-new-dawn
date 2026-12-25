#include "../original.h"

// 0042c1a0
/* Empty the order pool */

void clear_orders(void)

{
  game_state.order_cursor = 1;
  game_state.order_count = 0;
  DAT_00895ebb = 0;
  DAT_00895ebc = 0;
  return;
}
