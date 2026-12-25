#include "../original.h"

// 00463e80
/* Leave when the driver has a route and nobody is still coming */

void step_resting_vehicle(T_vehicle *vehicle)

{
  byte bVar1;
  char cVar2;
  int iVar3;

  iVar3 = choose_vehicle_driver(vehicle);
  if (((iVar3 != 0) && (*(short *)(iVar3 + 0x5f) != 0)) && (*(char *)(iVar3 + 0x7e) == '\0')) {
    if (vehicle->hold_timer == 0) {
      cVar2 = passenger_coming(vehicle);
      if (cVar2 == '\0') {
        bVar1 = unit_type_array_vehicle[vehicle->model].moving_state;
        if ((vehicle->flags2 & 0x100000) == 0) {
          empty_unit_function(vehicle);
          vehicle->state = bVar1;
          init_object_state((T_object *)vehicle);
        }
      }
      else {
        vehicle->hold_timer = 0x14;
      }
    }
    else {
      vehicle->hold_timer = vehicle->hold_timer + -1;
    }
  }
  if ((vehicle->navigation_flags & 2) != 0) {
    vehicle->navigation_flags = vehicle->navigation_flags & 0xfffffffd;
    move_passengers(vehicle);
  }
  return;
}
