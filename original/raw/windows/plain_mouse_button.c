#include "plain_input.h"

// 004f1a10
/* Note a mouse button in the same way. The original also keeps the place, which nobody reads there */
int plain_mouse_button(int button, int down, int x, int y)
{
  if (down) keys_down[button] = 1;
  keys_up[button] = !down;
  return 1;
}
