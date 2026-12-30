#include "pointed.h"

// 004ff3c0
/* Condition: a building or guard post is in hand */
int building_in_hand(void)
{
  return pointer_tool == BUILDING_TOOL;
}
