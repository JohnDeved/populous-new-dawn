#include "keys.h"

enum { FORWARD = 1, BACK = 2, LEFT = 4, RIGHT = 8, TURN_LEFT = 0x10, TURN_RIGHT = 0x20, FAST = 0x40 };

// 004ae200
/* Turn a held movement key into camera input, applying Shift, Ctrl and rotation options */
void move_camera_by_key(int action)
{
  if (held_input_flags & 0x29 || pointer_tool == 4 || key_is_down(0x10)) return;
  int swap = key_is_down(0x1d) || key_is_down(0x9d);
  if (rotation_option_on()) swap = !swap;
  if (swap && action >= 3 && action <= 6) action = action < 5 ? action + 2 : action - 2;
  int move;
  switch (action) {
  case 1: move = FORWARD; break;
  case 2: move = BACK; break;
  case 3: case 0xc7: move = LEFT; break;
  case 4: case 0xc8: move = RIGHT; break;
  case 5: case 0xc9: case 6: case 0xca: {
    int left = action == 5 || action == 0xc9;
    if (draw_mode == 2) merge_camera_input(2, left ? LEFT : RIGHT, 0);
    else merge_camera_input(2, left == !flip_rotation_on() ? TURN_LEFT : TURN_RIGHT, 0);
    return;
  }
  default: return;
  }
  merge_camera_input(2, move, 0);
  if (key_is_down(0x2a) || key_is_down(0x36)) merge_camera_input(2, FAST, 0);
}
