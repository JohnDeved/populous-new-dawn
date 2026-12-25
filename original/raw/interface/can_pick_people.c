#include "pointed.h"

// 004fef20
/* Condition: a click may select people */
int can_pick_people(void)
{
  T_object *thing = living(hovered_model);
  return group_keys_allowed() && (pointer_tool == NO_TOOL || pointer_tool == PEOPLE_TOOL) &&
         !(thing && thing->class == 4);
}
