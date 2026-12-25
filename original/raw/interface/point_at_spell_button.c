#include "panels.h"

// 0049e7d0
/* Remember the spell whose button is under the pointer */
void point_at_spell_button(T_button *button)
{
  if (button->visible && button->picture && button->state != 4) pointed_spell = spell_order(button->key);
}
