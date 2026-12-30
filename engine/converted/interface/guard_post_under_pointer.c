#include "pointed.h"

// 004ff360
/* Condition: a guard post under the pointer */
int guard_post_under_pointer(void)
{
  T_object *thing = living(hovered_model);
  return (pointer_tool == NO_TOOL || pointer_tool == PEOPLE_TOOL) && thing && thing->class == 10 &&
         thing->model == 0x10;
}
