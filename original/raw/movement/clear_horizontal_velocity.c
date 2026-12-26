#include "../original.h"

// 004e96f0
/* Set the horizontal parts of a velocity to 0 */

void clear_horizontal_velocity(short *velocity)

{
  velocity[2] = 0;
  *velocity = 0;
  return;
}
