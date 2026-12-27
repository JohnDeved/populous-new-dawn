#include "../original.h"

// 004e58b0
/* Computer producer: bring converted people home */

undefined4 request_converted_return(T_tribe *param_1,int param_2)

{
  int iVar1;

  iVar1 = can_start_task(param_1,5,0);
  if (iVar1 != 0) {
    iVar1 = find_new_convert(param_1);
    if (iVar1 != 0) {
      set_task(param_1,param_2,5,0,0,0,0);
      return 1;
    }
  }
  return 0;
}
