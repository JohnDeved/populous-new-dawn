#include "star_map.h"

// 0042cea0
/* The menu over the star map has the input */
void step_star_map_menu(void)
{
  handle_menu_input();
  step_pause_menu();
  star_map_pointer[0] = menu_pointer_x;
  star_map_pointer[1] = menu_pointer_y;
}
