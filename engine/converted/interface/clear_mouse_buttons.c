#include "../original.h"

// 00499930
void clear_mouse_buttons(void)

{
  keys_down[0xf0] = 0;
  keys_up[0xf0] = 0;
  keys_down[0xf2] = 0;
  keys_up[0xf2] = 0;
  keys_down[0xf1] = 0;
  keys_up[0xf1] = 0;
  stop_globe_drag();
  return;
}
