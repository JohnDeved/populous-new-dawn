#include "panels.h"

// 0049d150
/* Ask for help with the next click, or stop asking */
void click_help_button(void)
{
  if (pointer_tool != 0x11) {
    DAT_0089c6ea = pointer_tool;
    set_pointer_tool(0x11, game_state.tribes + player_tribe);
    return;
  }
  toggle_encyclopaedia(-1);
  set_pointer_tool((int8_t)DAT_0089c6ea, game_state.tribes + player_tribe);
}
