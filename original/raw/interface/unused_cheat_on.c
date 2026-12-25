#include "pointed.h"

// 004ff3e0
/* Condition: bits set by actions that do nothing more */
int unused_cheat_on(void)
{
  return held_input_flags & 0x28;
}
