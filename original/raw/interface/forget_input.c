#include "../original.h"

// 004a9c50
/* Drop all keys and buttons, those that wait too, and the pointer tool */
void forget_input(void)
{
  uint8_t event[12];
  while (next_input_event(event)) {}
  for (int key = 0; key < 256; key++) {
    keys_held[key] = 0;
    keys_down[key] = 0;
    keys_up[key] = 1;
  }
  modifier_keys = 0;
  key_pressed = 0;
  left_click = middle_click = right_click = 0;
  left_let_go = middle_let_go = right_let_go = 0;
  set_pointer_tool(0, &game_state.tribes[player_tribe]);
  DAT_0098e910 = 0;
  held_input_flags &= 0xf3ff;
}
