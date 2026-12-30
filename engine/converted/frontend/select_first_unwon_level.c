#include "star_map.h"

// 00412e50
/* The star map opens with the first level that is not won, and it is open */
void select_first_unwon_level(void)
{
  int level = 1;
  while (level < SUN_LEVEL && is_level_won(level)) level++;
  star_map_next = star_map_body_of(level);
  open_level(level);
}
