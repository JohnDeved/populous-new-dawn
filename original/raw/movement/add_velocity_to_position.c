#include "../original.h"

// 00401ac0
/* Add a velocity to a position on all three axes */

void add_velocity_to_position(short *param_1,short *param_2)

{
  *param_2 = *param_2 + *param_1;
  param_2[2] = param_2[2] + param_1[1];
  param_2[1] = param_2[1] + param_1[2];
  return;
}
