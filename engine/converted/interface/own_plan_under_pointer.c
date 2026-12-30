#include "pointed.h"

// 004ff2d0
/* Condition: an own building plan in the cell */
int own_plan_under_pointer(void)
{
  return (pointer_tool == NO_TOOL || pointer_tool == PEOPLE_TOOL) && own_building_in_cell(0x400);
}
