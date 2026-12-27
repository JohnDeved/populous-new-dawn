#include "../original.h"

// 00463750
/* Lift a vehicle that is below the ground surface */

void raise_vehicle_to_ground(ushort *param_1)

{
  int iVar1;

  iVar1 = calc_point_height(*param_1,param_1[1]);
  if ((short)param_1[2] < (short)(ushort)iVar1) {
    param_1[2] = (ushort)iVar1;
  }
  return;
}
