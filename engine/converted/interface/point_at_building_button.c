#include "panels.h"

// 0049da20
/* Remember the building whose button is under the pointer */
void point_at_building_button(T_button *button)
{
  if (button->visible) pointed_building = button->key;
}
