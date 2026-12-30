#include "../original.h"

// 004f44d0
/* Start a task that sends a number of ghosts at tribe 0 */

void request_ghost_task(T_tribe *param_1,uint param_2)

{
  int index;
  int iVar1;

  index = find_free_task(param_1);
  if (index != -1) {
    iVar1 = can_start_task(param_1,4,0);
    if (iVar1 != 0) {
      set_task(param_1,index,4,param_2,0,0,0);
    }
  }
  return;
}
