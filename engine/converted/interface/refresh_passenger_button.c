#include "panels.h"

// 004a14e0
/* Show a passenger button if the tribe has such vehicles, enabled if it has that class */
void refresh_passenger_button(T_button *button)
{
  const T_tribe *tribe = &game_state.tribes[player_tribe];
  int model = button->key % 8, count = (int16_t)tribe->people_by_model[model];
  button->visible = (tribe->flags2 & (button->key < 8 ? 0x100 : 0x200)) != 0;
  button->enabled = model == 0 || count != 0;
  button->tooltip = count > 0 || model == 0 ? button->tooltip_when_enabled : 0;
}
