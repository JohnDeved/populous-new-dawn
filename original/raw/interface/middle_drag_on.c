#include "pointed.h"

// 004fefc0
/* Condition: the camera is being dragged */
int middle_drag_on(void)
{
  return DAT_0098e910 == 1 || DAT_0098e910 == 2;
}
