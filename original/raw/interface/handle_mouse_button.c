#include "keys.h"

SMALL void remember_click(int button, int down, int x, int y)
{
  if (button == LEFT_BUTTON) *(down ? &left_click : &left_let_go) = 1;
  else if (button == RIGHT_BUTTON) *(down ? &right_click : &right_let_go) = 1;
  else if (button == MIDDLE_BUTTON) *(down ? &middle_click : &middle_let_go) = 1;
  else return;
  *(down ? &click_x : &let_go_x) = x;
  *(down ? &click_y : &let_go_y) = y;
}

// Control panel, message tabs, info panels, then the binding table. 0: nothing is left to do
SMALL int action_of_click(int button, int down, int x, int y)
{
  hud_left_down = keys_held[LEFT_BUTTON];
  hud_right_down = keys_held[RIGHT_BUTTON];
  hud_pointer_x = x;
  hud_pointer_y = y;
  step_hud();
  // An order may be "disguise as this tribe" with a click on its icon, and Shift with a building
  int for_the_world = pointed_tribe != -1 || pointer_tool == 9 || pointer_tool == 0xf ||
                      (pointed_building && held_input_flags & 0x400);
  if (pointer_on_hud() && !for_the_world) return 0;
  if (click_message_tab(button, modifiers(), down, x, y)) return 0;
  if (click_info_panel(button, modifiers(), down)) return 0;
  return match_key_binding(0, button, modifiers(), down ? ON_PRESS : ON_RELEASE);
}

// 004aa1c0
/* One mouse button press or release: message box, demo, HUD, message tabs, then the binding table */
int handle_mouse_button(int button, int down, int x, int y)
{
  int action = 0;
  if (level_flags_1 & LOCK_REQUESTED) return 1;
  in_input_callback = 1;
  remember_key(button, down);
  remember_click(button, down, x, y);
  if (message_box_state == 2 || message_box_state == 3) {
    if (button == LEFT_BUTTON && !down && message_box_state == 2) action = 0x66;
  } else if (level_flags_1 & INPUT_LOCKED) {
    end_demo(down);
  } else if (level_flags_1 & STATISTICS_OPEN && down) {
    if (!(session_flags & 0x6000000)) action = 0x63;
  } else if ((DAT_0098e910 == 1 || DAT_0098e910 == 2) && button == MIDDLE_BUTTON && !down) {
    action = match_key_binding(0, MIDDLE_BUTTON, modifiers(), ON_RELEASE);
  } else {
    action = action_of_click(button, down, x, y);
  }
  if (action) process_cmd(action, x, y);
  in_input_callback = 0;
  return 1;
}
