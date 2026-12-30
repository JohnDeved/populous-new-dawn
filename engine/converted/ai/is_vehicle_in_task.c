#include "../original.h"

// 004f24a0
/* Test whether a vehicle is reserved by a task slot + 1 */

uint is_vehicle_in_task(T_vehicle *vehicle,uint task)

{
  return vehicle->task == task;
}
