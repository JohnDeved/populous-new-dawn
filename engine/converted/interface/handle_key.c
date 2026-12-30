#include "keys.h"

// Escape and Space while the camera, a script or the result holds the input
SMALL int locked_action(int key)
{
  if (key == 1) {
    if (!(modifiers() & SHIFT)) return 0x9b;  // the menu
    if (game_state.armageddon) game_state.armageddon->field_0x8a = 1;
    else unlock_input(1);
    return 0;
  }
  if (key != 0x39) return 0;
  if (!(load_level_flags & 0x4000000) && PART(game_state, 838239, 1) & 1) skip_flyby();
  if (!(session_flags & 0x6000000)) return 0;
  if (session_flags & 8 && game_state.game_flags & 2) {
    if (level_flags_1 & STATISTICS_OPEN) return 0x63;
    level_flags_1 |= STATISTICS_OPEN;
    return 0;
  }
  return 0x5b;
}

SMALL void follow_modifier(int key, int down)
{
  int bit = key == 0x2a ? 1 : key == 0x36 ? 2 : key == 0x1d ? 4 : key == 0x9d ? 8 : key == 0x38 ? 0x10 : key == 0xb8 ? 0x20 : 0;
  modifier_keys = down ? modifier_keys | bit : modifier_keys & ~bit;
}

// 004a9d90
/* One key press or release: message box, demo, locked input, statistics, text entry, then the
   binding table */
int handle_key(int key, int down)
{
  int action = 0, x = 0, y = 0;
  if (level_flags_1 & LOCK_REQUESTED) return 1;
  in_input_callback = 1;
  follow_modifier(key, down);
  remember_key(key, down);
  if (down) key_pressed = key;
  if (message_box_state == 2 || message_box_state == 3) {
    if (down && (key == 0x1c || key == 0x9c)) action = 0xb0;
  } else if (demo_flags & 0x4010) {
    end_demo(down);
  } else if (level_flags_1 & INPUT_LOCKED) {
    if (down) action = locked_action(key);
  } else if (level_flags_1 & STATISTICS_OPEN && down) {
    if (!(session_flags & 0x6000000) || key == 0x39) action = 0x63;
  } else if (pointer_tool == 4) {
    prompt_key(key, modifiers(), down);
    if (down) DAT_005cdb74 = GetTickCount() + 200;
  } else {
    int32_t *pointer = pointer_position();
    x = pointer[0];
    y = pointer[1];
    action = match_key_binding(0, key, modifiers(), down ? ON_PRESS : ON_RELEASE);
  }
  if (action) process_cmd(action, x, y);
  in_input_callback = 0;
  return 1;
}
