#include "../original.h"

// 004f5ed0
/* Request a small Hut, if the tribe may build it */

undefined4 start_hut_task(T_tribe *param_1,int param_2,uint param_3)

{
  int iVar1;
  uint uVar2;

  uVar2 = 1;
  iVar1 = building_permission(1,(int)param_1->index);
  if (iVar1 == 0) {
    uVar2 = 0xffffffff;
  }
  if (uVar2 != 0xffffffff) {
    iVar1 = can_start_task(param_1,0,uVar2);
    if (iVar1 != 0) {
      set_task(param_1,param_2,0,uVar2,param_3 & 0xffff,0,0);
      return 1;
    }
  }
  return 0;
}
