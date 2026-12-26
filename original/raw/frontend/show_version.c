#include "../interface/menus.h"

enum { VERSION = 1316 };  // text

// 004c3690
/* Print the version in the corner of the main menu. The original reads its numbers from the registry */
void show_version(T_menu_line *line)
{
  if (!version_to_print) return;
  line->words = malloc_1(0x200);
  line->flags |= 0x10;
  _swprintf(line->words, L"%s %d.%02d @ %s %s", (&texts)[VERSION], 1, 1, L"Nov 25 1998", L"14:19:50");
  version_to_print = 0;
}
