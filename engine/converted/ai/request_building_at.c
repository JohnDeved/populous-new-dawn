#include "../original.h"

// 004e54e0
/* Script: build a given model near a cell */

void request_building_at(T_tribe *param_1,undefined1 param_2,undefined1 param_3,uint param_4)

{
  int index;
  undefined2 uStack_2;

  uStack_2 = CONCAT11(param_3,param_2);
  index = find_free_task(param_1);
  if (index != -1) {
    set_task(param_1,index,0,param_4,(uint)uStack_2,1,0);
  }
  return;
}
