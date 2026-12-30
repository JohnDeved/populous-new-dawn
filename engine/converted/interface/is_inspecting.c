#include "pointed.h"

// 004ff3f0
/* Condition: something is being inspected */
int is_inspecting(void)
{
  return held_input_flags & 0x40;
}
