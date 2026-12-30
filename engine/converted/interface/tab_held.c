#include "pointed.h"

// 004ff420
/* Condition: Tab is held */
int tab_held(void)
{
  return held_input_flags & 2;
}
