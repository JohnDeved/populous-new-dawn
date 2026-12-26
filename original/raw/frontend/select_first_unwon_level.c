#include "../original.h"

// 00412e50
/* The star map opens with the first level that is not won, and it is open */

void select_first_unwon_level(void)

{
  int level;

  level = 1;
  while (level < 0x19 && is_level_won(level) != 0) {
    level = level + 1;
  }
  set_next_star_map_body(star_map_body_of(level));
  campaign_record[level * 0xa4 - 0x44] = campaign_record[level * 0xa4 - 0x44] | 4;
}
