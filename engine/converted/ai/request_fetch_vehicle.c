#include "../original.h"

// 004e5f30
/* Producer: bring back an empty vehicle */

undefined4 request_fetch_vehicle(T_tribe *param_1,int param_2)

{
  int iVar1;

  iVar1 = can_start_task(param_1,0x12,0);
  if (iVar1 != 0) {
    iVar1 = find_vehicle_to_fetch(param_1);
    if (iVar1 != 0) {
      set_task(param_1,param_2,0x12,0,0,0,0);
      return 1;
    }
  }
  return 0;
}
