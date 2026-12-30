#include "../original.h"

// 004e6440
/* Script: send everybody to a marker */

void request_gather(T_tribe *param_1,uint param_2)

{
  int index;

  index = find_free_task(param_1);
  if (index != -1) {
    set_task(param_1,index,0x19,param_2,0,0,0);
  }
  return;
}
