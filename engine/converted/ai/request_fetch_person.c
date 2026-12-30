#include "../original.h"

// 004e5ee0
/* Producer: fetch a person with a blocked route */

undefined4 request_fetch_person(T_tribe *param_1,int param_2)

{
  int iVar1;

  iVar1 = can_start_task(param_1,0x11,0);
  if (iVar1 != 0) {
    iVar1 = find_blocked_person(param_1);
    if (iVar1 != 0) {
      set_task(param_1,param_2,0x11,(uint)*(ushort *)(iVar1 + 0x24),0,0,0);
      return 1;
    }
  }
  return 0;
}
