#include "pointed.h"

// 004ff400
/* Condition: no menu over the game */
int no_menu_open(void)
{
  return !(level_flags_1 & 0x80000000);
}
