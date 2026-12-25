#include "panels.h"

// 0049eb50
/* Network games: choose who reads the next line, 1 to 3 a tribe, 4 all. All three together
   are the same as all */
void click_chat_target(T_button *button)
{
  uint8_t *chosen = &PART(game_state, 842045, 1);
  if (!button->visible) return;
  chosen[button->key] = !chosen[button->key];
  if (button->key == 4) {
    if (chosen[4]) chosen[1] = chosen[2] = chosen[3] = 1;
    return;
  }
  int count = !!chosen[1] + !!chosen[2] + !!chosen[3];
  if (count == 0) chosen[button->key] = 1;
  else chosen[4] = count == 3;
}
