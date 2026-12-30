#include "../interface/menus.h"

// 004c4640
/* Menu 15: name of the chosen level */
void show_level_title(T_menu_line *line)
{
  wchar_t title[256];
  if (level_title_to_make) line->words = 0;
  level_title_to_make = 0;
  if (level_number == level_title_shown) return;
  if (line->words) free_1(line->words);
  level_title(title, level_number, 1);
  int letters = 0;
  while (title[letters]) letters++;
  line->words = malloc_1(2 * letters + 8);
  line->flags |= 0x10;
  _wcscpy(line->words, title);
  level_title_shown = level_number;
}
