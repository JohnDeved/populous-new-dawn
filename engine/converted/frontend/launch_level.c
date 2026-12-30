#include "star_map.h"

// 0047e500
/* Begin the flight that ends in the level */
void launch_level(void)
{
  if (star_map_flags & CLOSING_IN) return;
  star_map_flags |= CLOSING_IN;
  start_button_pressed = 1;
}
