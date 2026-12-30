#include "../original.h"

// 004f24c0
/* Set the task slot + 1 that reserves a vehicle; 0 frees it */

void assign_vehicle_to_task(T_vehicle *vehicle,byte task)

{
  vehicle->task = task;
  return;
}
