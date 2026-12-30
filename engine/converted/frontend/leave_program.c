#include "../interface/menus.h"

// 004c3610
/* Yes to: quit? */
void leave_program(void)
{
  if (level_number == -1) level_number = 1;
  close_info_panels();
  exit_requested |= 1;
  stop_all_sounds(1);
  stop_music();
}
