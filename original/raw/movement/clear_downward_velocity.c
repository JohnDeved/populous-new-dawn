#include "../original.h"

// 004e96d0
/* Set the vertical part of a velocity to 0 if it points down */

void clear_downward_velocity(int param_1)

{
  if (*(short *)(param_1 + 2) < 0) {
    *(undefined2 *)(param_1 + 2) = 0;
  }
  return;
}
