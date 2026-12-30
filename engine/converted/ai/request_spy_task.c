#include "../original.h"

// 004e5c40
/* Producer: sabotage a random enemy building */

undefined4 request_spy_task(T_tribe *param_1,int param_2)

{
  int iVar1;
  T_tribe *tribe;

  iVar1 = can_start_task(param_1,0xd,0);
  if (iVar1 == 0) {
    return 0;
  }
  tribe = (T_tribe *)random_enemy_tribe(param_1);
  if (tribe == (T_tribe *)0x0) {
    return 0;
  }
  iVar1 = random_building_of(tribe);
  if (iVar1 == 0) {
    return 0;
  }
  set_task(param_1,param_2,0xd,(uint)*(ushort *)(iVar1 + 0x24),1,0,0);
  return 1;
}
