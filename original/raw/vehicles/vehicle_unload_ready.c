#include "../original.h"

// 00466f30
/* Test, every 8th turn or at once, whether a vehicle can put people out here; optionally only below
   speed 12 */

undefined4 vehicle_unload_ready(T_vehicle *vehicle,char param_2,char param_3)

{
  char cVar1;
  uint uVar2;
  ushort local_4 [2];

  if ((param_2 == '\0') && ((vehicle->counter & 7) != 0)) goto LAB_00466f9c;
  cVar1 = vehicle_boardable((T_object *)vehicle);
  if (cVar1 == '\0') {
LAB_00466f78:
    vehicle->navigation_flags = vehicle->navigation_flags & 0xffefffff;
  }
  else {
    cVar1 = find_vehicle_exit((T_object *)vehicle,local_4);
    if (cVar1 == '\0') goto LAB_00466f78;
    vehicle->navigation_flags = vehicle->navigation_flags | 0x100000;
  }
  if (((param_3 != '\0') && (uVar2 = vehicle->navigation_flags, (uVar2 & 0x100000) != 0)) &&
     (0xb < vehicle->speed)) {
    vehicle->navigation_flags = uVar2 & 0xffefffff;
  }
LAB_00466f9c:
  uVar2 = vehicle->navigation_flags & 0x100000;
  return CONCAT31((int3)(uVar2 >> 8),'\x01' - (uVar2 == 0));
}
