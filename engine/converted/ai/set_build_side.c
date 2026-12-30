#include "../original.h"

// 004f3db0
/* Script: limit new building sites to one side */

void set_build_side(int param_1,undefined1 param_2)

{
  *(undefined1 *)(param_1 + 0x5b2) = param_2;
  return;
}
