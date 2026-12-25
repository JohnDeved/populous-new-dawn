#include "panels.h"

// 0049da40
/* State and tooltip of a building button */
void refresh_building_button(T_button *button)
{
  button->visible = 1;
  button->state = building_button_state(button->key);
  button->enabled = button->state != 0;
  button->tooltip = button->state ? unit_type_array_building[button->key].button_tooltip : 0;
  if (!button->state) button->state = building_reward_state(button->key);
  button->tooltip_when_enabled = button->state != 0;
  if (button->state == 4) button->tooltip = 900;
}
