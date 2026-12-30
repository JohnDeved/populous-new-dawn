#include "keys.h"

// Locking and unlocking wait until all events are through
SMALL void deliver_events(void)
{
  deliver_input_events(input_handlers, 0, 0);
  if (level_flags_1 & LOCK_REQUESTED) lock_input(input_lock_request);
  if (level_flags_1 & UNLOCK_REQUESTED) unlock_input(input_lock_request);
}

// 004aa4e0
/* Read all input of a frame: HUD, tooltips, keys, mouse, held keys, pointer tools. Not here are
   the picture of the screen (Print Screen) and the window for network games */
void handle_input(void)
{
  if (!window_in_front()) return;
  int pressed = modifiers();
  int32_t *pointer = pointer_position();
  screen_coord_3_x = pointer[0];
  screen_coord_3_y = pointer[1];
  step_click_context();
  if (level_flags_1 & INPUT_LOCKED) {
    step_fixed_tooltip();
    deliver_events();
  } else {
    hud_pointer_x = pointer[0];
    hud_pointer_y = pointer[1];
    hud_left_down = keys_held[LEFT_BUTTON];
    hud_right_down = keys_held[RIGHT_BUTTON];
    step_hud();
    if (!step_fixed_tooltip()) {
      if (!pointer_on_hud()) step_world_tooltip();
      reset_tooltip_scroll();
      clear_unowned_tooltip();
    }
    deliver_events();
    run_held_key_bindings(0, keys_held, pressed);
    step_pointer_input();
    handle_globe_mouse();
  }
  demo_flags &= ~0x4000;
  if (window_is_open(2) && left_click) click_encyclopaedia();
  session_flags &= ~0x800;
  key_pressed = 0;
  left_click = middle_click = right_click = 0;
  left_let_go = middle_let_go = right_let_go = 0;
}
