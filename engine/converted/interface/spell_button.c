#include "panels.h"

// 0044bd80
/* Button record of a spell, or 0 */
T_button *spell_button(ushort spell)
{
  int slot = 0;
  while (slot < 22 && (uint8_t)spell_order(slot) != spell) slot++;
  if (slot < 22)
    EACH_BUTTON (button, &panels[2])
      if (button->key == slot) return button;
  return 0;
}
