#include "../original.h"

// 004f6a90
/* Finished Boat Houses or Balloon Huts for a T_vehicle model; 999 for other models */

int count_vehicle_workshops(T_tribe *tribe,int vehicle_model)

{
  switch(vehicle_model) {
  case 1:
  case 2:
    return (int)(short)tribe->completed_buildings_by_model[0xe] +
           (int)(short)tribe->completed_buildings_by_model[0xd];
  case 3:
  case 4:
    return (int)(short)tribe->completed_buildings_by_model[0x10] +
           (int)(short)tribe->completed_buildings_by_model[0xf];
  default:
    return 999;
  }
}
