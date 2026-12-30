#include "../original.h"

// 004e5950
/* Computer producer: fill huts */

undefined4 request_housing(T_tribe *param_1,int param_2)

{
  int iVar1;

  iVar1 = can_start_task(param_1,3,0);
  if (iVar1 != 0) {
    iVar1 = find_person_to_house(param_1);
    if (iVar1 != 0) {
      set_task(param_1,param_2,3,(uint)*(ushort *)(iVar1 + 0x24),0,0,0);
      return 1;
    }
  }
  return 0;
}
