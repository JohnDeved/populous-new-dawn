#include "panels.h"

// 0049d540
/* Network games: Shift or Alt and a click on the icon of a tribe */
void click_tribe_icon(T_button *button)
{
  if (!(session_flags & NETWORK_GAME) || game_state.tribes[player_tribe].selected_count) return;
  int tribe = other_tribe(button->key);
  if ((shift_is_down() || alt_is_down()) && tribe != player_tribe) set_tribe_command(player_tribe, 0x49, tribe, 0);
}
