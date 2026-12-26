#include "star_map.h"

enum { BEGINS = 1, RUNS = 3, ENDS = 4, LEFT = 5 };  // interface_state_3

// 00410e20
/* A picture of the star map, without drawing it */
void draw_star_map(void)
{
  if (interface_state_3 == LEFT || interface_state_3 == ENDS) {
    set_interface_state_3_1();
    return;
  }
  if (interface_state_3 == BEGINS) {
    session_flags &= ~0x800000;
    open_star_map();
    stop_all_sounds(1);
    set_interface_state_3(RUNS);
  }
  step_star_map();
}
