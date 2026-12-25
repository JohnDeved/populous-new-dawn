#include "menus.h"

enum { CONTINUE = 1, LOAD, SAVE, OPTIONS, RESTART, QUIT_LEVEL, QUIT_GAME, BACK };

// 004581f0
/* Rows allowed in this level */
void init_pause_menu(void)
{
  int in_campaign = (level_number >= 1 && level_number <= 25) || (level_number >= 28 && level_number <= 30);
  int rows = 1 | 1 << CONTINUE | 1 << OPTIONS | 1 << QUIT_GAME | 1 << BACK;
  if (in_campaign && !(session_flags & 8)) {
    rows |= 1 << LOAD | 1 << SAVE | 1 << RESTART;
    if (!(game_state.game_flags & 1)) rows |= 1 << QUIT_LEVEL;
  }
  show_rows(PAUSE_MENU, rows);
  int y = 0x5555;
  for (int row = CONTINUE; row <= QUIT_GAME; row++)
    if (rows >> row & 1) {
      item_of(PAUSE_MENU, row)->y = y;
      y += 0x1000;
    }
  DAT_005d5dd8 = 0;
}
