#include "plain_input.h"

// 0047ad90
/* Keys and mouse of a frame in the credits. A held key counts again after 5 frames, then in each */
void read_plain_input(void)
{
  plain_key_down = 0;
  deliver_input_events(plain_input_handlers, 0, 0);
  if (plain_key_down || !key_repeat_wait || --key_repeat_wait) return;
  if (keys_down[last_plain_key] && !keys_up[last_plain_key]) {
    key_repeat_wait = 1;
    key_pressed = last_plain_key;
  }
}
