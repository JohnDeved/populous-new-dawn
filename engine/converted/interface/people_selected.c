#include "pointed.h"

// 004ff480
/* Condition: a click gives the selected people an order */
int people_selected(void)
{
  return (pointer_tool == PEOPLE_TOOL && !DAT_0089c6e8) || pointer_tool == PRESS_GROUND;
}
