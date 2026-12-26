#include "saves.h"

// 004c4480
/* Menu 14 opens */
void list_games_to_save(T_save_list *list)
{
  if (DAT_005d4698) {  // the first time
    list->count = 0;
    list->entries = 0;
    DAT_005d4698 = 0;
  }
  list_saves(list, 0);
}
