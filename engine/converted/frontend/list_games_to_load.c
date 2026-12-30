#include "saves.h"

// 004c41f0
/* Menu 3 opens. Without a saved game nothing can be chosen */
void list_games_to_load(T_save_list *list)
{
  if (DAT_005d4694) {  // the first time
    list->count = 0;
    list->entries = 0;
    DAT_005d4694 = 0;
  }
  list_saves(list, 1);
  int games = 0;
  for (int i = 0; i < list->count; i++) games += list->entries[i].name[0] != 0;
  if (games) item_of(LOAD_MENU, 2)->flags &= ~(ABSENT | NOT_CHOSEN);
  else item_of(LOAD_MENU, 2)->flags |= ABSENT | NOT_CHOSEN;
}
