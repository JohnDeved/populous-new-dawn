#include "pointed.h"

// 004fefc0
/* Condition: the camera is being dragged */
int middle_drag_on(void)
{
  return camera_drag == 1 || camera_drag == 2;
}
