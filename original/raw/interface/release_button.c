#include "panels.h"

// 0044c4a0
/* Release of a button: ends the held state; a repeating one acts once if the press was short */
void release_button(T_button *button, int32_t *held, code *click)
{
  if (button->kind == BUTTON_TAB && held == &button->right_held) return;
  switch (button->kind) {
  case BUTTON_REPEAT:
    if (*held < 6 && click) click(button);
    break;
  case BUTTON_TOGGLE:
    button->toggled = (button->toggled ^ 1) & 1;
    if (button->toggled && click) click(button);
    break;
  case BUTTON_CLICK:
  case BUTTON_TAB:
  case BUTTON_HOLD:
    break;
  default:
    return;
  }
  *held = 0;
}
