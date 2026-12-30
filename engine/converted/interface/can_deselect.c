#include "pointed.h"

// 004ff460
/* Condition for letting the selected people go */
int can_deselect(void)
{
  return pointer_tool == PEOPLE_TOOL || pointer_tool == PRESS_GROUND;
}
