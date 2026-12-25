#include "pointed.h"

// 004feed0
/* Condition: the pointer is on the land and no pointer tool is in use */
int no_tool_over_land(void)
{
  return on_target() && pointer_tool == NO_TOOL;
}
