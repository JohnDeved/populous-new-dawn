#include "star_map.h"

// 0042cf00
/* Close the menu over the star map, or end the typing of a name */
void close_star_map_menu(void)
{
  if (typed_text) drop_typed_text();
  else star_map_flags &= ~MENU_OPEN;
}
