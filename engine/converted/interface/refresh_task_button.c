#include "panels.h"

// 004a11e0
/* A class without people is shown disabled */
void refresh_task_button(T_button *button)
{
  button->visible = 1;
  button->enabled = (int16_t)game_state.tribes[player_tribe].people_by_model[button->key / 5] > 0;
  button->tooltip = button->enabled ? button->tooltip_when_enabled : 0;
}
