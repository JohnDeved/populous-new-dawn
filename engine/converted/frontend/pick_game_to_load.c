#include "saves.h"

// 004c4250
/* Menu 3: a click on a saved game, twice loads it */
void pick_game_to_load(T_save_list *list, int twice)
{
  if (twice) load_picked_game();
}
