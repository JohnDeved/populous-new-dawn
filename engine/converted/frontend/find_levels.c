#include "../interface/menus.h"

// 004c3990
/* Look which levels have files */
void find_levels(void)
{
  uint32_t tribes, unused;
  undefined4 single;
  levels_found = 0;
  for (int level = 1; level < 254; level++) {
    if (!read_level_info(level, level_names[levels_found], &tribes, &single, &unused)) continue;
    levels_numbers[levels_found] = level;
    levels_tribes[levels_found] = tribes;
    levels_single[levels_found] = single;
    levels_found++;
  }
}
