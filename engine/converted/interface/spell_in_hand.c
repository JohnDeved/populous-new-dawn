#include "pointed.h"

// 004ff080
/* Condition: a spell is in hand */
int spell_in_hand(void)
{
  return pointer_tool == SPELL_TOOL;
}
