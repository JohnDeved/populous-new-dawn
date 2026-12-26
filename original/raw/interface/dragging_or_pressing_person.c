#include "pointed.h"

// 004fefa0
/* Condition: a box is drawn, or the button is held on a person */
int dragging_or_pressing_person(void)
{
  return pointer_tool == BOX_TOOL || pointer_tool == PRESS_PERSON;
}
