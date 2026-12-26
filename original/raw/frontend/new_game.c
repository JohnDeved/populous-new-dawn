#include "../interface/menus.h"

// 004c3520
/* The first time ask for the tutorial, else start the campaign */
void new_game(void)
{
  if (level_flags & 0x400000) start_campaign();
  else open_menu(TUTORIAL_MENU);
}
