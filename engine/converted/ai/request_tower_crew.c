#include "../original.h"

// 004e5bf0
/* Producer: staff an own Tower that is empty or holds no Firewarrior */

undefined4 request_tower_crew(T_tribe *param_1,int param_2)

{
  int iVar1;

  iVar1 = can_start_task(param_1,7,0);
  if (iVar1 != 0) {
    iVar1 = find_tower_to_staff(param_1);
    if (iVar1 != 0) {
      set_task(param_1,param_2,7,(uint)*(ushort *)(iVar1 + 0x24),0,0,0);
      return 1;
    }
  }
  return 0;
}
