#include "../interface/menus.h"

// 004c46f0
/* Menu 15: Start */
void start_picked_level(void)
{
  if (level_number < 0) return;
  level_flags &= ~0x10;
  load_level_flags &= ~0x4080000;
  start_single_level();
}
