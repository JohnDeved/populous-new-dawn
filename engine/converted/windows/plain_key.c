#include "plain_input.h"

enum { BEFORE_REPEAT = 5 };  // frames

// 004f1930
/* Note a key as it is, for screens without a table of keys */
int plain_key(int key, int down)
{
  key_pressed = 0;
  if (down) keys_down[key] = 1;
  keys_up[key] = !down;
  if (down && !plain_key_down) {
    key_pressed = last_plain_key = key;
    plain_key_down = 1;
    key_repeat_wait = BEFORE_REPEAT;
  }
  return 1;
}
