#include "../original.h"

// 004e8900
/* Move a vehicle along its heading if the cell is free */

void coast_vehicle(T_object *vehicle)

{
  short step;
  char blocked;
  int heading_offset;
  T_position next;

  next.x = vehicle->x;
  next.y = vehicle->y;
  next.height = vehicle->height;
  step = vehicle->speed;
  if (step != 0) {
    heading_offset = (uint)(vehicle->heading & 0x7ff) * 4;
    next.y = next.y + (short)((uint)(*(int *)(cosine_table + heading_offset) * (int)step) >> 0x10);
    next.x = next.x + (short)((uint)(*(int *)(sine_table + heading_offset) * (int)step) >> 0x10);
  }
  if ((vehicle_types[vehicle->model].flags & 1) == 0) {
    blocked = boat_step_blocked(vehicle,(ushort *)&next);
  }
  else {
    blocked = balloon_step_blocked(vehicle,&next);
  }
  if (blocked == '\0') {
    move_object(vehicle,&next);
  }
  return;
}
