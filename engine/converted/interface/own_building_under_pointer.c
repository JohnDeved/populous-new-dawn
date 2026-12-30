#include "pointed.h"

// 004ff150
/* Condition: no tool and an own building in the cell */
int own_building_under_pointer(void)
{
  return pointer_tool == NO_TOOL && own_building_in_cell(0x200);
}
