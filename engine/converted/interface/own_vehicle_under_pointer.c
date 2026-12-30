#include "pointed.h"

// 004ff270
/* Condition: no tool and an own vehicle with people */
int own_vehicle_under_pointer(void)
{
  return pointer_tool == NO_TOOL && own_vehicle();
}
