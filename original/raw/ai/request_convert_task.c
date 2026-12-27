#include "../original.h"

// 004e5900
/* Computer producer: convert wild people */

undefined4 request_convert_task(T_tribe *param_1,int param_2)

{
  int iVar1;

  iVar1 = wild_people_exist(param_1);
  if (iVar1 == 0) {
    return 0;
  }
  if (iVar1 == 1) {
    iVar1 = can_start_task(param_1,2,0);
    if (iVar1 != 0) {
      set_task(param_1,param_2,2,0,0,0,0);
      return 1;
    }
  }
  return 0;
}
