// Which people of others the small map and the world view show
#pragma once
#include "common.h"

enum { FOG = 4, SEEN = 8 };  // bits of level_flags and of a cell's flags

/* Rides in a boat or balloon with a Spy: nobody sees who that is */
SMALL int rides_with_spy(const T_person *person)
{
  if (person->class != 1) return 0;
  T_vehicle *vehicle = (T_vehicle *)living(person->vehicle);
  if (!vehicle) return 0;
  for (int i = 0; i < unit_type_array_vehicle[vehicle->model].seats; i++) {
    T_object *rider = living(vehicle->seats[i]);
    if (rider && rider->model == 5) return 1;
  }
  return 0;
}
