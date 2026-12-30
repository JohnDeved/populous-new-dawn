#include "saves.h"

// 004c43a0
/* Yes to: delete the saved game */
void delete_picked_game(void)
{
  char path[272];
  T_save_list *list = list_of(LOAD_MENU);
  int slot = chosen_slot(LOAD_MENU);
  path_of_record(path, slot);
  if (!get_file_attrs(path)) return;
  delete_file(path);
  delete_save_levels(slot);
  list_games_to_load(list);
}
