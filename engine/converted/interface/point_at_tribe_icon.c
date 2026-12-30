#include "panels.h"

// 0049d5f0
/* Remember the tribe whose icon is under the pointer */
void point_at_tribe_icon(T_button *button)
{
  if (button->visible) pointed_tribe = other_tribe(button->key);
}
