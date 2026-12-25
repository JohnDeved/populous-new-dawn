#include "../original.h"

// 004f2490
/* Task slot + 1 that reserved a vehicle */

undefined1 vehicle_task(int param_1)

{
  return *(undefined1 *)(param_1 + 0xa2);
}
