#include "panels.h"

// 0044be00
/* Screen rectangle of the button of a spell */
int32_t *spell_button_place(int32_t *place, ushort spell)
{
  T_button *button = spell_button(spell);
  if (button) button_place(place, button);
  else place[0] = place[1] = place[2] = place[3] = 0;
  return place;
}
