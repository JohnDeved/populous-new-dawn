#include "panels.h"

// 004a1170
/* A class without people is shown disabled */
void refresh_follower_button(T_button *button)
{
  const T_tribe *tribe = &game_state.tribes[player_tribe];
  int count = (int16_t)tribe->people_by_model[button->key];
  button->visible = !(button->key == 7 && tribe->flags & 0x80000);
  button->enabled = button->visible && count > 0;
  button->tooltip = count > 0 ? button->tooltip_when_enabled : 0;
}
